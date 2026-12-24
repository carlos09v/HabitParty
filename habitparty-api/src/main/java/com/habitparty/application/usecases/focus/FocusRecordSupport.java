package com.habitparty.application.usecases.focus;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import org.springframework.lang.Nullable;

import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.common.UtcDateTimeMapper;
import com.habitparty.application.usecases.workspace.WorkspaceWriteGuard;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

/**
 * Helpers compartilhados pelos casos de uso de criação e atualização de registros de foco,
 * centralizando validações de acesso, vínculos de tarefas, fusos horários e conquistas de cupons.
 */
public final class FocusRecordSupport {

  public static final int FREE_ACTIVE_ACTIVITY_LIMIT = 4;
  public static final int MAX_HISTORY_DESCRIPTION_LENGTH = 500;
  public static final Duration MAX_FUTURE_END_TIME_TOLERANCE = Duration.ofMinutes(5);
  public static final int MAX_MANUAL_RETROACTIVE_DAYS = 7;
  public static final Duration MAX_MANUAL_SESSION_DURATION = Duration.ofHours(4);

  record ResolvedFocusTimeWindow(
      LocalDateTime userStartTime,
      LocalDateTime userEndTime,
      LocalDateTime serverStartTime,
      LocalDateTime serverEndTime,
      long durationSeconds) {}

  private FocusRecordSupport() {}

  static Task loadAndValidateLinkedTask(
      UUID userId,
      UUID taskId,
      @Nullable TaskRepository taskPort,
      String missingPortMessage) {
    return loadAndValidateLinkedTask(userId, taskId, taskPort, null, missingPortMessage);
  }

  static Task loadAndValidateLinkedTask(
      UUID userId,
      UUID taskId,
      @Nullable TaskRepository taskPort,
      @Nullable WorkspaceWriteGuard workspaceWriteGuard,
      String missingPortMessage) {
    if (taskPort == null) {
      throw new IllegalStateException(missingPortMessage);
    }
    Task task = taskPort.findById(taskId)
        .orElseThrow(() -> new ResourceNotFoundException("Tarefa vinculada ao foco não foi encontrada."));
    task.validateOwnership(userId);
    if (task.getTaskType() == TaskType.HABIT) {
      throw new DomainValidationException(
          "Apenas tarefas Diárias e Afazeres podem ser vinculadas a sessões de foco.");
    }
    if (workspaceWriteGuard != null && task.getBoardColumnId() != null) {
      workspaceWriteGuard.assertColumnWritable(
          task.getBoardColumnId(),
          userId,
          "Esta tarefa pertence a um ambiente em modo somente-leitura no plano Free (máximo de 2 ambientes ativos). Faça upgrade para Premium para vinculá-la ao foco!");
    }
    return task;
  }

  public static void validateFreePlanActivityAccess(
      UUID userId,
      UUID activityId,
      @Nullable User user,
      @Nullable FocusActivityRepository focusActivityPort) {
    if (user == null || user.isPremium() || focusActivityPort == null) {
      return;
    }
    List<FocusActivity> userActivities = focusActivityPort.findAllByUserIdOrderByOrderIndex(userId);
    int actIndex = -1;
    for (int i = 0; i < userActivities.size(); i++) {
      if (userActivities.get(i).getId().equals(activityId)) {
        actIndex = i;
        break;
      }
    }
    if (actIndex >= FREE_ACTIVE_ACTIVITY_LIMIT) {
      throw new LimitExceededException(
          "Esta atividade está pausada no plano Free (máximo de 4 atividades ativas). Assine o plano Premium para utilizá-la!");
    }
  }

  public static void evaluateCouponDepletionAchievement(
      UUID userId,
      InventoryItem item,
      int secondsBefore,
      int secondsAfter,
      @Nullable User loadedUser,
      @Nullable UserRepository userPort,
      @Nullable EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    boolean isTimeBasedCoupon = item.getRemainingSeconds().isPresent();
    if (!isTimeBasedCoupon || secondsBefore <= 1 || secondsAfter > 1 || userPort == null) {
      return;
    }
    User couponOwner = loadedUser != null
        ? loadedUser
        : userPort.findByIdForUpdate(userId).orElse(null);
    if (couponOwner != null && couponOwner.getStats() != null) {
      couponOwner.getStats().recordCouponDepleted();
      userPort.save(couponOwner);
      if (evaluateUserAchievementsUseCase != null) {
        evaluateUserAchievementsUseCase.execute(couponOwner);
      }
    }
  }

  /**
   * Estorna o contador de cupons esgotados quando um cupom TIME_BASED volta do estado
   * CONSUMED para AVAILABLE (exclusão ou encurtamento do registro de foco), impedindo
   * farm infinito da conquista "Alquimista do Tempo".
   */
  public static void revertCouponDepletionStat(
      UUID userId,
      int reactivatedCouponsCount,
      @Nullable User loadedUser,
      @Nullable UserRepository userPort) {
    if (reactivatedCouponsCount <= 0 || userPort == null || userId == null) {
      return;
    }
    User couponOwner = loadedUser != null
        ? loadedUser
        : userPort.findByIdForUpdate(userId).orElse(null);
    if (couponOwner != null && couponOwner.getStats() != null) {
      for (int i = 0; i < reactivatedCouponsCount; i++) {
        couponOwner.getStats().revertCouponDepleted();
      }
      userPort.save(couponOwner);
    }
  }

  /**
   * Coleta todos os registros de foco de um item de inventário em ordem cronológica,
   * garantindo que o registro recém-salvo ({@code currentRecord}) esteja incluído/atualizado.
   */
  public static List<FocusRecord> collectInventoryRecordsIncluding(
      UUID itemId,
      @Nullable FocusRecord currentRecord,
      @Nullable FocusRecordRepository focusRecordPort) {
    List<FocusRecord> records = new ArrayList<>();
    if (focusRecordPort != null && itemId != null) {
      List<FocusRecord> fetched = focusRecordPort.findAllByInventoryItemIdOrderByStartTimeAsc(itemId);
      if (fetched != null) {
        for (FocusRecord r : fetched) {
          if (r != null) {
            records.add(r);
          }
        }
      }
    }
    if (currentRecord != null) {
      boolean replaced = false;
      for (int i = 0; i < records.size(); i++) {
        if (Objects.equals(records.get(i).getId(), currentRecord.getId())) {
          records.set(i, currentRecord);
          replaced = true;
          break;
        }
      }
      if (!replaced) {
        records.add(currentRecord);
      }
    }
    records.sort(
        Comparator.comparing(FocusRecord::getStartTime, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparing(FocusRecord::getEndTime, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparing(FocusRecord::getId, Comparator.nullsLast(Comparator.naturalOrder())));
    return records;
  }

  /**
   * Consolida todas as anotações não vazias de um cupom em ordem cronológica, separadas por
   * quebra de linha e limitadas ao tamanho máximo aceito pela coluna {@code description_snapshot},
   * preservando pares substitutos UTF-16 (emojis) ao truncar.
   */
  @Nullable
  public static String consolidateInventoryNotes(List<FocusRecord> records) {
    if (records == null || records.isEmpty()) {
      return null;
    }
    List<String> nonEmptyNotes = new ArrayList<>();
    for (FocusRecord record : records) {
      if (record == null) {
        continue;
      }
      record.getNotes()
          .map(String::trim)
          .filter(n -> !n.isEmpty())
          .ifPresent(nonEmptyNotes::add);
    }
    if (nonEmptyNotes.isEmpty()) {
      return null;
    }
    String joined = String.join("\n", nonEmptyNotes);
    if (joined.length() <= MAX_HISTORY_DESCRIPTION_LENGTH) {
      return joined;
    }
    int cutIndex = MAX_HISTORY_DESCRIPTION_LENGTH - 1;
    if (cutIndex > 0 && Character.isHighSurrogate(joined.charAt(cutIndex - 1))) {
      cutIndex--;
    }
    return joined.substring(0, cutIndex).trim() + "…";
  }

  @Nullable
  public static Integer resolveConsumedDurationMinutes(
      InventoryItem item,
      List<FocusRecord> records,
      int fallbackSeconds) {
    if (item == null || item.getRewardTypeSnapshot() != RewardType.TIME_BASED) {
      return null;
    }
    long totalSeconds = sumFocusRecordSeconds(records);
    if (totalSeconds <= 0L) {
      totalSeconds = Math.max(0, fallbackSeconds);
    }
    if (totalSeconds <= 0L) {
      return null;
    }
    return Math.max(1, (int) Math.ceil(totalSeconds / 60.0));
  }

  public static long sumFocusRecordSeconds(@Nullable List<FocusRecord> records) {
    long totalSeconds = 0L;
    if (records != null) {
      for (FocusRecord record : records) {
        if (record != null) {
          totalSeconds += Math.max(0, record.getDurationSeconds());
        }
      }
    }
    return totalSeconds;
  }

  /**
   * Preenche {@code originalDurationSeconds} quando ausente (ex.: cupons pré-V37 parcialmente usados),
   * somando o tempo já gasto em registros de foco com o saldo restante atual do item.
   */
  public static void ensureOriginalDurationSeconds(
      @Nullable InventoryItem item,
      @Nullable List<FocusRecord> records,
      int fallbackSeconds) {
    if (item == null
        || item.getRewardTypeSnapshot() != RewardType.TIME_BASED
        || item.getOriginalDurationSeconds().isPresent()) {
      return;
    }
    long computed = sumFocusRecordSeconds(records) + Math.max(0, item.getRemainingSeconds().orElse(0));
    if (computed <= 0L) {
      computed = Math.max(0L, fallbackSeconds);
    }
    if (computed > 0L) {
      item.setOriginalDurationSeconds((int) Math.min(Integer.MAX_VALUE, computed));
    }
  }

  public static TransactionHistory buildItemConsumedTransaction(
      UUID userId,
      InventoryItem item,
      @Nullable String descriptionSnapshot,
      @Nullable Integer durationMinutesSnapshot,
      @Nullable LocalDateTime createdAt) {
    String enrichedDescription = enrichWithQueueSelection(item, descriptionSnapshot);
    return new TransactionHistory(
        null,
        userId,
        item.getId(),
        BigDecimal.ZERO,
        0,
        item.getPriceSnapshot(),
        TransactionType.ITEM_CONSUMED,
        item.getNameSnapshot(),
        item.getIconSnapshot().orElse(null),
        item.getPackageLevelSnapshot().orElse(null),
        null,
        null,
        null,
        enrichedDescription,
        null,
        null,
        item.getRewardTypeSnapshot(),
        null,
        durationMinutesSnapshot,
        createdAt);
  }

  @Nullable
  public static String enrichWithQueueSelection(
      @Nullable InventoryItem item,
      @Nullable String descriptionSnapshot) {
    String cleanNote = (descriptionSnapshot != null && !descriptionSnapshot.trim().isEmpty())
        ? descriptionSnapshot.trim()
        : null;
    if (item == null || item.getSelectedQueueTitle().isEmpty()) {
      return truncateHistoryDescription(cleanNote);
    }
    String title = item.getSelectedQueueTitle().get().trim();
    if (title.isEmpty()) {
      return truncateHistoryDescription(cleanNote);
    }
    String url = item.getSelectedQueueUrl().map(String::trim).filter(u -> !u.isEmpty()).orElse(null);
    String queueLabel = url != null ? title + " (" + url + ")" : title;
    if (cleanNote == null) {
      return truncateHistoryDescription(queueLabel);
    }
    String truncatedLabel = truncateHistoryDescription(queueLabel);
    for (String line : cleanNote.split("\\R")) {
      String trimmedLine = line.trim();
      if (trimmedLine.equals(queueLabel) || (truncatedLabel != null && trimmedLine.equals(truncatedLabel))) {
        return truncateHistoryDescription(cleanNote);
      }
    }
    return truncateHistoryDescription(queueLabel + "\n" + cleanNote);
  }

  @Nullable
  private static String truncateHistoryDescription(@Nullable String value) {
    if (value == null || value.isEmpty()) {
      return null;
    }
    if (value.length() <= MAX_HISTORY_DESCRIPTION_LENGTH) {
      return value;
    }
    int cutIndex = MAX_HISTORY_DESCRIPTION_LENGTH - 1;
    if (cutIndex > 0 && Character.isHighSurrogate(value.charAt(cutIndex - 1))) {
      cutIndex--;
    }
    return value.substring(0, cutIndex).trim() + "…";
  }

  public static void syncConsumedItemDescriptionSnapshot(
      UUID userId,
      UUID itemId,
      @Nullable FocusRecord updatedRecord,
      @Nullable FocusRecordRepository focusRecordPort,
      @Nullable TransactionHistoryRepository transactionHistoryPort) {
    syncConsumedItemDescriptionSnapshot(
        userId, itemId, null, updatedRecord, focusRecordPort, transactionHistoryPort);
  }

  public static void syncConsumedItemDescriptionSnapshot(
      UUID userId,
      UUID itemId,
      @Nullable InventoryItem item,
      @Nullable FocusRecord updatedRecord,
      @Nullable FocusRecordRepository focusRecordPort,
      @Nullable TransactionHistoryRepository transactionHistoryPort) {
    if (transactionHistoryPort == null || itemId == null || userId == null) {
      return;
    }
    List<FocusRecord> records = collectInventoryRecordsIncluding(itemId, updatedRecord, focusRecordPort);
    String consolidatedNotes = consolidateInventoryNotes(records);
    String enrichedNotes = enrichWithQueueSelection(item, consolidatedNotes);
    transactionHistoryPort.updateItemConsumedDescriptionSnapshot(itemId, userId, enrichedNotes);
  }

  public static Optional<RewardQueueItem> loadOwnedQueueItem(
      @Nullable InventoryItem item,
      @Nullable UUID userId,
      @Nullable RewardQueueItemRepository queuePort) {
    if (item == null || item.getSelectedQueueItemId().isEmpty() || queuePort == null || userId == null) {
      return Optional.empty();
    }
    return queuePort.findById(item.getSelectedQueueItemId().get())
        .filter(q -> Objects.equals(q.getUserId(), userId));
  }

  public static boolean isTrackableOwnedQueueItem(
      @Nullable RewardQueueItem queueItem,
      @Nullable UUID userId) {
    return queueItem != null
        && userId != null
        && Objects.equals(queueItem.getUserId(), userId)
        && queueItem.isTrackTime();
  }

  public static FocusRecord attachPendingQueueMetadataIfAutoConsumed(
      FocusRecord record,
      boolean autoConsumed,
      @Nullable InventoryItem item,
      @Nullable RewardQueueItem preloadedQueueItem,
      boolean hasQueuePort) {
    if (!autoConsumed || item == null || item.getSelectedQueueItemId().isEmpty()) {
      return record;
    }
    UUID queueItemId = item.getSelectedQueueItemId().get();
    String queueTitle;
    if (hasQueuePort) {
      if (preloadedQueueItem == null || preloadedQueueItem.isCompleted()) {
        return record;
      }
      queueTitle = preloadedQueueItem.getTitle();
    } else {
      queueTitle = item.getSelectedQueueTitle()
          .map(String::trim)
          .filter(s -> !s.isEmpty())
          .orElse(null);
    }
    if (queueTitle == null) {
      return record;
    }
    return record.withInventoryQueuePendingItem(queueItemId, queueTitle);
  }

  public static FocusRecord attachTrackableQueueSnapshot(
      FocusRecord record,
      @Nullable RewardQueueItem queueItem,
      @Nullable UUID userId) {
    if (record == null || !isTrackableOwnedQueueItem(queueItem, userId)) {
      return record;
    }
    return record.withTrackedQueueItem(queueItem.getId(), queueItem.getTitle());
  }

  static ZoneId resolveUserZone(@Nullable User user) {
    return user != null
        ? user.resolveZoneId(ZoneId.of(User.DEFAULT_TIMEZONE))
        : ZoneId.of(User.DEFAULT_TIMEZONE);
  }

  static LocalDateTime toServerTime(LocalDateTime userTime, ZoneId userZone) {
    return UtcDateTimeMapper.toServerLocalDateTime(userTime, userZone);
  }

  static void validateNotInFuture(
      @Nullable LocalDateTime userEndTime,
      @Nullable ZoneId userZone,
      @Nullable Clock clock) {
    if (userEndTime == null || userZone == null) {
      return;
    }
    Clock effectiveClock = clock != null ? clock : Clock.systemUTC();
    Instant endInstant = userEndTime.atZone(userZone).toInstant();
    Instant maxAllowed = effectiveClock.instant().plus(MAX_FUTURE_END_TIME_TOLERANCE);
    if (endInstant.isAfter(maxAllowed)) {
      throw new DomainValidationException(
          "Não é possível registrar uma sessão de foco com horário no futuro.");
    }
  }

  /**
   * Aplica janela de retroatividade (7 dias) e teto de duração (4h) exclusivamente para registros
   * manuais produtivos. Sessões ao vivo ({@code anchorToServerTime = true}) seguem o limite natural.
   */
  static void validateManualRetroactiveLimits(
      @Nullable LocalDateTime userStartTime,
      @Nullable LocalDateTime userEndTime,
      @Nullable ZoneId userZone,
      @Nullable Clock clock) {
    if (userStartTime == null || userEndTime == null || userZone == null) {
      return;
    }
    Clock effectiveClock = clock != null ? clock : Clock.systemUTC();
    Instant startInstant = userStartTime.atZone(userZone).toInstant();
    Instant endInstant = userEndTime.atZone(userZone).toInstant();
    long durationSeconds = Math.max(0L, Duration.between(startInstant, endInstant).toSeconds());
    if (durationSeconds > MAX_MANUAL_SESSION_DURATION.toSeconds()) {
      throw new DomainValidationException(
          "Registros manuais de foco não podem exceder 4 horas por sessão. Divida o tempo em sessões menores.");
    }
    Instant earliestAllowed = effectiveClock.instant().minus(Duration.ofDays(MAX_MANUAL_RETROACTIVE_DAYS));
    if (startInstant.isBefore(earliestAllowed)) {
      throw new DomainValidationException(
          "Registros manuais de foco só podem ser lançados com até 7 dias de retroatividade.");
    }
  }

  static void validateNoProductiveOverlap(
      UUID userId,
      LocalDateTime serverStartTime,
      LocalDateTime serverEndTime,
      @Nullable UUID excludedRecordId,
      @Nullable FocusRecordRepository focusRecordPort) {
    if (focusRecordPort == null || userId == null || serverStartTime == null || serverEndTime == null) {
      return;
    }
    if (focusRecordPort.existsOverlappingProductiveRecord(userId, serverStartTime, serverEndTime, excludedRecordId)) {
      throw new DomainValidationException(
          "Já existe uma sessão produtiva de foco registrada neste intervalo de horário.");
    }
  }

  /**
   * Resolve a janela temporal canônica da sessão:
   * - Sessões de timer ao vivo ({@code anchorToServerTime = true}) ancoram o término no relógio do servidor
   *   preservando a duração decorrida, evitando distorções quando o relógio local do PC está desregulado.
   * - Registros manuais/retroativos mantêm o horário escolhido no fuso do usuário, rejeitando horários no futuro.
   */
  static ResolvedFocusTimeWindow resolveTimeWindow(
      LocalDateTime rawStartTime,
      LocalDateTime rawEndTime,
      ZoneId userZone,
      @Nullable Clock clock,
      boolean anchorToServerTime) {
    Clock effectiveClock = clock != null ? clock : Clock.systemUTC();
    long rawDurationSeconds = Math.max(
        0L,
        Duration.between(rawStartTime.atZone(userZone), rawEndTime.atZone(userZone)).toSeconds());
    if (rawDurationSeconds == 0L && rawEndTime.isAfter(rawStartTime)) {
      rawDurationSeconds = Math.max(0L, Duration.between(rawStartTime, rawEndTime).toSeconds());
    }

    if (anchorToServerTime) {
      Instant serverEndInstant = effectiveClock.instant().truncatedTo(ChronoUnit.SECONDS);
      Instant serverStartInstant = serverEndInstant.minusSeconds(rawDurationSeconds);
      ZoneId storageZone = effectiveClock.getZone();
      return new ResolvedFocusTimeWindow(
          LocalDateTime.ofInstant(serverStartInstant, userZone),
          LocalDateTime.ofInstant(serverEndInstant, userZone),
          LocalDateTime.ofInstant(serverStartInstant, storageZone),
          LocalDateTime.ofInstant(serverEndInstant, storageZone),
          rawDurationSeconds);
    }

    validateNotInFuture(rawEndTime, userZone, effectiveClock);
    return new ResolvedFocusTimeWindow(
        rawStartTime,
        rawEndTime,
        toServerTime(rawStartTime, userZone),
        toServerTime(rawEndTime, userZone),
        rawDurationSeconds);
  }
}
