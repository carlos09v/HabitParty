package com.habitparty.adapters.out.persistence;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.adapters.out.persistence.entities.TransactionHistoryJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.TransactionHistoryMapper;
import com.habitparty.adapters.out.persistence.repository.TransactionHistoryJpaRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.enums.RewardHistoryCategory;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

@Component
public class TransactionHistoryAdapter implements TransactionHistoryRepository {
  public static final List<TransactionType> COMPLETED_TASK_TYPES = List.of(
      TransactionType.HABIT_COMPLETED,
      TransactionType.DAILY_COMPLETED,
      TransactionType.TODO_COMPLETED,
      TransactionType.TASK_COMPLETED);

  public static final List<TransactionType> POSITIVE_REWARD_TYPES = List.of(
      TransactionType.HABIT_COMPLETED,
      TransactionType.DAILY_COMPLETED,
      TransactionType.TODO_COMPLETED,
      TransactionType.TASK_COMPLETED,
      TransactionType.FOCUS_COMPLETED);

  public static final List<String> CONSTRUCTIVE_REWARD_CATEGORIES =
      RewardHistoryCategory.CONSTRUCTIVE_GROUP;

  private final TransactionHistoryJpaRepository repository;
  private final TransactionHistoryMapper mapper;
  private final Clock clock;

  @PersistenceContext
  private EntityManager entityManager;

  @Autowired
  public TransactionHistoryAdapter(
      TransactionHistoryJpaRepository repository,
      TransactionHistoryMapper mapper,
      Clock clock) {
    this.repository = repository;
    this.mapper = mapper;
    this.clock = clock != null ? clock : Clock.systemDefaultZone();
  }

  public TransactionHistoryAdapter(
      TransactionHistoryJpaRepository repository,
      TransactionHistoryMapper mapper) {
    this(repository, mapper, Clock.systemDefaultZone());
  }

  private ZoneId resolveZone(ZoneId userZone) {
    return userZone != null ? userZone : clock.getZone();
  }

  private LocalDateTime toStorageDateTime(LocalDate businessDate, LocalTime businessTime, ZoneId userZone) {
    return businessDate.atTime(businessTime)
        .atZone(resolveZone(userZone))
        .withZoneSameInstant(clock.getZone())
        .toLocalDateTime();
  }

  @Override
  public int countCompletedTasksToday(UUID userId) {
    return countCompletedTasksToday(userId, clock.getZone());
  }

  @Override
  public int countCompletedTasksToday(UUID userId, ZoneId userZone) {
    ZoneId effectiveZone = resolveZone(userZone);
    LocalDate today = LocalDate.now(clock.withZone(effectiveZone));
    LocalDateTime startOfDay = toStorageDateTime(today, LocalTime.MIN, effectiveZone);
    LocalDateTime nextDayStart = toStorageDateTime(today.plusDays(1), LocalTime.MIN, effectiveZone);

    long count = repository.countByUserIdAndTransactionTypeInAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
        userId,
        COMPLETED_TASK_TYPES,
        startOfDay,
        nextDayStart);

    return (int) count;
  }

  @Override
  public boolean hasCompletedTasksYesterday(UUID userId) {
    return hasCompletedTasksYesterday(userId, clock.getZone());
  }

  @Override
  public boolean hasCompletedTasksYesterday(UUID userId, ZoneId userZone) {
    ZoneId effectiveZone = resolveZone(userZone);
    LocalDate yesterday = LocalDate.now(clock.withZone(effectiveZone)).minusDays(1);
    LocalDateTime startOfYesterday = toStorageDateTime(yesterday, LocalTime.MIN, effectiveZone);
    LocalDateTime startOfToday = toStorageDateTime(yesterday.plusDays(1), LocalTime.MIN, effectiveZone);

    return repository.countByUserIdAndTransactionTypeInAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
        userId,
        COMPLETED_TASK_TYPES,
        startOfYesterday,
        startOfToday) > 0;
  }

  @Override
  public boolean hasCompletedTasksSinceYesterday(UUID userId) {
    return hasCompletedTasksSinceYesterday(userId, clock.getZone());
  }

  @Override
  public boolean hasCompletedTasksSinceYesterday(UUID userId, ZoneId userZone) {
    ZoneId effectiveZone = resolveZone(userZone);
    LocalDate yesterday = LocalDate.now(clock.withZone(effectiveZone)).minusDays(1);
    LocalDateTime sinceYesterday = toStorageDateTime(yesterday, LocalTime.MIN, effectiveZone);
    return repository.existsByUserIdAndTransactionTypeInAndCreatedAtGreaterThanEqual(
        userId,
        COMPLETED_TASK_TYPES,
        sinceYesterday);
  }

  @Override
  public Map<UUID, LocalDateTime> findLastCompletedTaskAtByUserIds(Collection<UUID> userIds, LocalDateTime since) {
    if (userIds == null || userIds.isEmpty()) {
      return Map.of();
    }
    Map<UUID, LocalDateTime> result = new HashMap<>();
    for (Object[] row : repository.findLastCompletedTaskAtByUserIds(userIds, COMPLETED_TASK_TYPES, since)) {
      if (row != null && row.length >= 2 && row[0] instanceof UUID uid && row[1] instanceof LocalDateTime dt) {
        result.put(uid, dt);
      }
    }
    return result;
  }

  @Override
  public void save(TransactionHistory transaction) {
    repository.save(mapper.toEntity(transaction));
  }

  @Override
  public void saveAll(Collection<TransactionHistory> transactions) {
    if (transactions == null || transactions.isEmpty()) {
      return;
    }
    List<TransactionHistoryJpaEntity> entities = transactions.stream()
        .filter(Objects::nonNull)
        .map(mapper::toEntity)
        .toList();
    if (!entities.isEmpty()) {
      repository.saveAll(entities);
    }
  }

  @Override
  public Optional<TransactionHistory> findById(UUID id) {
    return repository.findById(id).map(mapper::toDomain);
  }

  @Override
  public void deleteById(UUID id) {
    repository.deleteById(id);
  }

  @Override
  public void deleteAllByUserId(UUID userId) {
    repository.deleteAllByUserId(userId);
  }

  @Override
  public int deleteAllByIdsAndUserId(List<UUID> ids, UUID userId) {
    if (ids == null || ids.isEmpty()) {
      return 0;
    }
    return repository.deleteAllByIdInAndUserId(ids, userId);
  }

  @Override
  public void deleteAllByReferenceIdAndUserId(UUID referenceId, UUID userId) {
    if (referenceId == null) {
      return;
    }
    repository.deleteAllByReferenceIdInAndUserId(List.of(referenceId), userId);
  }

  @Override
  public int deleteAllByReferenceIdAndUserIdAndType(
      UUID referenceId, UUID userId, TransactionType transactionType) {
    if (referenceId == null || userId == null || transactionType == null) {
      return 0;
    }
    return repository.deleteAllByReferenceIdAndUserIdAndTransactionType(referenceId, userId, transactionType);
  }

  @Override
  public void deleteAllByReferenceIdsAndUserId(List<UUID> referenceIds, UUID userId) {
    if (referenceIds == null || referenceIds.isEmpty()) {
      return;
    }
    repository.deleteAllByReferenceIdInAndUserId(referenceIds, userId);
  }

  @Override
  public boolean existsByReferenceIdAndUserId(UUID referenceId, UUID userId) {
    if (referenceId == null || userId == null) {
      return false;
    }
    return repository.existsByReferenceIdAndUserIdAndHiddenFromHistoryFalse(referenceId, userId);
  }

  @Override
  public int hideByIdAndUserId(UUID id, UUID userId) {
    if (id == null || userId == null) {
      return 0;
    }
    return repository.hideByIdAndUserId(id, userId, LocalDateTime.now(clock));
  }

  @Override
  public int hideAllByIdsAndUserId(List<UUID> ids, UUID userId) {
    if (ids == null || ids.isEmpty() || userId == null) {
      return 0;
    }
    return repository.hideAllByIdInAndUserId(ids, userId, LocalDateTime.now(clock));
  }

  @Override
  public int restoreAllByIdsAndUserId(List<UUID> ids, UUID userId) {
    if (ids == null || ids.isEmpty() || userId == null) {
      return 0;
    }
    return repository.restoreAllByIdInAndUserId(ids, userId);
  }

  @Override
  public Page<TransactionHistory> findFiltered(
      UUID userId, List<TransactionType> types, LocalDateTime startDate, String search, int page, int size) {
    return findFiltered(userId, new TransactionHistoryFilter(types, startDate, search), page, size);
  }

  @Override
  public Page<TransactionHistory> findFiltered(
      UUID userId, TransactionHistoryFilter filter, int page, int size) {
    TransactionHistoryFilter safeFilter = filter != null
        ? filter
        : new TransactionHistoryFilter(null, null, null);
    Specification<TransactionHistoryJpaEntity> spec = (root, query, cb) -> cb.and(
        TransactionHistoryCriteriaHelper.buildFilteredPredicates(
            userId, safeFilter, null, null, root, cb).toArray(new Predicate[0]));

    PageRequest pageRequest = PageRequest.of(
        page, size, TransactionHistoryCriteriaHelper.resolveSort(safeFilter.sort()));
    return repository.findAll(spec, pageRequest).map(mapper::toDomain);
  }

  @Override
  public boolean supportsDirectPageContent() {
    return entityManager != null;
  }

  @Override
  public List<TransactionHistory> findFilteredPageContent(
      UUID userId, TransactionHistoryFilter filter, int page, int size) {
    TransactionHistoryFilter safeFilter = filter != null
        ? filter
        : new TransactionHistoryFilter(null, null, null);
    int safePage = Math.max(page, 0);
    int safeSize = Math.min(Math.max(size, 1), 1000);

    if (entityManager == null) {
      return findFiltered(userId, safeFilter, safePage, safeSize).getContent();
    }

    CriteriaBuilder cb = entityManager.getCriteriaBuilder();
    CriteriaQuery<TransactionHistoryJpaEntity> cq = cb.createQuery(TransactionHistoryJpaEntity.class);
    Root<TransactionHistoryJpaEntity> root = cq.from(TransactionHistoryJpaEntity.class);
    List<Predicate> predicates = TransactionHistoryCriteriaHelper.buildFilteredPredicates(
        userId, safeFilter, null, null, root, cb);
    cq.select(root)
        .where(predicates.toArray(new Predicate[0]))
        .orderBy(TransactionHistoryCriteriaHelper.resolveCriteriaOrders(safeFilter.sort(), root, cb));

    return entityManager.createQuery(cq)
        .setFirstResult(safePage * safeSize)
        .setMaxResults(safeSize)
        .getResultList()
        .stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public List<TransactionHistory> findFilteredSliceAfterCursor(
      UUID userId,
      TransactionHistoryFilter filter,
      LocalDateTime cursorCreatedAt,
      UUID cursorId,
      int limit) {
    HistoryKeysetCursor cursor = (cursorCreatedAt != null && cursorId != null)
        ? new HistoryKeysetCursor(null, cursorCreatedAt, cursorId)
        : null;
    return findFilteredSliceAfterKeyset(userId, filter, cursor, limit);
  }

  @Override
  public List<TransactionHistory> findFilteredSliceAfterKeyset(
      UUID userId,
      TransactionHistoryFilter filter,
      HistoryKeysetCursor cursor,
      int limit) {
    int safeLimit = Math.min(Math.max(limit, 1), 1000);
    TransactionHistoryFilter safeFilter = filter != null
        ? filter
        : new TransactionHistoryFilter(null, null, null);
    HistoryKeysetCursor effectiveCursor = resolveEffectiveGoldCursor(safeFilter.sort(), cursor);

    if (entityManager != null) {
      CriteriaBuilder cb = entityManager.getCriteriaBuilder();
      CriteriaQuery<TransactionHistoryJpaEntity> cq = cb.createQuery(TransactionHistoryJpaEntity.class);
      Root<TransactionHistoryJpaEntity> root = cq.from(TransactionHistoryJpaEntity.class);
      List<Predicate> predicates = TransactionHistoryCriteriaHelper.buildFilteredPredicates(
          userId, safeFilter, effectiveCursor, root, cb);
      cq.select(root)
          .where(predicates.toArray(new Predicate[0]))
          .orderBy(TransactionHistoryCriteriaHelper.resolveCriteriaOrders(safeFilter.sort(), root, cb));
      return entityManager.createQuery(cq)
          .setMaxResults(safeLimit)
          .getResultList()
          .stream()
          .map(mapper::toDomain)
          .toList();
    }

    Specification<TransactionHistoryJpaEntity> spec = (root, query, cb) -> cb.and(
        TransactionHistoryCriteriaHelper.buildFilteredPredicates(
            userId, safeFilter, effectiveCursor, root, cb).toArray(new Predicate[0]));
    PageRequest pageRequest = PageRequest.of(
        0, safeLimit, TransactionHistoryCriteriaHelper.resolveSort(safeFilter.sort()));
    return repository.findAll(spec, pageRequest).getContent().stream()
        .map(mapper::toDomain)
        .toList();
  }

  private HistoryKeysetCursor resolveEffectiveGoldCursor(String sort, HistoryKeysetCursor cursor) {
    if (cursor == null || cursor.id() == null || cursor.goldAmount() == null
        || cursor.goldAmount().compareTo(BigDecimal.ZERO) != 0) {
      return cursor;
    }
    String normalizedSort = sort != null ? sort.trim().toUpperCase(java.util.Locale.ROOT) : "";
    if (!"HIGHEST_GOLD".equals(normalizedSort) && !"LOWEST_GOLD".equals(normalizedSort)) {
      return cursor;
    }
    boolean isDbNull = repository.findById(cursor.id())
        .map(entity -> entity.getGoldAmount() == null)
        .orElse(false);
    return isDbNull ? new HistoryKeysetCursor(null, cursor.createdAt(), cursor.id()) : cursor;
  }

  @Override
  public TransactionHistorySummary summarizeFiltered(UUID userId, TransactionHistoryFilter filter) {
    if (entityManager == null || userId == null) {
      return TransactionHistorySummary.empty();
    }
    TransactionHistoryFilter safeFilter = filter != null
        ? filter
        : new TransactionHistoryFilter(null, null, null);

    CriteriaBuilder cb = entityManager.getCriteriaBuilder();
    CriteriaQuery<Tuple> cq = cb.createTupleQuery();
    Root<TransactionHistoryJpaEntity> root = cq.from(TransactionHistoryJpaEntity.class);
    List<Predicate> predicates = TransactionHistoryCriteriaHelper.buildFilteredPredicates(
        userId, safeFilter, null, null, root, cb);

    Expression<BigDecimal> goldPath = root.get("goldAmount");
    Expression<Integer> xpPath = root.get("xpAmount");
    Expression<Integer> durationPath = root.get("durationMinutesSnapshot");
    Predicate notReversed = cb.isNull(root.get("reversedAt"));

    Expression<BigDecimal> goldEarnedExpr = cb.sum(
        cb.<BigDecimal>selectCase()
            .when(cb.and(notReversed, cb.greaterThan(goldPath, BigDecimal.ZERO)), goldPath)
            .otherwise(BigDecimal.ZERO));
    Expression<BigDecimal> goldSpentExpr = cb.sum(
        cb.<BigDecimal>selectCase()
            .when(cb.and(notReversed, cb.lessThan(goldPath, BigDecimal.ZERO)), cb.neg(goldPath))
            .otherwise(BigDecimal.ZERO));
    Expression<Long> xpEarnedExpr = cb.sumAsLong(
        cb.<Integer>selectCase()
            .when(cb.and(notReversed, cb.greaterThan(xpPath, 0)), xpPath)
            .otherwise(0));
    Expression<Long> xpLostExpr = cb.sumAsLong(
        cb.<Integer>selectCase()
            .when(cb.and(notReversed, cb.lessThan(xpPath, 0)), cb.neg(xpPath))
            .otherwise(0));
    Expression<Long> totalCountExpr = cb.count(root.get("id"));
    Expression<Long> totalDurationExpr = cb.sumAsLong(
        cb.<Integer>selectCase()
            .when(
                cb.and(
                    notReversed,
                    cb.equal(root.get("transactionType"), TransactionType.FOCUS_COMPLETED),
                    cb.greaterThan(durationPath, 0)),
                durationPath)
            .otherwise(0));

    cq.multiselect(goldEarnedExpr, goldSpentExpr, xpEarnedExpr, xpLostExpr, totalCountExpr, totalDurationExpr)
        .where(predicates.toArray(new Predicate[0]));

    Tuple result = entityManager.createQuery(cq).getSingleResult();
    if (result == null) {
      return TransactionHistorySummary.empty();
    }
    BigDecimal goldEarned = result.get(0, BigDecimal.class);
    BigDecimal goldSpent = result.get(1, BigDecimal.class);
    Long xpEarned = result.get(2, Long.class);
    Long xpLost = result.get(3, Long.class);
    Long totalCount = result.get(4, Long.class);
    Long totalDuration = result.get(5, Long.class);

    return new TransactionHistorySummary(
        goldEarned != null ? goldEarned : BigDecimal.ZERO,
        goldSpent != null ? goldSpent : BigDecimal.ZERO,
        xpEarned != null ? xpEarned : 0L,
        xpLost != null ? xpLost : 0L,
        totalCount != null ? totalCount : 0L,
        totalDuration != null ? totalDuration : 0L);
  }

  @Override
  public Optional<Boolean> existsAnyByReferenceIdsAndUserId(Collection<UUID> referenceIds, UUID userId) {
    if (referenceIds == null || referenceIds.isEmpty() || userId == null) {
      return Optional.of(false);
    }
    return Optional.of(repository.existsByReferenceIdInAndUserIdAndHiddenFromHistoryFalse(referenceIds, userId));
  }

  @Override
  public Optional<List<RetrospectiveTxBucket>> aggregateForRetrospective(
      UUID userId, LocalDateTime startInclusive, LocalDateTime endExclusive) {
    if (userId == null || startInclusive == null || endExclusive == null) {
      return Optional.of(List.of());
    }
    List<Object[]> rows = repository.aggregateForRetrospective(
        userId, COMPLETED_TASK_TYPES, POSITIVE_REWARD_TYPES, startInclusive, endExclusive);
    List<RetrospectiveTxBucket> buckets = new ArrayList<>(rows.size());
    for (Object[] row : rows) {
      BigDecimal coins = row[8] instanceof BigDecimal bd
          ? bd
          : (row[8] instanceof Number n ? BigDecimal.valueOf(n.doubleValue()) : BigDecimal.ZERO);
      buckets.add(new RetrospectiveTxBucket(
          ((Number) row[0]).intValue(),
          ((Number) row[1]).intValue(),
          ((Number) row[2]).intValue(),
          ((Number) row[3]).intValue(),
          ((Number) row[4]).intValue(),
          ((Number) row[5]).intValue(),
          ((Number) row[6]).intValue(),
          ((Number) row[7]).intValue(),
          coins));
    }
    return Optional.of(buckets);
  }

  @Override
  public List<TransactionHistory> findAllByUserIdAndPeriod(
      UUID userId, LocalDateTime startInclusive, LocalDateTime endInclusive) {
    if (userId == null || startInclusive == null || endInclusive == null) {
      return List.of();
    }
    return repository.findAllByUserIdAndCreatedAtBetweenOrderByCreatedAtAsc(userId, startInclusive, endInclusive)
        .stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public Optional<LocalDateTime> findEarliestCreatedAtByUserId(UUID userId) {
    if (userId == null) {
      return Optional.empty();
    }
    return Optional.ofNullable(repository.findEarliestCreatedAtByUserId(userId));
  }

  @Override
  public long countByUserIdAndReferenceIdAndTypeInRange(
      UUID userId,
      UUID referenceId,
      TransactionType transactionType,
      LocalDateTime startInclusive,
      LocalDateTime endExclusive) {
    if (userId == null || referenceId == null || transactionType == null
        || startInclusive == null || endExclusive == null) {
      return 0L;
    }
    return repository.countHabitScoreTransactionsInRange(
        userId,
        referenceId,
        transactionType,
        startInclusive,
        endExclusive);
  }

  @Override
  public long countByUserIdAndReferenceIdAndTypeOnDate(
      UUID userId,
      UUID referenceId,
      TransactionType transactionType,
      LocalDate targetDate,
      ZoneId userZone) {
    if (userId == null || referenceId == null || transactionType == null) {
      return 0L;
    }
    ZoneId effectiveZone = resolveZone(userZone);
    LocalDate effectiveDate = targetDate != null ? targetDate : LocalDate.now(clock.withZone(effectiveZone));
    LocalDateTime startInclusive = toStorageDateTime(effectiveDate, LocalTime.MIN, effectiveZone);
    LocalDateTime endExclusive = toStorageDateTime(effectiveDate.plusDays(1), LocalTime.MIN, effectiveZone);
    return repository.countHabitScoreTransactionsInRange(
        userId,
        referenceId,
        transactionType,
        startInclusive,
        endExclusive);
  }

  @Override
  public Map<UUID, Integer> countByUserIdAndReferenceIdsAndTypeOnDate(
      UUID userId,
      Collection<UUID> referenceIds,
      TransactionType transactionType,
      LocalDate targetDate,
      ZoneId userZone) {
    if (userId == null || referenceIds == null || referenceIds.isEmpty() || transactionType == null) {
      return Map.of();
    }
    ZoneId effectiveZone = resolveZone(userZone);
    LocalDate effectiveDate = targetDate != null ? targetDate : LocalDate.now(clock.withZone(effectiveZone));
    LocalDateTime startInclusive = toStorageDateTime(effectiveDate, LocalTime.MIN, effectiveZone);
    LocalDateTime endExclusive = toStorageDateTime(effectiveDate.plusDays(1), LocalTime.MIN, effectiveZone);
    Map<UUID, Integer> result = new HashMap<>();
    for (Object[] row : repository.countTransactionsByReferenceIdsInRange(
        userId, referenceIds, transactionType, startInclusive, endExclusive)) {
      if (row != null && row.length >= 2 && row[0] instanceof UUID refId && row[1] instanceof Number count) {
        result.put(refId, count.intValue());
      }
    }
    return result;
  }

  @Override
  public long countHardcoreBonusesOnDate(UUID userId, LocalDate targetDate, ZoneId userZone) {
    if (userId == null) {
      return 0L;
    }
    ZoneId effectiveZone = resolveZone(userZone);
    LocalDate effectiveDate = targetDate != null ? targetDate : LocalDate.now(clock.withZone(effectiveZone));
    LocalDateTime startInclusive = toStorageDateTime(effectiveDate, LocalTime.MIN, effectiveZone);
    LocalDateTime endExclusive = toStorageDateTime(effectiveDate.plusDays(1), LocalTime.MIN, effectiveZone);
    return repository.countHardcoreBonusesInRange(userId, startInclusive, endExclusive);
  }

  @Override
  public long countMismatchedFocusCompletedTimestamps() {
    return repository.countMismatchedFocusCompletedTimestamps();
  }

  @Override
  public int syncFocusCompletedTimestamps() {
    return repository.syncFocusCompletedTimestampsWithFocusRecords();
  }

  @Override
  public Optional<LocalDateTime> findLatestTaskCompletionCreatedAtByUserId(UUID userId) {
    if (userId == null) {
      return Optional.empty();
    }
    return Optional.ofNullable(
        repository.findLatestCreatedAtByUserIdAndTypes(userId, COMPLETED_TASK_TYPES));
  }

  @Override
  public List<TransactionHistory> findTop2ByUserIdAndReferenceIdAndType(
      UUID userId, UUID referenceId, TransactionType transactionType) {
    if (userId == null || referenceId == null || transactionType == null) {
      return List.of();
    }
    return repository
        .findTop2ByUserIdAndReferenceIdAndTransactionTypeOrderByCreatedAtDesc(
            userId, referenceId, transactionType)
        .stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public int updateFocusRewardSnapshot(
      UUID referenceId, UUID userId, int xpAmount, BigDecimal goldAmount) {
    if (referenceId == null || userId == null) {
      return 0;
    }
    return repository.updateFocusRewardSnapshot(
        referenceId,
        userId,
        Math.max(0, xpAmount),
        goldAmount != null ? goldAmount : BigDecimal.ZERO);
  }

  @Override
  public int updateFocusDescriptionSnapshot(
      UUID referenceId, UUID userId, String descriptionSnapshot) {
    if (referenceId == null || userId == null) {
      return 0;
    }
    String cleanDescription = (descriptionSnapshot != null && !descriptionSnapshot.trim().isEmpty())
        ? descriptionSnapshot.trim()
        : null;
    return repository.updateFocusDescriptionSnapshot(referenceId, userId, cleanDescription);
  }

  @Override
  public int updateItemConsumedDescriptionSnapshot(
      UUID referenceId, UUID userId, String descriptionSnapshot) {
    if (referenceId == null || userId == null) {
      return 0;
    }
    String cleanDescription = (descriptionSnapshot != null && !descriptionSnapshot.trim().isEmpty())
        ? descriptionSnapshot.trim()
        : null;
    return repository.updateItemConsumedDescriptionSnapshot(referenceId, userId, cleanDescription);
  }

  @Override
  @Transactional
  public int updateFocusCompletedSnapshot(
      UUID referenceId,
      UUID userId,
      String nameSnapshot,
      String iconSnapshot,
      BigDecimal goldAmount,
      int xpAmount,
      List<String> tagsSnapshot,
      String descriptionSnapshot,
      Integer durationMinutesSnapshot,
      TaskDifficulty difficultySnapshot,
      String columnNameSnapshot,
      LocalDateTime createdAt) {
    if (referenceId == null || userId == null) {
      return 0;
    }
    List<TransactionHistoryJpaEntity> entities = repository
        .findAllByUserIdAndReferenceIdAndTransactionType(
            userId, referenceId, TransactionType.FOCUS_COMPLETED);
    if (entities.isEmpty()) {
      return 0;
    }
    boolean createdAtChanged = createdAt != null
        && entities.stream().anyMatch(entity -> !createdAt.equals(entity.getCreatedAt()));
    String cleanDescription = (descriptionSnapshot != null && !descriptionSnapshot.trim().isEmpty())
        ? descriptionSnapshot.trim()
        : null;
    BigDecimal safeGold = goldAmount != null ? goldAmount : BigDecimal.ZERO;
    int safeXp = Math.max(0, xpAmount);
    List<String> safeTags = tagsSnapshot != null ? new ArrayList<>(tagsSnapshot) : new ArrayList<>();
    Integer safeDuration = (durationMinutesSnapshot != null && durationMinutesSnapshot > 0)
        ? durationMinutesSnapshot
        : null;
    for (TransactionHistoryJpaEntity entity : entities) {
      if (nameSnapshot != null && !nameSnapshot.isBlank()) {
        entity.setNameSnapshot(nameSnapshot);
      }
      entity.setIconSnapshot(iconSnapshot);
      entity.setGoldAmount(safeGold);
      entity.setXpAmount(safeXp);
      entity.setTagsSnapshot(new ArrayList<>(safeTags));
      entity.setDescriptionSnapshot(cleanDescription);
      entity.setDurationMinutesSnapshot(safeDuration);
      entity.setDifficultySnapshot(difficultySnapshot);
      entity.setColumnNameSnapshot(columnNameSnapshot);
    }
    repository.saveAll(entities);
    if (createdAtChanged) {
      repository.updateFocusCreatedAt(referenceId, userId, createdAt);
    }
    return entities.size();
  }

  @Override
  public List<TaskCompletionTimestamp> findTaskCompletionsByUserIdsSince(
      Collection<UUID> userIds, LocalDateTime since) {
    if (userIds == null || userIds.isEmpty() || since == null) {
      return List.of();
    }
    return repository.findTaskCompletionsByUserIdsSince(userIds, COMPLETED_TASK_TYPES, since)
        .stream()
        .map(row -> new TaskCompletionTimestamp(row.getUserId(), row.getCreatedAt()))
        .toList();
  }

  @Override
  public List<ReferenceTimestamp> findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
      UUID userId,
      TransactionType transactionType,
      Collection<UUID> referenceIds,
      LocalDateTime since) {
    if (userId == null || transactionType == null || referenceIds == null || referenceIds.isEmpty() || since == null) {
      return List.of();
    }
    return repository.findReferenceTimestampsByUserIdAndTypeAndReferenceIdsSince(
            userId, transactionType, referenceIds, since)
        .stream()
        .filter(row -> row.getReferenceId() != null && row.getCreatedAt() != null)
        .map(row -> new ReferenceTimestamp(row.getReferenceId(), row.getCreatedAt()))
        .toList();
  }

  @Override
  public List<TransactionHistory> findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
      UUID userId,
      Collection<TransactionType> types,
      Collection<UUID> referenceIds,
      LocalDateTime since) {
    if (userId == null
        || types == null || types.isEmpty()
        || referenceIds == null || referenceIds.isEmpty()
        || since == null) {
      return List.of();
    }
    return repository.findByUserIdAndTypesAndReferenceIdsSinceOrderByCreatedAtDesc(
            userId, types, referenceIds, since)
        .stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public int updateTaskCompletionEffortSnapshot(
      UUID transactionId,
      UUID userId,
      int xpAmount,
      BigDecimal goldAmount,
      TaskDifficulty difficultySnapshot,
      int effortUnitsSnapshot) {
    if (transactionId == null || userId == null || difficultySnapshot == null) {
      return 0;
    }
    return repository.updateTaskCompletionEffortSnapshot(
        transactionId,
        userId,
        Math.max(0, xpAmount),
        goldAmount != null ? goldAmount : BigDecimal.ZERO,
        difficultySnapshot,
        Math.max(0, effortUnitsSnapshot));
  }

  @Override
  public Optional<TransactionHistory> findByIdAndUserId(UUID id, UUID userId) {
    if (id == null || userId == null) {
      return Optional.empty();
    }
    return repository.findByIdAndUserIdAndHiddenFromHistoryFalse(id, userId).map(mapper::toDomain);
  }

  @Override
  public int markReversed(UUID id, UUID userId, LocalDateTime reversedAt) {
    if (id == null || userId == null || reversedAt == null) {
      return 0;
    }
    return repository.markReversed(id, userId, reversedAt);
  }

  @Override
  public int updateDescriptionSnapshotByIdAndUserId(UUID id, UUID userId, String descriptionSnapshot) {
    if (id == null || userId == null) {
      return 0;
    }
    String clean = (descriptionSnapshot != null && !descriptionSnapshot.trim().isEmpty())
        ? descriptionSnapshot.trim()
        : null;
    return repository.updateDescriptionSnapshotByIdAndUserId(id, userId, clean);
  }

  @Override
  public Map<UUID, UUID> findLatestNonReversedDebtPaymentIdByReferenceIds(
      UUID userId, Collection<UUID> referenceIds) {
    Map<UUID, ActiveDebtPayment> statuses =
        findLatestNonReversedDebtPaymentStatusByReferenceIds(userId, referenceIds);
    if (statuses.isEmpty()) {
      return Map.of();
    }
    Map<UUID, UUID> result = new HashMap<>(statuses.size());
    statuses.forEach((refId, status) -> result.put(refId, status.transactionId()));
    return result;
  }

  @Override
  public Map<UUID, ActiveDebtPayment> findLatestNonReversedDebtPaymentStatusByReferenceIds(
      UUID userId, Collection<UUID> referenceIds) {
    if (userId == null || referenceIds == null || referenceIds.isEmpty()) {
      return Map.of();
    }
    Map<UUID, ActiveDebtPayment> result = new HashMap<>();
    for (Object[] row : repository.findActiveDebtPaymentsByUserIdAndReferenceIdsOrderByCreatedAtDesc(
        userId, referenceIds)) {
      if (row != null && row.length >= 2 && row[0] instanceof UUID refId && row[1] instanceof UUID txId) {
        boolean hidden = row.length >= 3 && Boolean.TRUE.equals(row[2]);
        result.putIfAbsent(refId, new ActiveDebtPayment(txId, hidden));
      }
    }
    return result;
  }

  @Override
  public List<UUID> findPurgeableHiddenIds(
      Collection<TransactionType> purgeableTypes, LocalDateTime hiddenBefore, int batchSize) {
    if (purgeableTypes == null || purgeableTypes.isEmpty() || hiddenBefore == null || batchSize <= 0) {
      return List.of();
    }
    return repository.findPurgeableHiddenIds(purgeableTypes, hiddenBefore, PageRequest.of(0, batchSize));
  }

  @Override
  public int deleteAllByIds(Collection<UUID> ids) {
    if (ids == null || ids.isEmpty()) {
      return 0;
    }
    return repository.deleteAllByIds(ids);
  }

  @Override
  public List<UUID> findScrubbableHiddenIds(
      Collection<TransactionType> retentionTypes, LocalDateTime hiddenBefore, int batchSize) {
    if (retentionTypes == null || retentionTypes.isEmpty() || hiddenBefore == null || batchSize <= 0) {
      return List.of();
    }
    return repository.findScrubbableHiddenIds(retentionTypes, hiddenBefore, PageRequest.of(0, batchSize));
  }

  @Override
  public int scrubHiddenRecordsByIds(Collection<UUID> ids) {
    if (ids == null || ids.isEmpty()) {
      return 0;
    }
    return repository.scrubHiddenRecordsByIds(ids);
  }

  @Override
  public List<UUID> findReversedIdsWithReversalSnapshot(LocalDateTime createdBefore, int batchSize) {
    if (createdBefore == null || batchSize <= 0) {
      return List.of();
    }
    return repository.findReversedIdsWithReversalSnapshot(createdBefore, PageRequest.of(0, batchSize));
  }

  @Override
  public List<ReversalSnapshotCandidate> findActiveRewardBoughtReversalCandidates(
      LocalDateTime createdBefore, LocalDateTime cursorCreatedAt, UUID cursorId, int batchSize) {
    if (createdBefore == null || batchSize <= 0) {
      return List.of();
    }
    List<Object[]> rows = repository.findActiveRewardBoughtReversalCandidates(
        createdBefore, cursorCreatedAt, cursorId, PageRequest.of(0, batchSize));
    List<ReversalSnapshotCandidate> result = new ArrayList<>(rows.size());
    for (Object[] row : rows) {
      if (row != null
          && row.length >= 3
          && row[0] instanceof UUID id
          && row[1] instanceof String snapshot
          && row[2] instanceof LocalDateTime createdAt) {
        result.add(new ReversalSnapshotCandidate(id, snapshot, createdAt));
      }
    }
    return result;
  }

  @Override
  public int clearReversalSnapshotByIds(Collection<UUID> ids) {
    if (ids == null || ids.isEmpty()) {
      return 0;
    }
    return repository.clearReversalSnapshotByIds(ids);
  }

  @Override
  public java.util.Set<UUID> findReferenceIdsByUserIdAndTypeAndReferenceIds(
      UUID userId,
      TransactionType transactionType,
      Collection<UUID> referenceIds) {
    if (userId == null || transactionType == null || referenceIds == null || referenceIds.isEmpty()) {
      return java.util.Set.of();
    }
    List<UUID> found = repository.findDistinctReferenceIdsByUserIdAndTransactionTypeAndReferenceIdIn(
        userId, transactionType, referenceIds);
    return found == null || found.isEmpty() ? java.util.Set.of() : java.util.Set.copyOf(found);
  }
}
