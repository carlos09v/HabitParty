package com.habitparty.application.usecases.reward;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.transaction.TransactionReversalPayload;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.DebtInterestPolicy;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class RedeemRewardUseCase {
  private final RewardRepository port;
  private final UserRepository userPort;
  private final InventoryItemRepository inventoryItemRepositoryPort;
  private final TransactionHistoryRepository transactionHistoryRepositoryPort;
  private final Clock clock;
  private EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;

  @Autowired
  public RedeemRewardUseCase(RewardRepository port, UserRepository userPort,
      InventoryItemRepository inventoryItemRepositoryPort,
      TransactionHistoryRepository transactionHistoryRepositoryPort,
      Clock clock) {
    this.port = port;
    this.userPort = userPort;
    this.inventoryItemRepositoryPort = inventoryItemRepositoryPort;
    this.transactionHistoryRepositoryPort = transactionHistoryRepositoryPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public RedeemRewardUseCase(RewardRepository port, UserRepository userPort,
      InventoryItemRepository inventoryItemRepositoryPort,
      TransactionHistoryRepository transactionHistoryRepositoryPort) {
    this(port, userPort, inventoryItemRepositoryPort, transactionHistoryRepositoryPort, Clock.systemUTC());
  }

  @Autowired(required = false)
  public void setEvaluateUserAchievementsUseCase(EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
  }

  @Transactional
  public void execute(UUID rewardId, UUID userIdLogado) {
    // 1. Bloqueia a linha do Usuário (PESSIMISTIC_WRITE) ANTES de carregar a Recompensa
    // para serializar liquidações concorrentes de dívidas descartáveis, débitos e contagem da mochila
    User user = userPort.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    // 2. Busca a Recompensa sob lock exclusivo do usuário e valida propriedade (evita IDOR e double-charge)
    Reward reward = port.findById(rewardId)
        .orElseThrow(() -> new ResourceNotFoundException("Recompensa não encontrada."));
    reward.validateOwnership(userIdLogado);

    Reward.validateCategoryAndType(reward.getCategory().orElse(null), reward.getType());

    boolean isImmediateDebtSettlement =
        reward.getCategory().map(category -> category == RewardCategory.DEBT).orElse(false)
            && reward.getType() == RewardType.SINGLE_USE;

    // Trava do Modo Hardcore em dívidas: bloqueia novas compras na loja enquanto houver dívida Hardcore pendente
    if (!isImmediateDebtSettlement && port.existsHardcoreDebtByUserId(userIdLogado)) {
      throw new DomainValidationException(
          "Compras bloqueadas pelo Modo Hardcore: quite suas dívidas prioritárias antes de resgatar novas recompensas.");
    }

    BigDecimal totalPrice = reward.getPrice();
    BigDecimal debtPrincipalSnapshot = null;
    BigDecimal debtInterestSnapshot = null;
    BigDecimal debtRemainingSnapshot = null;
    String debtReversalSnapshot = null;
    if (isImmediateDebtSettlement) {
      LocalDate userToday = user.resolveLocalDate(clock);
      DebtInterestPolicy.DebtInterestSnapshot debtSnapshot =
          DebtInterestPolicy.calculate(reward, userToday).orElseThrow();
      totalPrice = debtSnapshot.effectivePrice();
      debtPrincipalSnapshot = debtSnapshot.principalPrice();
      debtInterestSnapshot = debtSnapshot.accruedInterest();
      debtRemainingSnapshot = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
      debtReversalSnapshot = TransactionReversalPayload.toJson(
          TransactionReversalPayload.forDebtPayment(reward, true));
    }

    // Limite de itens no inventário (20 Free / 100 Premium) - apenas para itens que vão para a mochila
    if (!isImmediateDebtSettlement) {
      int maxItems = user.isPremium() ? 100 : 20;
      int totalItems = inventoryItemRepositoryPort.countByUserId(userIdLogado);
      if (totalItems >= maxItems) {
        throw new LimitExceededException(user.isPremium()
            ? "Sua mochila está lotada com 100 itens! Consuma alguns antes de comprar mais."
            : "Sua mochila atingiu o limite de 20 itens do plano gratuito! Consuma alguns itens ou assine o Premium para expandir para 100 itens.");
      }
    }

    // 3. Regra de Negócio: Desconta o dinheiro usando BigDecimal; pagamento de dívida não conta como resgate de recompensa/conquista
    user.spendMoney(totalPrice);
    if (!isImmediateDebtSettlement && user.getStats() != null) {
      user.getStats().recordRewardRedeemed();
    }

    // 4. Salva usuário antes de persistir item na mochila e recibo
    userPort.save(user); // update no price

    // Dívida é descontada e liquidada imediatamente, sem ir para a mochila
    String purchaseReversalSnapshot = null;
    if (!isImmediateDebtSettlement) {
      // Desmarca automaticamente a meta ao resgatar o pacote marcado como meta
      if (reward.isGoal()) {
        reward.unmarkAsGoal();
        port.save(reward);
      }

      int maxIndex = inventoryItemRepositoryPort.getMaxOrderIndex(userIdLogado);
      int newIndex = maxIndex + 1;

      // === INÍCIO DA LÓGICA DOS SNAPSHOTS ===
      String finalName = reward.getName();
      String finalIcon = reward.getIcon().orElse(null);
      Integer finalMinutes = reward.getBaseDurationMinutes().orElse(null); // Pega o tempo base da recompensa
      RewardType finalType = reward.getType(); // <- Pega o tipo inicial
      RewardPackageLevel finalPackageLevel = reward.getPackageLevel().orElse(null);

      if (reward.getType() == RewardType.MISTERY_BOX) {
        finalType = RewardType.MISTERY_BOX;
        finalMinutes = null;
        if (finalIcon == null || finalIcon.isBlank()) {
          finalIcon = "mystery_box";
        }
        if (finalPackageLevel == null) {
          finalPackageLevel = RewardPackageLevel.BASIC;
        }
      }

      // 5. Cria o item copiando os Snapshots
      Integer initialRemainingSeconds = finalMinutes != null ? finalMinutes * 60 : null;
      InventoryItem newItem = new InventoryItem(
          UUID.randomUUID(),
          userIdLogado,
          reward.getId(),
          finalName,
          reward.getPrice(),
          finalType,
          InventoryItemStatus.AVAILABLE,
          newIndex,
          finalIcon,
          finalPackageLevel,
          initialRemainingSeconds,
          LocalDateTime.now(),
          reward.getLootItems()); // acquiredAt puro no domínio + snapshot dos prêmios da Mystery Box
      if (finalType == RewardType.TIME_BASED && initialRemainingSeconds != null) {
        newItem.setOriginalDurationSeconds(initialRemainingSeconds);
      }

      // -> Inventory_Item -> cria o item na mochila
      InventoryItem savedItem = inventoryItemRepositoryPort.save(newItem);
      UUID savedItemId = (savedItem != null && savedItem.getId() != null)
          ? savedItem.getId()
          : newItem.getId();
      purchaseReversalSnapshot = TransactionReversalPayload.toJson(
          TransactionReversalPayload.forRewardPurchase(savedItemId));
    }

    // -> Transaction_History -> Cria o recibo da compra / quitação da dívida
    LocalDateTime nowLocal = LocalDateTime.ofInstant(clock.instant(), ZoneId.systemDefault());
    TransactionHistory transaction;
    if (isImmediateDebtSettlement) {
      transaction = DebtTransactionSupport.buildDebtPaidTransaction(
          userIdLogado,
          reward,
          totalPrice,
          debtPrincipalSnapshot,
          debtInterestSnapshot,
          debtRemainingSnapshot,
          nowLocal,
          debtReversalSnapshot);
    } else {
      String rewardDescriptionSnapshot = reward.getDescription()
          .map(String::trim)
          .filter(desc -> !desc.isEmpty())
          .orElse(null);
      RewardType rewardTypeSnapshot = reward.getType();
      String rewardCategorySnapshot = reward.getCategory()
          .filter(cat -> cat != RewardCategory.NONE && cat != RewardCategory.DEBT)
          .map(Enum::name)
          .orElse(null);
      Integer durationMinutesSnapshot = reward.getType() == RewardType.TIME_BASED
          ? reward.getBaseDurationMinutes().filter(m -> m > 0).orElse(null)
          : null;

      transaction = new TransactionHistory(
          null, // O Domínio gera o UUID
          userIdLogado,
          reward.getId(), // referenceId = ID da Reward comprada
          totalPrice.negate(), // goldAmount = Preço total negativado (saiu do bolso)
          0,
          totalPrice,
          TransactionType.REWARD_BOUGHT,
          reward.getName(),
          reward.getIcon().orElse(null),
          reward.getPackageLevel().orElse(null),
          null, // difficulty (não se aplica)
          reward.getTags(), // tagsSnapshot
          null, // columnNameSnapshot
          rewardDescriptionSnapshot,
          null, // checklistCompletedSnapshot
          null, // effortUnitsSnapshot
          rewardTypeSnapshot,
          rewardCategorySnapshot,
          durationMinutesSnapshot,
          null,
          null,
          null,
          nowLocal,
          purchaseReversalSnapshot,
          null);
    }

    transactionHistoryRepositoryPort.save(transaction);

    // Dívida é descartável: uma vez quitada e salva no histórico, é removida da vitrine automaticamente
    if (isImmediateDebtSettlement) {
      port.deleteById(reward.getId());
    } else if (evaluateUserAchievementsUseCase != null) {
      evaluateUserAchievementsUseCase.execute(user);
    }
  }
}
