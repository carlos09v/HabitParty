package com.habitparty.application.usecases.user;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.ProfileHighlightRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.SocialNotificationRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserAchievementRepository;
import com.habitparty.application.ports.UserArtifactRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.achievement.GetUserRetrospectiveUseCase;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.AccountResetScope;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ResetUserAccountUseCase {

  private final UserRepository userPort;
  private final TaskRepository taskPort;
  private final BoardColumnRepository boardColumnPort;
  private final WorkspaceRepository workspacePort;
  private final RewardRepository rewardPort;
  private final InventoryItemRepository inventoryItemPort;
  private final FocusRecordRepository focusRecordPort;
  private final FocusActivityRepository focusActivityPort;
  private final TransactionHistoryRepository transactionHistoryPort;
  private final UserAchievementRepository userAchievementPort;
  private final ProfileHighlightRepository profileHighlightPort;
  private final SocialNotificationRepository socialNotificationPort;
  private final EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private final UserArtifactRepository userArtifactPort;
  private RewardQueueItemRepository rewardQueueItemPort;
  private GetUserRetrospectiveUseCase getUserRetrospectiveUseCase;

  @Autowired(required = false)
  public void setRewardQueueItemPort(RewardQueueItemRepository rewardQueueItemPort) {
    this.rewardQueueItemPort = rewardQueueItemPort;
  }

  @Autowired(required = false)
  public void setGetUserRetrospectiveUseCase(@Nullable GetUserRetrospectiveUseCase getUserRetrospectiveUseCase) {
    this.getUserRetrospectiveUseCase = getUserRetrospectiveUseCase;
  }

  public ResetUserAccountUseCase(
      UserRepository userPort,
      TaskRepository taskPort,
      BoardColumnRepository boardColumnPort,
      WorkspaceRepository workspacePort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort,
      FocusActivityRepository focusActivityPort,
      TransactionHistoryRepository transactionHistoryPort,
      @Nullable UserAchievementRepository userAchievementPort,
      @Nullable ProfileHighlightRepository profileHighlightPort,
      @Nullable SocialNotificationRepository socialNotificationPort) {
    this(
        userPort,
        taskPort,
        boardColumnPort,
        workspacePort,
        rewardPort,
        inventoryItemPort,
        focusRecordPort,
        focusActivityPort,
        transactionHistoryPort,
        userAchievementPort,
        profileHighlightPort,
        socialNotificationPort,
        null,
        null);
  }

  public ResetUserAccountUseCase(
      UserRepository userPort,
      TaskRepository taskPort,
      BoardColumnRepository boardColumnPort,
      WorkspaceRepository workspacePort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort,
      FocusActivityRepository focusActivityPort,
      TransactionHistoryRepository transactionHistoryPort,
      @Nullable UserAchievementRepository userAchievementPort,
      @Nullable ProfileHighlightRepository profileHighlightPort,
      @Nullable SocialNotificationRepository socialNotificationPort,
      @Nullable EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    this(
        userPort,
        taskPort,
        boardColumnPort,
        workspacePort,
        rewardPort,
        inventoryItemPort,
        focusRecordPort,
        focusActivityPort,
        transactionHistoryPort,
        userAchievementPort,
        profileHighlightPort,
        socialNotificationPort,
        evaluateUserAchievementsUseCase,
        null);
  }

  @Autowired
  public ResetUserAccountUseCase(
      UserRepository userPort,
      TaskRepository taskPort,
      BoardColumnRepository boardColumnPort,
      WorkspaceRepository workspacePort,
      RewardRepository rewardPort,
      InventoryItemRepository inventoryItemPort,
      FocusRecordRepository focusRecordPort,
      FocusActivityRepository focusActivityPort,
      TransactionHistoryRepository transactionHistoryPort,
      @Nullable UserAchievementRepository userAchievementPort,
      @Nullable ProfileHighlightRepository profileHighlightPort,
      @Nullable SocialNotificationRepository socialNotificationPort,
      @Nullable EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase,
      @Nullable UserArtifactRepository userArtifactPort) {
    this.userPort = userPort;
    this.taskPort = taskPort;
    this.boardColumnPort = boardColumnPort;
    this.workspacePort = workspacePort;
    this.rewardPort = rewardPort;
    this.inventoryItemPort = inventoryItemPort;
    this.focusRecordPort = focusRecordPort;
    this.focusActivityPort = focusActivityPort;
    this.transactionHistoryPort = transactionHistoryPort;
    this.userAchievementPort = userAchievementPort;
    this.profileHighlightPort = profileHighlightPort;
    this.socialNotificationPort = socialNotificationPort;
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
    this.userArtifactPort = userArtifactPort;
  }

  /**
   * Redefine os dados do usuário conforme o escopo escolhido, mantendo conta, login e assinatura ativos.
   */
  @Transactional
  public User execute(UUID userId, AccountResetScope scope) {
    return execute(userId, scope, false);
  }

  /**
   * Redefine os dados do usuário conforme o escopo escolhido.
   * No modo METRICS, preserva o histórico de transações e registros de foco a menos que {@code deleteHistory} seja verdadeiro.
   */
  @Transactional
  public User execute(UUID userId, AccountResetScope scope, boolean deleteHistory) {
    if (scope == null) {
      throw new DomainValidationException("O escopo do reset é obrigatório.");
    }

    User user = userPort.findByIdForUpdate(userId)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));

    boolean shouldDeleteHistory = scope == AccountResetScope.COMPLETE || deleteHistory;
    if (shouldDeleteHistory) {
      transactionHistoryPort.deleteAllByUserId(userId);
      focusRecordPort.deleteAllByUserId(userId);
    }
    if (profileHighlightPort != null) {
      profileHighlightPort.deleteAllByUserId(userId);
    }
    if (userAchievementPort != null) {
      userAchievementPort.deleteAllByUserId(userId);
    }

    if (scope == AccountResetScope.METRICS) {
      // Zera apenas contadores/streaks em tarefas existentes, preservando estrutura do usuário
      if (userArtifactPort != null) {
        userArtifactPort.deleteAchievementArtifactsByUserId(userId);
      }
      taskPort.resetMetricsByUserId(userId);
    } else if (scope == AccountResetScope.COMPLETE) {
      // Limpa todo conteúdo criado pelo usuário em ordem bottom-up, mantendo conta, assinatura e amizades
      if (userArtifactPort != null) {
        userArtifactPort.deleteAllByUserId(userId);
      }
      taskPort.deleteAllByUserId(userId);
      boardColumnPort.deleteAllByUserId(userId);
      workspacePort.deleteAllByUserId(userId);
      focusActivityPort.deleteAllByUserId(userId);
      inventoryItemPort.deleteAllByUserId(userId);
      if (rewardQueueItemPort != null) {
        rewardQueueItemPort.deleteAllByUserId(userId);
      }
      rewardPort.deleteAllByUserId(userId);
      if (socialNotificationPort != null) {
        socialNotificationPort.deleteAllByUserId(userId);
      }
      user.resetShowcaseCosmetics();
      user.resetOnboardingGuide();
    }

    user.resetStats();
    if (scope == AccountResetScope.METRICS) {
      user.revalidateShowcaseCosmeticsAfterMetricsReset(shouldDeleteHistory);
      if (user.getStats() != null) {
        // Workspaces existentes são preservados no reset de métricas; sincroniza o contador para não bloquear a conquista WORKSPACE_ARCHITECT
        int existingWorkspaces = Math.max(0, workspacePort.countByUserId(userId));
        user.getStats().setTotalWorkspacesCreated(existingWorkspaces);
      }
    }

    User savedUser = userPort.save(user);
    if (evaluateUserAchievementsUseCase != null) {
      evaluateUserAchievementsUseCase.execute(savedUser);
    }
    invalidateRetrospectiveCacheAfterCommit(userId);
    return savedUser;
  }

  private void invalidateRetrospectiveCacheAfterCommit(UUID userId) {
    if (getUserRetrospectiveUseCase == null || userId == null) {
      return;
    }
    if (TransactionSynchronizationManager.isActualTransactionActive()
        && TransactionSynchronizationManager.isSynchronizationActive()) {
      TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
        @Override
        public void afterCommit() {
          getUserRetrospectiveUseCase.invalidateUserCache(userId);
        }
      });
    } else {
      getUserRetrospectiveUseCase.invalidateUserCache(userId);
    }
  }
}
