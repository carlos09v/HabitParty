package com.habitparty.application.usecases.user;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.task.DailyResetUseCase;
import com.habitparty.application.usecases.user.EffectiveStreakResolver.UserWithEffectiveStreak;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.user.GlobalStreakRecoveryPolicy.StreakRecoveryOutcome;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class RecoverGlobalStreakUseCase {

  private static final DateTimeFormatter MISSED_DATE_FORMATTER = DateTimeFormatter.ofPattern("dd/MM/yyyy");

  private final UserRepository userPort;
  private final TransactionHistoryRepository transactionPort;
  private final EffectiveStreakResolver effectiveStreakResolver;
  private final DailyResetUseCase dailyResetUseCase;
  private final EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private final Clock clock;
  private TransactionOperations transactionOperations;

  @Autowired
  public RecoverGlobalStreakUseCase(
      UserRepository userPort,
      TransactionHistoryRepository transactionPort,
      @Nullable EffectiveStreakResolver effectiveStreakResolver,
      @Nullable DailyResetUseCase dailyResetUseCase,
      @Nullable EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase,
      @Nullable Clock clock) {
    this.userPort = userPort;
    this.transactionPort = transactionPort;
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
    this.effectiveStreakResolver = effectiveStreakResolver != null
        ? effectiveStreakResolver
        : new EffectiveStreakResolver(transactionPort, this.clock);
    this.dailyResetUseCase = dailyResetUseCase;
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
  }

  public RecoverGlobalStreakUseCase(
      UserRepository userPort,
      TransactionHistoryRepository transactionPort,
      Clock clock) {
    this(userPort, transactionPort, new EffectiveStreakResolver(transactionPort, clock), null, null, clock);
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  public UserWithEffectiveStreak execute(UUID userId) {
    // Executa virada pendente (REQUIRES_NEW) fora da transação para evitar 2 conexões simultâneas no HikariCP
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userId);
    }

    if (transactionOperations == null) {
      return executeUnderTransaction(userId);
    }
    return transactionOperations.execute(status -> executeUnderTransaction(userId));
  }

  private UserWithEffectiveStreak executeUnderTransaction(UUID userId) {
    User user = userPort.findByIdForUpdate(userId)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    ZoneId userZone = user.resolveZoneId(clock.getZone());
    LocalDate today = LocalDate.now(clock.withZone(userZone));

    StreakRecoveryOutcome outcome = user.recoverStreak(today);
    User savedUser = userPort.save(user);

    String description = "Dia protegido: " + outcome.missedDate().format(MISSED_DATE_FORMATTER)
        + " • Ofensiva restaurada para " + outcome.newCurrentStreak()
        + (outcome.newCurrentStreak() == 1 ? " dia" : " dias");

    TransactionHistory transaction = new TransactionHistory(
        null,
        savedUser.getId(),
        null,
        outcome.costPaid().negate(),
        0,
        outcome.costPaid(),
        TransactionType.STREAK_RECOVERED,
        "Proteção de Ofensiva (" + outcome.recoveredFrom() + " dias)",
        "shield-check",
        null,
        null,
        null,
        null,
        description,
        null,
        null,
        null,
        null,
        null,
        LocalDateTime.ofInstant(clock.instant(), clock.getZone()));
    transactionPort.save(transaction);

    if (evaluateUserAchievementsUseCase != null) {
      evaluateUserAchievementsUseCase.execute(savedUser);
    }

    return effectiveStreakResolver.wrap(savedUser);
  }
}
