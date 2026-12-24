package com.habitparty.application.usecases.transaction;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ActiveDebtPayment;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.reward.RewardLimitValidator;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardGrouping;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ReverseTransactionUseCase {
  private final TransactionHistoryRepository transactionHistoryPort;
  private final UserRepository userPort;
  private final RewardRepository rewardPort;
  private final InventoryItemRepository inventoryItemPort;
  private final FocusRecordRepository focusRecordPort;
  private final Clock clock;

  public record ReverseTransactionResult(
      UUID transactionId,
      TransactionType transactionType,
      BigDecimal currentCoins,
      LocalDateTime reversedAt,
      UUID restoredRewardId,
      UUID affectedInventoryItemId) {}

  @Autowired
  public ReverseTransactionUseCase(
      TransactionHistoryRepository transactionHistoryPort,
      UserRepository userPort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort,
      Clock clock) {
    this.transactionHistoryPort = transactionHistoryPort;
    this.userPort = userPort;
    this.rewardPort = rewardPort;
    this.inventoryItemPort = inventoryItemPort;
    this.focusRecordPort = focusRecordPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public ReverseTransactionUseCase(
      TransactionHistoryRepository transactionHistoryPort,
      UserRepository userPort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort) {
    this(transactionHistoryPort, userPort, rewardPort, inventoryItemPort, focusRecordPort, Clock.systemUTC());
  }

  @Transactional
  public ReverseTransactionResult execute(UUID transactionId, UUID userId) {
    User user = userPort.findByIdForUpdate(userId)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    TransactionHistory tx = transactionHistoryPort.findByIdAndUserId(transactionId, userId)
        .orElseThrow(() -> new ResourceNotFoundException("Transação não encontrada no histórico."));

    if (tx.isReversed()) {
      throw new DomainValidationException("Esta transação já foi estornada.");
    }

    UUID restoredRewardId = null;
    UUID affectedInventoryItemId = null;

    switch (tx.getTransactionType()) {
      case DEBT_PAID -> restoredRewardId = reverseDebtPaid(tx, user, userId);
      case REWARD_BOUGHT -> affectedInventoryItemId = reverseRewardBought(tx, user, userId);
      case ITEM_DISCARDED -> affectedInventoryItemId = reverseItemDiscarded(tx, user, userId);
      case ITEM_CONSUMED -> affectedInventoryItemId = reverseItemConsumed(tx, user, userId);
      default -> throw new DomainValidationException("Este tipo de transação não suporta estorno.");
    }

    LocalDateTime reversedAt = LocalDateTime.now(clock);
    int marked = transactionHistoryPort.markReversed(tx.getId(), userId, reversedAt);
    if (marked == 0) {
      throw new DomainValidationException("Esta transação já foi estornada.");
    }

    return new ReverseTransactionResult(
        tx.getId(),
        tx.getTransactionType(),
        user.getCurrentCoins(),
        reversedAt,
        restoredRewardId,
        affectedInventoryItemId);
  }

  private UUID reverseDebtPaid(TransactionHistory tx, User user, UUID userId) {
    TransactionReversalPayload payload = tx.getReversalSnapshot()
        .flatMap(TransactionReversalPayload::fromJson)
        .filter(p -> TransactionReversalPayload.KIND_DEBT_PAID.equals(p.kind()) && p.rewardId() != null)
        .orElseThrow(() -> new DomainValidationException(
            "Este pagamento antigo não possui dados de snapshot para estorno automático."));

    UUID debtRefId = tx.getReferenceId().orElse(payload.rewardId());
    Map<UUID, ActiveDebtPayment> latestMap =
        transactionHistoryPort.findLatestNonReversedDebtPaymentStatusByReferenceIds(
            userId, List.of(debtRefId));
    ActiveDebtPayment latestActive = latestMap.get(debtRefId);
    if (latestActive == null || !latestActive.transactionId().equals(tx.getId())) {
      if (latestActive != null && latestActive.hiddenFromHistory()) {
        throw new DomainValidationException(
            "Existe um pagamento mais recente desta dívida oculto no extrato. Restaure-o na visualização de registros ocultos para estornar em ordem.");
      }
      throw new DomainValidationException(
          "Estorne primeiro o pagamento mais recente desta dívida para manter o saldo consistente.");
    }

    Optional<Reward> existingOpt = rewardPort.findById(payload.rewardId());
    boolean deletedOnPayment = Boolean.TRUE.equals(payload.rewardDeletedOnPayment());
    if (deletedOnPayment) {
      if (existingOpt.isPresent()) {
        throw new DomainValidationException(
            "Já existe uma recompensa com o identificador desta dívida.");
      }
      List<Reward> userRewards = rewardPort.findAllByUserId(userId);
      int currentDebts = RewardGrouping.countActiveDebts(userRewards);
      RewardLimitValidator.assertNewDebtWithinLimit(currentDebts, currentDebts + 1);
      rewardPort.save(payload.toRestoredDebt(userId));
    } else {
      Reward existing = existingOpt.orElseThrow(() -> new DomainValidationException(
          "Não é possível estornar este abatimento parcial porque a dívida foi removida manualmente."));
      existing.validateOwnership(userId);
      if (existing.isHardcoreModeEnabled() && !Boolean.TRUE.equals(payload.hardcoreModeEnabled())) {
        throw new DomainValidationException(
            "Não é possível estornar este pagamento porque a dívida foi elevada para o Modo Hardcore após o abatimento.");
      }
      BigDecimal principalPaid = tx.getDebtPrincipalSnapshot().orElse(null);
      if (payload.priceBeforePayment() != null && existing.getPrice() != null) {
        if (principalPaid != null) {
          BigDecimal expectedPriceAfterPayment = payload.priceBeforePayment().subtract(principalPaid);
          if (existing.getPrice().compareTo(expectedPriceAfterPayment) != 0) {
            throw new DomainValidationException(
                "Não é possível estornar este pagamento porque o valor principal da dívida foi alterado após o abatimento.");
          }
        } else if (existing.getPrice().compareTo(payload.priceBeforePayment()) > 0) {
          throw new DomainValidationException(
              "Não é possível estornar este pagamento porque o valor principal da dívida foi aumentado após o abatimento.");
        }
      }
      rewardPort.save(payload.toRestoredDebt(userId));
    }

    BigDecimal refund = tx.getGoldAmount().map(BigDecimal::abs).orElse(BigDecimal.ZERO);
    user.refundCoins(refund);
    userPort.save(user);
    return payload.rewardId();
  }

  private UUID reverseRewardBought(TransactionHistory tx, User user, UUID userId) {
    TransactionReversalPayload payload = tx.getReversalSnapshot()
        .flatMap(TransactionReversalPayload::fromJson)
        .filter(p -> TransactionReversalPayload.KIND_REWARD_BOUGHT.equals(p.kind())
            && p.inventoryItemId() != null)
        .orElseThrow(() -> new DomainValidationException(
            "Esta compra antiga não possui identificação do item na mochila para estorno."));

    InventoryItem item = inventoryItemPort.findByIdForUpdate(payload.inventoryItemId())
        .orElseThrow(() -> new DomainValidationException(
            "O item adquirido nesta compra não foi encontrado na mochila."));
    item.validateOwnership(userId);

    if (item.getStatus() != InventoryItemStatus.AVAILABLE) {
      throw new DomainValidationException(
          "Não é possível estornar esta compra porque o item já foi utilizado, aberto, descartado ou está no Foco.");
    }
    if (item.isOpenedFromMysteryBox()
        || transactionHistoryPort.findReferenceIdsByUserIdAndTypeAndReferenceIds(
            userId, TransactionType.MYSTERY_BOX_OPENED, List.of(item.getId())).contains(item.getId())) {
      throw new DomainValidationException(
          "Não é possível estornar a compra de uma caixa misteriosa que já foi aberta.");
    }
    if (TransactionReversibilityEvaluator.isCouponPartiallyUsed(item)) {
      throw new DomainValidationException(
          "Não é possível estornar esta compra porque o cupom de tempo já foi parcialmente utilizado.");
    }
    if (!focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(item.getId()).isEmpty()) {
      throw new DomainValidationException(
          "Não é possível estornar esta compra porque o cupom já possui sessões de foco registradas.");
    }

    inventoryItemPort.deleteById(item.getId());

    BigDecimal refund = tx.getGoldAmount().map(BigDecimal::abs).orElse(BigDecimal.ZERO);
    user.refundCoins(refund);
    if (user.getStats() != null) {
      user.getStats().revertRewardRedeemed();
    }
    userPort.save(user);
    return item.getId();
  }

  private UUID reverseItemDiscarded(TransactionHistory tx, User user, UUID userId) {
    UUID itemId = tx.getReferenceId()
        .orElseThrow(() -> new DomainValidationException("Item de inventário não identificado na transação."));
    InventoryItem item = inventoryItemPort.findByIdForUpdate(itemId)
        .orElseThrow(() -> new DomainValidationException("O item descartado não foi encontrado na mochila."));
    item.validateOwnership(userId);

    assertBackpackHasCapacity(user, userId);
    item.restoreFromDiscarded();
    inventoryItemPort.save(item);
    return item.getId();
  }

  private UUID reverseItemConsumed(TransactionHistory tx, User user, UUID userId) {
    UUID itemId = tx.getReferenceId()
        .orElseThrow(() -> new DomainValidationException("Item de inventário não identificado na transação."));
    InventoryItem item = inventoryItemPort.findByIdForUpdate(itemId)
        .orElseThrow(() -> new DomainValidationException("O item consumido não foi encontrado."));
    item.validateOwnership(userId);

    // Valida estado e tipo (SINGLE_USE apenas) antes de verificar capacidade
    item.restoreFromConsumedSingleUse();
    assertBackpackHasCapacity(user, userId);
    inventoryItemPort.save(item);
    return item.getId();
  }

  private void assertBackpackHasCapacity(User user, UUID userId) {
    int maxItems = user.isPremium() ? 100 : 20;
    int currentItems = inventoryItemPort.countByUserId(userId);
    if (currentItems >= maxItems) {
      throw new LimitExceededException(user.isPremium()
          ? "Sua mochila está lotada com 100 itens! Libere um espaço antes de estornar este item."
          : "Sua mochila atingiu o limite de 20 itens do plano gratuito! Libere um espaço ou assine o Premium para restaurar este item.");
    }
  }
}
