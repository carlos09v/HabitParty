package com.habitparty.application.usecases.transaction;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.TransactionHistoryFilter;
import com.habitparty.application.ports.TransactionHistoryRepository.TransactionHistorySummary;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.enums.RewardHistoryCategory;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;

@Service
@Transactional(readOnly = true)
public class ListUserTransactionsUseCase {
  private final TransactionHistoryRepository port;
  private final UserTimeResolver userTimeResolver;
  private final Clock clock;
  private RewardRepository rewardPort;
  private InventoryItemRepository inventoryItemPort;
  private FocusRecordRepository focusRecordPort;

  public record DateRangeBounds(LocalDateTime startInclusive, LocalDateTime endExclusive) {}

  public record HistoryPageResult(
      Page<TransactionHistory> page,
      TransactionHistorySummary summary,
      ZoneId userZone,
      Map<UUID, Boolean> reversibleByTxId) {
    public HistoryPageResult(
        Page<TransactionHistory> page,
        TransactionHistorySummary summary,
        ZoneId userZone) {
      this(page, summary, userZone, Map.of());
    }
  }

  @Autowired(required = false)
  public void setRewardPort(RewardRepository rewardPort) {
    this.rewardPort = rewardPort;
  }

  @Autowired(required = false)
  public void setInventoryItemPort(InventoryItemRepository inventoryItemPort) {
    this.inventoryItemPort = inventoryItemPort;
  }

  @Autowired(required = false)
  public void setFocusRecordPort(FocusRecordRepository focusRecordPort) {
    this.focusRecordPort = focusRecordPort;
  }

  @Autowired
  public ListUserTransactionsUseCase(
      TransactionHistoryRepository port,
      UserTimeResolver userTimeResolver,
      Clock clock) {
    this.port = port;
    this.userTimeResolver = userTimeResolver;
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
  }

  public ListUserTransactionsUseCase(TransactionHistoryRepository port, Clock clock) {
    this(port, null, clock);
  }

  public ListUserTransactionsUseCase(TransactionHistoryRepository port) {
    this(port, null, Clock.systemDefaultZone());
  }

  public Page<TransactionHistory> execute(UUID userId, String tab, String period, String search, int page, int requestedSize) {
    return executeWithSummary(userId, tab, period, null, null, search, null, null, page, requestedSize).page();
  }

  public Page<TransactionHistory> execute(UUID userId, String tab, int page, int requestedSize) {
    return execute(userId, tab, null, null, page, requestedSize);
  }

  public HistoryPageResult executeWithSummary(
      UUID userId,
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      int page,
      int requestedSize) {
    return executeWithSummary(userId, tab, period, fromDate, toDate, search, direction, sort, null, null, page, requestedSize);
  }

  public HistoryPageResult executeWithSummary(
      UUID userId,
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      String rewardType,
      String rewardCategory,
      int page,
      int requestedSize) {
    return executeWithSummary(
        userId,
        tab,
        period,
        fromDate,
        toDate,
        search,
        direction,
        sort,
        rewardType,
        rewardCategory,
        false,
        page,
        requestedSize);
  }

  public HistoryPageResult executeWithSummary(
      UUID userId,
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      String rewardType,
      String rewardCategory,
      boolean includeOperational,
      int page,
      int requestedSize) {
    return executeWithSummary(
        userId, tab, period, fromDate, toDate, search, direction, sort, rewardType, rewardCategory,
        includeOperational, null, null, null, "VISIBLE", page, requestedSize);
  }

  public HistoryPageResult executeWithSummary(
      UUID userId,
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      String rewardType,
      String rewardCategory,
      boolean includeOperational,
      String tag,
      String eventType,
      String status,
      String visibility,
      int page,
      int requestedSize) {
    int safePage = Math.max(page, 0);
    int safeSize = Math.min(Math.max(requestedSize, 1), 100);
    ZoneId userZone = userTimeResolver != null ? userTimeResolver.resolveZone(userId) : clock.getZone();
    TransactionHistoryFilter filter = buildFilter(
        tab, period, fromDate, toDate, search, direction, sort, rewardType, rewardCategory,
        includeOperational, tag, eventType, status, visibility, clock, userZone);

    if (port.supportsDirectPageContent()) {
      TransactionHistorySummary summary = port.summarizeFiltered(userId, filter);
      PageRequest pageable = PageRequest.of(safePage, safeSize);
      List<TransactionHistory> content = (summary.totalCount() > 0L && (long) safePage * safeSize < summary.totalCount())
          ? port.findFilteredPageContent(userId, filter, safePage, safeSize)
          : List.of();
      Map<UUID, Boolean> reversibleByTxId = filter.hiddenOnly()
          ? Map.of()
          : TransactionReversibilityEvaluator.evaluateReversibility(
              userId, content, port, rewardPort, inventoryItemPort, focusRecordPort);
      return new HistoryPageResult(
          new PageImpl<>(content, pageable, summary.totalCount()),
          summary,
          userZone,
          reversibleByTxId);
    }

    Page<TransactionHistory> resultPage = port.findFiltered(userId, filter, safePage, safeSize);
    TransactionHistorySummary summary = port.summarizeFiltered(userId, filter);
    Map<UUID, Boolean> reversibleByTxId = filter.hiddenOnly()
        ? Map.of()
        : TransactionReversibilityEvaluator.evaluateReversibility(
            userId, resultPage.getContent(), port, rewardPort, inventoryItemPort, focusRecordPort);
    return new HistoryPageResult(resultPage, summary, userZone, reversibleByTxId);
  }

  public static TransactionHistoryFilter buildFilter(
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      Clock clock,
      ZoneId userZone) {
    return buildFilter(tab, period, fromDate, toDate, search, direction, sort, null, null, false, clock, userZone);
  }

  public static TransactionHistoryFilter buildFilter(
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      String rewardType,
      String rewardCategory,
      Clock clock,
      ZoneId userZone) {
    return buildFilter(
        tab, period, fromDate, toDate, search, direction, sort, rewardType, rewardCategory, false, clock, userZone);
  }

  public static TransactionHistoryFilter buildFilter(
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      String rewardType,
      String rewardCategory,
      boolean includeOperational,
      Clock clock,
      ZoneId userZone) {
    return buildFilter(
        tab, period, fromDate, toDate, search, direction, sort, rewardType, rewardCategory,
        includeOperational, null, null, null, "VISIBLE", clock, userZone);
  }

  public static TransactionHistoryFilter buildFilter(
      String tab,
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      String search,
      String direction,
      String sort,
      String rewardType,
      String rewardCategory,
      boolean includeOperational,
      String tag,
      String eventType,
      String status,
      String visibility,
      Clock clock,
      ZoneId userZone) {
    String trimmedTab = tab != null ? tab.trim() : "";
    List<TransactionType> explicitTabTypes = (trimmedTab.isEmpty() || trimmedTab.equalsIgnoreCase("ALL"))
        ? null
        : getTypesForTab(trimmedTab);
    boolean isAllTab = explicitTabTypes == null;
    boolean hiddenOnly = visibility != null && "HIDDEN".equalsIgnoreCase(visibility.trim());
    List<TransactionType> typesToFilter = explicitTabTypes;
    List<TransactionType> excludedTypes = (isAllTab && !includeOperational && !hiddenOnly)
        ? BACKPACK_OPERATIONAL_TYPES
        : null;

    List<TransactionType> explicitEventTypes = resolveEventTypeFilter(eventType);
    if (explicitEventTypes != null) {
      typesToFilter = explicitEventTypes;
      excludedTypes = null;
    }

    DateRangeBounds bounds = resolveDateBounds(period, fromDate, toDate, clock, userZone);
    String safeSearch = (search != null && !search.trim().isEmpty()) ? search.trim() : null;
    String safeTag = (tag != null && !tag.trim().isEmpty()) ? tag.trim() : null;
    String safeDirection = normalizeDirection(direction);
    String safeSort = normalizeSort(sort);
    String safeStatus = normalizeStatus(status);
    boolean allowsRewardFilters = (isAllTab && explicitEventTypes == null)
        || (typesToFilter != null
            && !typesToFilter.isEmpty()
            && typesToFilter.stream().allMatch(t ->
                t == TransactionType.REWARD_BOUGHT
                    || t == TransactionType.DEBT_PAID
                    || t == TransactionType.MYSTERY_BOX_OPENED
                    || t == TransactionType.ITEM_CONSUMED
                    || t == TransactionType.ITEM_DISCARDED));
    RewardType safeRewardType = allowsRewardFilters ? normalizeRewardType(rewardType) : null;
    String safeRewardCategory = allowsRewardFilters ? RewardHistoryCategory.normalizeFilter(rewardCategory) : null;
    // Ao filtrar por metadados de recompensa na aba ALL sem eventType explícito, restringe a REWARD_BOUGHT/DEBT_PAID
    // para que o planejador do PostgreSQL aproveite os índices parciais da V26.
    if (isAllTab && explicitEventTypes == null && (safeRewardType != null || safeRewardCategory != null)) {
      typesToFilter = SHOPPING_TRANSACTION_TYPES;
      excludedTypes = null;
    }
    return new TransactionHistoryFilter(
        typesToFilter,
        bounds.startInclusive(),
        bounds.endExclusive(),
        safeSearch,
        safeDirection,
        safeSort,
        safeRewardType,
        safeRewardCategory,
        excludedTypes,
        safeTag,
        safeStatus,
        hiddenOnly);
  }

  public static List<TransactionType> resolveTypesForTab(String tab) {
    return resolveTypesForTab(tab, true);
  }

  public static List<TransactionType> resolveTypesForTab(String tab, boolean includeOperational) {
    if (isAllOrDefaultTab(tab)) {
      return includeOperational ? null : FINANCIAL_ALL_TRANSACTION_TYPES;
    }
    return getTypesForTab(tab.trim());
  }

  private static boolean isAllOrDefaultTab(String tab) {
    if (tab == null || tab.trim().isEmpty() || tab.equalsIgnoreCase("ALL")) {
      return true;
    }
    return getTypesForTab(tab.trim()) == null;
  }

  public static LocalDateTime resolveStartDateForPeriod(String period) {
    return resolveStartDateForPeriod(period, Clock.systemDefaultZone());
  }

  public static LocalDateTime resolveStartDateForPeriod(String period, Clock clock) {
    Clock effectiveClock = clock != null ? clock : Clock.systemDefaultZone();
    return resolveStartDateForPeriod(period, effectiveClock, effectiveClock.getZone());
  }

  public static LocalDateTime resolveStartDateForPeriod(String period, Clock clock, ZoneId userZone) {
    return resolveDateBounds(period, null, null, clock, userZone).startInclusive();
  }

  public static DateRangeBounds resolveDateBounds(
      String period,
      LocalDate fromDate,
      LocalDate toDate,
      Clock clock,
      ZoneId userZone) {
    Clock effectiveClock = clock != null ? clock : Clock.systemDefaultZone();
    ZoneId storageZone = effectiveClock.getZone();
    ZoneId effectiveZone = userZone != null ? userZone : storageZone;

    if (fromDate != null || toDate != null) {
      LocalDate normalizedFrom = fromDate;
      LocalDate normalizedTo = toDate;
      if (normalizedFrom != null && normalizedTo != null && normalizedFrom.isAfter(normalizedTo)) {
        LocalDate tmp = normalizedFrom;
        normalizedFrom = normalizedTo;
        normalizedTo = tmp;
      }
      LocalDateTime start = normalizedFrom != null
          ? toStorageStartOfDay(normalizedFrom, effectiveZone, storageZone)
          : null;
      LocalDateTime endExclusive = normalizedTo != null
          ? toStorageStartOfDay(normalizedTo.plusDays(1), effectiveZone, storageZone)
          : null;
      return new DateRangeBounds(start, endExclusive);
    }

    if (period == null || period.trim().isEmpty() || period.equalsIgnoreCase("ALL")) {
      return new DateRangeBounds(null, null);
    }

    LocalDate today = LocalDate.now(effectiveClock.withZone(effectiveZone));
    return switch (period.trim().toUpperCase(Locale.ROOT)) {
      case "TODAY" -> new DateRangeBounds(toStorageStartOfDay(today, effectiveZone, storageZone), null);
      case "7DAYS" -> new DateRangeBounds(toStorageStartOfDay(today.minusDays(6), effectiveZone, storageZone), null);
      case "30DAYS" -> new DateRangeBounds(toStorageStartOfDay(today.minusDays(29), effectiveZone, storageZone), null);
      case "THIS_MONTH" -> new DateRangeBounds(toStorageStartOfDay(today.withDayOfMonth(1), effectiveZone, storageZone), null);
      case "LAST_MONTH" -> {
        LocalDate firstOfThisMonth = today.withDayOfMonth(1);
        LocalDate firstOfLastMonth = firstOfThisMonth.minusMonths(1);
        yield new DateRangeBounds(
            toStorageStartOfDay(firstOfLastMonth, effectiveZone, storageZone),
            toStorageStartOfDay(firstOfThisMonth, effectiveZone, storageZone));
      }
      default -> new DateRangeBounds(null, null);
    };
  }

  private static LocalDateTime toStorageStartOfDay(LocalDate businessDate, ZoneId userZone, ZoneId storageZone) {
    return businessDate.atStartOfDay(userZone)
        .withZoneSameInstant(storageZone)
        .toLocalDateTime();
  }

  private static String normalizeDirection(String direction) {
    if (direction == null || direction.isBlank()) {
      return null;
    }
    String upper = direction.trim().toUpperCase(Locale.ROOT);
    return ("IN".equals(upper) || "OUT".equals(upper)) ? upper : null;
  }

  private static String normalizeStatus(String status) {
    if (status == null || status.isBlank()) {
      return null;
    }
    String upper = status.trim().toUpperCase(Locale.ROOT);
    return ("ACTIVE".equals(upper) || "REVERSED".equals(upper)) ? upper : null;
  }

  private static List<TransactionType> resolveEventTypeFilter(String eventType) {
    if (eventType == null || eventType.isBlank()) {
      return null;
    }
    String upper = eventType.trim().toUpperCase(Locale.ROOT);
    if ("ALL".equals(upper)) {
      return null;
    }
    if ("PENALTIES".equals(upper)) {
      return List.of(TransactionType.TASK_FAILED, TransactionType.BAD_HABIT_PENALTY);
    }
    try {
      return List.of(TransactionType.valueOf(upper));
    } catch (IllegalArgumentException ignored) {
      return null;
    }
  }

  private static String normalizeSort(String sort) {
    if (sort == null || sort.isBlank()) {
      return "NEWEST";
    }
    String upper = sort.trim().toUpperCase(Locale.ROOT);
    return switch (upper) {
      case "NEWEST", "OLDEST", "HIGHEST_GOLD", "LOWEST_GOLD" -> upper;
      default -> "NEWEST";
    };
  }

  private static RewardType normalizeRewardType(String rewardType) {
    if (rewardType == null || rewardType.isBlank()) {
      return null;
    }
    String upper = rewardType.trim().toUpperCase(Locale.ROOT);
    if ("ALL".equals(upper)) {
      return null;
    }
    return switch (upper) {
      case "TIME_BASED" -> RewardType.TIME_BASED;
      case "SINGLE_USE" -> RewardType.SINGLE_USE;
      case "MISTERY_BOX" -> RewardType.MISTERY_BOX;
      default -> null;
    };
  }

  private static final List<TransactionType> SHOPPING_TRANSACTION_TYPES = List.of(
      TransactionType.REWARD_BOUGHT,
      TransactionType.DEBT_PAID);

  public static final List<TransactionType> BACKPACK_OPERATIONAL_TYPES = List.of(
      TransactionType.ITEM_CONSUMED,
      TransactionType.ITEM_DISCARDED,
      TransactionType.MYSTERY_BOX_OPENED);

  /**
   * Tipos com impacto financeiro/gamificação exibidos por padrão na aba ALL (extrato limpo),
   * excluindo eventos puramente operacionais da Mochila (0 XP / 0 Moedas).
   */
  private static final List<TransactionType> FINANCIAL_ALL_TRANSACTION_TYPES = java.util.Arrays
      .stream(TransactionType.values())
      .filter(type -> !BACKPACK_OPERATIONAL_TYPES.contains(type))
      .toList();

  private static List<TransactionType> getTypesForTab(String tab) {
    return switch (tab.toUpperCase(Locale.ROOT)) {
      case "SHOPPING" -> SHOPPING_TRANSACTION_TYPES;
      case "BACKPACK" -> BACKPACK_OPERATIONAL_TYPES;
      case "TASKS" -> List.of(
          TransactionType.HABIT_COMPLETED,
          TransactionType.DAILY_COMPLETED,
          TransactionType.TODO_COMPLETED,
          TransactionType.TASK_COMPLETED,
          TransactionType.TASK_FAILED,
          TransactionType.BAD_HABIT_PENALTY
      );
      case "FOCUS" -> List.of(TransactionType.FOCUS_COMPLETED);
      default -> null;
    };
  }
}
