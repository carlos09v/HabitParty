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

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.transaction.TransactionReversalPayload;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.DebtInterestPolicy;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class PayDebtPartialUseCase {
  private static final BigDecimal ZERO_MONEY = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

  private final RewardRepository port;
  private final UserRepository userPort;
  private final TransactionHistoryRepository transactionHistoryRepositoryPort;
  private final Clock clock;

  public record PayDebtPartialResult(
      boolean fullyPaid,
      BigDecimal amountPaid,
      BigDecimal principalPaid,
      BigDecimal interestPaid,
      BigDecimal remainingBalance,
      BigDecimal updatedUserCoins,
      Reward updatedReward,
      LocalDate userToday) {}

  @Autowired
  public PayDebtPartialUseCase(
      RewardRepository port,
      UserRepository userPort,
      TransactionHistoryRepository transactionHistoryRepositoryPort,
      Clock clock) {
    this.port = port;
    this.userPort = userPort;
    this.transactionHistoryRepositoryPort = transactionHistoryRepositoryPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public PayDebtPartialUseCase(
      RewardRepository port,
      UserRepository userPort,
      TransactionHistoryRepository transactionHistoryRepositoryPort) {
    this(port, userPort, transactionHistoryRepositoryPort, Clock.systemUTC());
  }

  @Transactional
  public PayDebtPartialResult execute(UUID rewardId, BigDecimal requestedAmount, UUID userIdLogado) {
    return execute(rewardId, requestedAmount, false, null, userIdLogado);
  }

  @Transactional
  public PayDebtPartialResult execute(
      UUID rewardId,
      BigDecimal requestedAmount,
      boolean payFull,
      BigDecimal expectedMaxAmount,
      UUID userIdLogado) {
    // 1. Bloqueia a linha do usuário (PESSIMISTIC_WRITE) para serializar débitos e pagamentos concorrentes
    User user = userPort.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    // 2. Busca e valida propriedade + elegibilidade de dívida ativa
    Reward reward = port.findById(rewardId)
        .orElseThrow(() -> new ResourceNotFoundException("Recompensa não encontrada."));
    reward.validateOwnership(userIdLogado);

    if (!reward.isDebt() || reward.getType() != RewardType.SINGLE_USE) {
      throw new DomainValidationException("Apenas dívidas ativas suportam abatimento ou quitação.");
    }

    LocalDate userToday = user.resolveLocalDate(clock);
    DebtInterestPolicy.DebtInterestSnapshot beforeSnapshot =
        DebtInterestPolicy.calculate(reward, userToday).orElseThrow();

    if (expectedMaxAmount != null && expectedMaxAmount.compareTo(BigDecimal.ZERO) > 0) {
      BigDecimal maxAccepted = expectedMaxAmount.setScale(2, RoundingMode.HALF_UP);
      if (payFull && beforeSnapshot.effectivePrice().compareTo(maxAccepted) > 0) {
        throw new DomainValidationException(
            "O saldo desta dívida foi atualizado para " + beforeSnapshot.effectivePrice()
                + " devido aos juros do novo dia. Atualize a tela para confirmar o novo valor.");
      }
    }

    BigDecimal amountToApply = payFull ? beforeSnapshot.effectivePrice() : requestedAmount;
    DebtInterestPolicy.PartialPaymentAllocation allocation =
        DebtInterestPolicy.simulatePartialPayment(beforeSnapshot, amountToApply);

    String debtReversalSnapshot =
        TransactionReversalPayload.toJson(
            TransactionReversalPayload.forDebtPayment(
                reward, allocation.fullyPaid()));

    // 3. Debita saldo efetivo (limitado ao saldo total da dívida)
    user.spendMoney(allocation.effectivePayment());
    userPort.save(user);

    BigDecimal remainingBalance;
    Reward updatedReward = null;
    if (allocation.fullyPaid()) {
      remainingBalance = ZERO_MONEY;
      port.deleteById(reward.getId());
    } else {
      reward.applyPartialDebtPayment(allocation, beforeSnapshot, userToday);
      updatedReward = port.save(reward);
      DebtInterestPolicy.DebtInterestSnapshot afterSnapshot =
          DebtInterestPolicy.calculate(updatedReward, userToday).orElseThrow();
      remainingBalance = afterSnapshot.effectivePrice();
    }

    // 4. Registra recibo no Histórico (DEBT_PAID com valor base, juros pagos e saldo restante)
    LocalDateTime nowLocal = LocalDateTime.ofInstant(clock.instant(), ZoneId.systemDefault());
    TransactionHistory transaction = DebtTransactionSupport.buildDebtPaidTransaction(
        userIdLogado,
        reward,
        allocation.effectivePayment(),
        allocation.principalPaid(),
        allocation.interestPaid(),
        remainingBalance,
        nowLocal,
        debtReversalSnapshot);

    transactionHistoryRepositoryPort.save(transaction);

    return new PayDebtPartialResult(
        allocation.fullyPaid(),
        allocation.effectivePayment(),
        allocation.principalPaid(),
        allocation.interestPaid(),
        remainingBalance,
        user.getCurrentCoins(),
        updatedReward,
        userToday);
  }
}
