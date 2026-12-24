package com.habitparty.application.usecases.task;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.entities.task.Task.TaskReward;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

/**
 * Reabre um Afazer (To-Do) já concluído para continuidade/expansão de escopo
 * SEM estornar XP, moedas ou histórico já recebidos.
 *
 * <p>Preserva o piso cumulativo já pago ({@code claimedXp}, {@code claimedCoins},
 * {@code claimedEffortUnits}, {@code claimedDifficulty}) no próprio {@link Todo},
 * permitindo adicionar novas etapas recompensadas ou elevar a dificuldade e receber
 * exclusivamente o delta positivo ao concluir novamente.</p>
 */
@Service
public class ReopenTodoUseCase {
  private final TaskRepository taskPort;
  private final TransactionHistoryRepository transactionPort;
  private final UserRepository userPort;
  private final Clock clock;
  private DailyResetUseCase dailyResetUseCase;
  private WorkspaceWriteGuard workspaceWriteGuard;
  private FocusRecordRepository focusRecordPort;
  private TransactionOperations transactionOperations;

  @Autowired
  public ReopenTodoUseCase(
      TaskRepository taskPort,
      TransactionHistoryRepository transactionPort,
      UserRepository userPort,
      Clock clock) {
    this.taskPort = taskPort;
    this.transactionPort = transactionPort;
    this.userPort = userPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public ReopenTodoUseCase(
      TaskRepository taskPort,
      TransactionHistoryRepository transactionPort,
      UserRepository userPort) {
    this(taskPort, transactionPort, userPort, Clock.systemUTC());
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
  public void setFocusRecordPort(FocusRecordRepository focusRecordPort) {
    this.focusRecordPort = focusRecordPort;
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

  public record ReopenResult(
      Task task,
      ZoneId userZone,
      LocalDate userToday,
      Integer todayFocusMinutes) {
  }

  public ReopenResult execute(UUID taskId, UUID userIdLogado) {
    // Executa virada pendente (REQUIRES_NEW) fora da transação para evitar self-deadlock no lock de users
    if (dailyResetUseCase != null) {
      dailyResetUseCase.resetUserIfDue(userIdLogado);
    }
    return executeInTransaction(() -> executeUnderTransaction(taskId, userIdLogado));
  }

  private ReopenResult executeUnderTransaction(UUID taskId, UUID userIdLogado) {
    // Lock pessimista no usuário serializa reabertura concorrente com conclusão/estorno/upgrade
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

    if (!(task instanceof Todo todo)) {
      throw new DomainValidationException(
          "A reabertura mantendo a recompensa está disponível apenas para Afazeres (To-Do).");
    }

    if (todo.getStatus() != TaskStatus.COMPLETED) {
      throw new DomainValidationException(
          "Apenas Afazeres concluídos podem ser reabertos para continuidade.");
    }

    ZoneId userZone = user.resolveZoneId(clock.getZone());
    LocalDate today = LocalDate.now(clock.withZone(userZone));

    // Garante que o piso já pago esteja materializado mesmo para dados legados sem backfill
    if (!todo.hasIncrementalClaimBaseline()) {
      List<TransactionHistory> latestTxs = transactionPort != null
          ? transactionPort.findTop2ByUserIdAndReferenceIdAndType(
              userIdLogado, todo.getId(), TransactionType.TODO_COMPLETED)
          : List.of();
      if (latestTxs != null && !latestTxs.isEmpty()) {
        TransactionHistory latestTx = latestTxs.get(0);
        int txXp = Math.max(0, latestTx.getXpAmount());
        BigDecimal txCoins = latestTx.getGoldAmount().orElse(BigDecimal.ZERO).max(BigDecimal.ZERO);
        int txUnits = Math.max(1, latestTx.getEffortUnitsSnapshot().orElse(1));
        TaskDifficulty txDifficulty = latestTx.getDifficultySnapshot().orElse(todo.getDifficulty());
        todo.recordClaimedReward(txXp, txCoins, txUnits, txDifficulty);
      } else {
        LocalDate refDate = TaskEffortUpgradeSupport.resolveTodoRewardReferenceDate(todo, today);
        TaskReward fallback = todo.calculateReward(refDate);
        todo.recordClaimedReward(
            fallback.xp(),
            fallback.coins(),
            1,
            todo.getDifficulty());
      }
    }

    todo.markReopened();
    Task savedTask = taskPort.save(todo);
    Integer todayFocusMinutes = focusRecordPort != null
        ? focusRecordPort.sumProductiveFocusMinutesByTaskIdOnDate(userIdLogado, todo.getId(), today, userZone)
        : null;

    return new ReopenResult(savedTask, userZone, today, todayFocusMinutes);
  }
}
