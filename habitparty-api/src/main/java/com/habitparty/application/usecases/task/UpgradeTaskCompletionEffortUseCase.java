package com.habitparty.application.usecases.task;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.events.TaskCompletedEvent;
import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.TaskFocusEffortPolicy.EffortUpgradeEvaluation;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

/**
 * Eleva o esforço/recompensa da conclusão recente de uma tarefa (Diária ou Afazer)
 * quando o tempo real focado superou a dificuldade original.
 *
 * <p>Em Diárias, atualiza apenas a transação e as métricas da conclusão de hoje,
 * preservando a dificuldade configurada da rotina para os próximos dias.
 * Em Afazeres (To-Do), também atualiza a dificuldade da própria tarefa concluída.
 * Também trava a reatribuição de {@code taskId} nas sessões de foco contabilizadas
 * para impedir farm infinito movendo a mesma sessão entre tarefas.</p>
 */
@Service
public class UpgradeTaskCompletionEffortUseCase {
  private final TaskRepository taskPort;
  private final TransactionHistoryRepository transactionPort;
  private final UserRepository userPort;
  private final FocusRecordRepository focusRecordPort;
  private final EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private final Clock clock;
  private final ApplicationEventPublisher eventPublisher;
  private DailyResetUseCase dailyResetUseCase;
  private WorkspaceWriteGuard workspaceWriteGuard;
  private BoardColumnRepository boardColumnPort;
  private TransactionOperations transactionOperations;

  @Autowired
  public UpgradeTaskCompletionEffortUseCase(
      TaskRepository taskPort,
      TransactionHistoryRepository transactionPort,
      UserRepository userPort,
      FocusRecordRepository focusRecordPort,
      EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase,
      Clock clock,
      ApplicationEventPublisher eventPublisher) {
    this.taskPort = taskPort;
    this.transactionPort = transactionPort;
    this.userPort = userPort;
    this.focusRecordPort = focusRecordPort;
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
    this.clock = clock != null ? clock : Clock.systemUTC();
    this.eventPublisher = eventPublisher;
  }

  public UpgradeTaskCompletionEffortUseCase(
      TaskRepository taskPort,
      TransactionHistoryRepository transactionPort,
      UserRepository userPort,
      FocusRecordRepository focusRecordPort,
      Clock clock) {
    this(taskPort, transactionPort, userPort, focusRecordPort, null, clock, null);
  }

  @Autowired(required = false)
  public void setDailyResetUseCase(DailyResetUseCase dailyResetUseCase) {
    this.dailyResetUseCase = dailyResetUseCase;
  }

  @Autowired(required = false)
  public void setWorkspaceWriteGuard(WorkspaceWriteGuard workspaceWriteGuard) {
    this.workspaceWriteGuard = workspaceWriteGuard;
  }

  @Autowired(required = false)
  public void setBoardColumnPort(BoardColumnRepository boardColumnPort) {
    this.boardColumnPort = boardColumnPort;
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  private <T> T executeInTransaction(Supplier<T> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
  }

  public record UpgradeResult(
      Task task,
      int earnedXp,
      BigDecimal earnedCoins,
      int todayFocusMinutes,
      TaskDifficulty upgradedDifficulty,
      int upgradedEffortUnits,
      ZoneId userZone,
      LocalDate userToday) {
  }

  public UpgradeResult execute(UUID taskId, UUID userIdLogado) {
    // Executa virada pendente (REQUIRES_NEW) fora da transação para evitar self-deadlock no lock de users
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
    }
    return executeInTransaction(() -> executeUnderTransaction(taskId, userIdLogado));
  }

  private UpgradeResult executeUnderTransaction(UUID taskId, UUID userIdLogado) {
    // Lock pessimista no usuário evita créditos duplicados em cliques concorrentes
    User user = userPort.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    Task task = taskPort.findById(taskId)
        .orElseThrow(() -> new ResourceNotFoundException("Tarefa não encontrada."));
    task.validateOwnership(userIdLogado);

    if (workspaceWriteGuard != null) {
      workspaceWriteGuard.assertColumnWritable(
          task.getBoardColumnId(),
          userIdLogado,
          "Este ambiente está em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). Faça upgrade para Premium para atualizar tarefas nele!");
    }

    if (!(task instanceof Daily || task instanceof Todo)) {
      throw new DomainValidationException(
          "O ajuste de esforço por foco está disponível apenas para Diárias e Afazeres.");
    }

    ZoneId storageZone = clock.getZone();
    ZoneId userZone = user.resolveZoneId(storageZone);
    LocalDate today = LocalDate.now(clock.withZone(userZone));

    if (task.getStatus() != TaskStatus.COMPLETED || !task.isRewardAlreadyClaimed(today)) {
      throw new DomainValidationException(
          "Conclua a tarefa antes de elevar o esforço desta entrega.");
    }

    TransactionType txType = TaskEffortUpgradeSupport.completionTransactionType(task);
    List<TransactionHistory> latestTxs = transactionPort.findTop2ByUserIdAndReferenceIdAndType(
        userIdLogado, task.getId(), txType);
    TransactionHistory latestTx = (latestTxs != null && !latestTxs.isEmpty()) ? latestTxs.get(0) : null;
    LocalDate txDate = latestTx != null
        ? TaskEffortUpgradeSupport.resolveTransactionDate(latestTx, storageZone, userZone)
        : null;
    // Se o Afazer foi reaberto e reconcluído sem gerar nova transação (delta 0, lastCompletionGrantedReward == false),
    // nunca muta a transação de um ciclo anterior (ex.: concluído ontem e reaberto hoje): cria nova tx incremental hoje.
    boolean isReopenedTodoZeroDeltaCompletion = task instanceof Todo reopenedTodo
        && reopenedTodo.hasIncrementalClaimBaseline()
        && !reopenedTodo.isLastCompletionGrantedReward();

    boolean hasEligibleRecentTx = !isReopenedTodoZeroDeltaCompletion
        && latestTx != null
        && txDate != null
        && TaskEffortUpgradeSupport.isWithinUpgradeWindow(task, txDate, today);

    // Afazer reaberto e reconcluído na janela atual sem gerar nova tx (delta 0) ainda pode elevar por foco hoje
    boolean isEligibleReopenedTodoWithoutRecentTx = !hasEligibleRecentTx
        && task instanceof Todo reopenedTodo
        && reopenedTodo.hasIncrementalClaimBaseline()
        && reopenedTodo.getCompletedAt() != null
        && TaskEffortUpgradeSupport.isWithinUpgradeWindow(
            reopenedTodo, reopenedTodo.getCompletedAt().toLocalDate(), today);

    if (!hasEligibleRecentTx && !isEligibleReopenedTodoWithoutRecentTx) {
      if (latestTx == null) {
        throw new DomainValidationException("Nenhuma transação de conclusão elegível foi encontrada para ajuste.");
      }
      if (txDate == null) {
        throw new DomainValidationException("Transação de conclusão sem data válida para ajuste.");
      }
      throw new DomainValidationException(
          task instanceof Daily
              ? "Só é possível elevar o esforço da conclusão de hoje da Diária."
              : "A janela para elevar o esforço desta tarefa já expirou.");
    }

    int todayFocusMinutes = focusRecordPort != null
        ? focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userIdLogado, task.getId(), today, userZone)
        : 0;
    int relevantMinutes = TaskFocusSnapshotResolver.resolveRelevantFocusMinutes(task, todayFocusMinutes);

    EffortUpgradeEvaluation evaluation = (hasEligibleRecentTx
        ? TaskEffortUpgradeSupport.evaluateFromTransaction(task, latestTx, relevantMinutes, txDate)
        : TaskEffortUpgradeSupport.evaluateFromTodoBaseline((Todo) task, relevantMinutes, today))
        .orElseThrow(() -> new DomainValidationException(
            "O esforço desta conclusão já está compatível com o tempo focado."));

    TaskDifficulty recordedDifficulty = evaluation.currentDifficulty();
    int recordedUnits = Math.max(1, evaluation.currentEffortUnits());

    UserLevel levelBefore = user.getCurrentLevel();
    if (evaluation.deltaXp() > 0) {
      user.addXp(evaluation.deltaXp());
    }
    if (evaluation.deltaCoins().compareTo(BigDecimal.ZERO) > 0) {
      user.addCoins(evaluation.deltaCoins());
    }
    if (user.getStats() != null) {
      user.getStats().recordTaskEffortUpgrade(
          recordedDifficulty == TaskDifficulty.HARD,
          evaluation.suggestedDifficulty() == TaskDifficulty.HARD,
          task.isHardcoreModeEnabled(),
          recordedUnits,
          evaluation.suggestedEffortUnits());
    }
    if (isEligibleReopenedTodoWithoutRecentTx) {
      TaskGamificationHelper.incrementTodayStreakIfEligible(
          user, userZone, today, transactionPort, focusRecordPort);
    }
    UserLevel levelAfter = user.getCurrentLevel();
    UserLevel reachedLevel = levelAfter.ordinal() > levelBefore.ordinal() ? levelAfter : null;

    userPort.save(user);

    int deltaUnits = Math.max(0, evaluation.suggestedEffortUnits() - recordedUnits);
    Task.TaskReward preservedHardcoreBonus = (hasEligibleRecentTx && latestTx != null && latestTx.isHardcoreBonusApplied())
        ? TaskEffortUpgradeSupport.resolvePreservedHardcoreBonus(task, latestTx)
        : new Task.TaskReward(0, BigDecimal.ZERO);
    Task savedTask = task;
    // Persiste a Task ANTES dos @Modifying(clearAutomatically = true) para evitar SELECT extra de re-fetch.
    // Em Afazeres (tarefa única), atualiza também a dificuldade e o piso cumulativo pago do card concluído.
    // Em Diárias, preserva a dificuldade configurada para não alterar a rotina de amanhã.
    if (task instanceof Todo todo) {
      if (todo.getDifficulty() == null
          || evaluation.suggestedDifficulty().ordinal() > todo.getDifficulty().ordinal()) {
        todo.upgradeDifficulty(evaluation.suggestedDifficulty());
      }
      todo.recordClaimedReward(
          evaluation.targetXp() + preservedHardcoreBonus.xp(),
          evaluation.targetCoins().add(preservedHardcoreBonus.coins()),
          evaluation.suggestedEffortUnits(),
          evaluation.suggestedDifficulty());
      todo.markLastCompletionGrantedReward(true);
      savedTask = taskPort.save(todo);
    }

    if (isEligibleReopenedTodoWithoutRecentTx && task instanceof Todo todo) {
      String columnName = TaskGamificationHelper.resolveColumnName(boardColumnPort, todo);
      TransactionHistory deltaTx = TaskGamificationHelper.buildTodoDeltaTransaction(
          userIdLogado,
          todo,
          evaluation.deltaXp(),
          evaluation.deltaCoins(),
          evaluation.suggestedDifficulty(),
          deltaUnits,
          columnName,
          clock);
      transactionPort.save(deltaTx);
    } else {
      int txCurrentXp = Math.max(0, latestTx.getXpAmount());
      BigDecimal txCurrentCoins = latestTx.getGoldAmount().orElse(BigDecimal.ZERO).max(BigDecimal.ZERO);
      int txCurrentUnits = Math.max(0, latestTx.getEffortUnitsSnapshot().orElse(1));
      int nextTxXp = task instanceof Todo
          ? txCurrentXp + evaluation.deltaXp()
          : evaluation.targetXp() + preservedHardcoreBonus.xp();
      BigDecimal nextTxCoins = task instanceof Todo
          ? txCurrentCoins.add(evaluation.deltaCoins())
          : evaluation.targetCoins().add(preservedHardcoreBonus.coins());
      int nextTxUnits = task instanceof Todo ? txCurrentUnits + deltaUnits : evaluation.suggestedEffortUnits();

      int updatedRows = transactionPort.updateTaskCompletionEffortSnapshot(
          latestTx.getId(),
          userIdLogado,
          nextTxXp,
          nextTxCoins,
          evaluation.suggestedDifficulty(),
          nextTxUnits);
      if (updatedRows == 0) {
        throw new DomainValidationException("A transação de conclusão não está mais disponível para ajuste.");
      }
    }

    // Antifraude: trava o vínculo taskId nas sessões contabilizadas para impedir reuso em outras tarefas
    if (focusRecordPort != null) {
      if (task instanceof Daily) {
        focusRecordPort.updateTaskLinkLockedForTaskOnDate(userIdLogado, task.getId(), today, userZone, true);
      } else {
        focusRecordPort.updateTaskLinkLockedForTask(userIdLogado, task.getId(), true);
      }
    }

    if (eventPublisher != null) {
      eventPublisher.publishEvent(new TaskCompletedEvent(user.getId(), reachedLevel));
    } else if (evaluateUserAchievementsUseCase != null) {
      evaluateUserAchievementsUseCase.execute(user);
      if (reachedLevel != null) {
        evaluateUserAchievementsUseCase.notifyLevelMilestoneIfReached(user.getId(), reachedLevel);
      }
    }

    return new UpgradeResult(
        savedTask,
        evaluation.deltaXp(),
        evaluation.deltaCoins(),
        todayFocusMinutes,
        evaluation.suggestedDifficulty(),
        evaluation.suggestedEffortUnits(),
        userZone,
        today);
  }
}
