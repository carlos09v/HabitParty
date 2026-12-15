package com.habitparty.adapters.out.persistence;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Nulls;
import jakarta.persistence.criteria.Order;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;

import org.springframework.data.domain.Sort;

import com.habitparty.adapters.out.persistence.entities.TransactionHistoryJpaEntity;
import com.habitparty.application.ports.TransactionHistoryRepository.HistoryKeysetCursor;
import com.habitparty.application.ports.TransactionHistoryRepository.TransactionHistoryFilter;
import com.habitparty.core.domain.enums.RewardHistoryCategory;

/**
 * Helper dedicado à construção de predicados JPA Criteria, cursores keyset
 * e ordenação dinâmica para consultas filtradas em {@link TransactionHistoryAdapter}.
 */
final class TransactionHistoryCriteriaHelper {
  private TransactionHistoryCriteriaHelper() {}

  private enum SortMode {
    NEWEST,
    OLDEST,
    HIGHEST_GOLD,
    LOWEST_GOLD;

    static SortMode parse(String raw) {
      if (raw == null || raw.isBlank()) {
        return NEWEST;
      }
      return switch (raw.trim().toUpperCase(Locale.ROOT)) {
        case "OLDEST" -> OLDEST;
        case "HIGHEST_GOLD" -> HIGHEST_GOLD;
        case "LOWEST_GOLD" -> LOWEST_GOLD;
        default -> NEWEST;
      };
    }
  }

  static List<Predicate> buildFilteredPredicates(
      UUID userId,
      TransactionHistoryFilter filter,
      LocalDateTime cursorCreatedAt,
      UUID cursorId,
      Root<TransactionHistoryJpaEntity> root,
      CriteriaBuilder cb) {
    HistoryKeysetCursor cursor = (cursorCreatedAt != null && cursorId != null)
        ? new HistoryKeysetCursor(null, cursorCreatedAt, cursorId)
        : null;
    return buildFilteredPredicates(userId, filter, cursor, root, cb);
  }

  static List<Predicate> buildFilteredPredicates(
      UUID userId,
      TransactionHistoryFilter filter,
      HistoryKeysetCursor cursor,
      Root<TransactionHistoryJpaEntity> root,
      CriteriaBuilder cb) {
    List<Predicate> predicates = new ArrayList<>();
    predicates.add(cb.equal(root.get("userId"), userId));
    predicates.add(filter.hiddenOnly()
        ? cb.isTrue(root.get("hiddenFromHistory"))
        : cb.isFalse(root.get("hiddenFromHistory")));

    if (filter.types() != null && !filter.types().isEmpty()) {
      predicates.add(root.get("transactionType").in(filter.types()));
    } else if (filter.excludedTypes() != null && !filter.excludedTypes().isEmpty()) {
      predicates.add(cb.not(root.get("transactionType").in(filter.excludedTypes())));
    }

    if (filter.startDate() != null) {
      predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), filter.startDate()));
    }

    if (filter.endDate() != null) {
      predicates.add(cb.lessThan(root.get("createdAt"), filter.endDate()));
    }

    if (filter.direction() != null && !filter.direction().isBlank()) {
      String normalizedDirection = filter.direction().trim().toUpperCase(Locale.ROOT);
      if ("IN".equals(normalizedDirection)) {
        predicates.add(cb.or(
            cb.greaterThan(root.get("goldAmount"), BigDecimal.ZERO),
            cb.greaterThan(root.get("xpAmount"), 0)));
      } else if ("OUT".equals(normalizedDirection)) {
        predicates.add(cb.or(
            cb.lessThan(root.get("goldAmount"), BigDecimal.ZERO),
            cb.lessThan(root.get("xpAmount"), 0)));
      }
    }

    if (filter.status() != null && !filter.status().isBlank()) {
      String normalizedStatus = filter.status().trim().toUpperCase(Locale.ROOT);
      if ("REVERSED".equals(normalizedStatus)) {
        predicates.add(cb.isNotNull(root.get("reversedAt")));
      } else if ("ACTIVE".equals(normalizedStatus)) {
        predicates.add(cb.isNull(root.get("reversedAt")));
      }
    }

    if (filter.rewardType() != null) {
      predicates.add(cb.equal(root.get("rewardTypeSnapshot"), filter.rewardType()));
    }

    if (filter.rewardCategory() != null && !filter.rewardCategory().isBlank()) {
      String normalizedCategory = filter.rewardCategory().trim().toUpperCase(Locale.ROOT);
      if (RewardHistoryCategory.isConstructiveGroup(normalizedCategory)) {
        predicates.add(root.get("rewardCategorySnapshot").in(RewardHistoryCategory.CONSTRUCTIVE_GROUP));
      } else {
        predicates.add(cb.equal(root.get("rewardCategorySnapshot"), normalizedCategory));
      }
    }

    if (filter.tag() != null && !filter.tag().trim().isEmpty()) {
      String cleanTag = filter.tag().replace('\r', ' ').replace('\n', ' ').trim().toLowerCase(Locale.ROOT);
      if (!cleanTag.isEmpty()) {
        String tagPattern = "%\n" + escapeLikePattern(cleanTag) + "\n%";
        predicates.add(cb.like(root.get("tagsSearch"), tagPattern, '\\'));
      }
    }

    if (filter.search() != null && !filter.search().trim().isEmpty()) {
      String pattern = "%" + escapeLikePattern(filter.search().trim().toLowerCase(Locale.ROOT)) + "%";
      if (filter.hiddenOnly()) {
        predicates.add(cb.or(
            cb.like(root.get("searchText"), pattern, '\\'),
            cb.and(
                cb.isNull(root.get("searchText")),
                cb.like(cb.lower(root.get("nameSnapshot")), pattern, '\\'))));
      } else {
        predicates.add(cb.like(root.get("searchText"), pattern, '\\'));
      }
    }

    Predicate cursorPredicate = buildKeysetCursorPredicate(filter.sort(), cursor, root, cb);
    if (cursorPredicate != null) {
      predicates.add(cursorPredicate);
    }

    return predicates;
  }

  private static Predicate buildKeysetCursorPredicate(
      String sort,
      HistoryKeysetCursor cursor,
      Root<TransactionHistoryJpaEntity> root,
      CriteriaBuilder cb) {
    if (cursor == null || cursor.createdAt() == null || cursor.id() == null) {
      return null;
    }
    SortMode mode = SortMode.parse(sort);
    LocalDateTime cursorCreatedAt = cursor.createdAt();
    UUID cursorId = cursor.id();
    BigDecimal cursorGold = cursor.goldAmount();

    if (mode == SortMode.HIGHEST_GOLD || mode == SortMode.LOWEST_GOLD) {
      boolean highest = mode == SortMode.HIGHEST_GOLD;
      Predicate createdBefore = cb.or(
          cb.lessThan(root.get("createdAt"), cursorCreatedAt),
          cb.and(
              cb.equal(root.get("createdAt"), cursorCreatedAt),
              cb.lessThan(root.get("id"), cursorId)));
      if (cursorGold == null) {
        return cb.and(cb.isNull(root.get("goldAmount")), createdBefore);
      }
      Predicate goldAfter = highest
          ? cb.lessThan(root.get("goldAmount"), cursorGold)
          : cb.greaterThan(root.get("goldAmount"), cursorGold);
      return cb.or(
          cb.isNull(root.get("goldAmount")),
          goldAfter,
          cb.and(cb.equal(root.get("goldAmount"), cursorGold), createdBefore));
    }

    if (mode == SortMode.OLDEST) {
      return cb.or(
          cb.greaterThan(root.get("createdAt"), cursorCreatedAt),
          cb.and(
              cb.equal(root.get("createdAt"), cursorCreatedAt),
              cb.greaterThan(root.get("id"), cursorId)));
    }

    return cb.or(
        cb.lessThan(root.get("createdAt"), cursorCreatedAt),
        cb.and(
            cb.equal(root.get("createdAt"), cursorCreatedAt),
            cb.lessThan(root.get("id"), cursorId)));
  }

  static List<Order> resolveCriteriaOrders(
      String sort, Root<TransactionHistoryJpaEntity> root, CriteriaBuilder cb) {
    return switch (SortMode.parse(sort)) {
      case OLDEST -> List.of(cb.asc(root.get("createdAt")), cb.asc(root.get("id")));
      case HIGHEST_GOLD -> List.of(
          cb.desc(root.get("goldAmount"), Nulls.LAST),
          cb.desc(root.get("createdAt")),
          cb.desc(root.get("id")));
      case LOWEST_GOLD -> List.of(
          cb.asc(root.get("goldAmount"), Nulls.LAST),
          cb.desc(root.get("createdAt")),
          cb.desc(root.get("id")));
      case NEWEST -> List.of(cb.desc(root.get("createdAt")), cb.desc(root.get("id")));
    };
  }

  static Sort resolveSort(String sort) {
    return switch (SortMode.parse(sort)) {
      case OLDEST -> Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id"));
      case HIGHEST_GOLD -> Sort.by(
          Sort.Order.desc("goldAmount").nullsLast(),
          Sort.Order.desc("createdAt"),
          Sort.Order.desc("id"));
      case LOWEST_GOLD -> Sort.by(
          Sort.Order.asc("goldAmount").nullsLast(),
          Sort.Order.desc("createdAt"),
          Sort.Order.desc("id"));
      case NEWEST -> Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
    };
  }

  static String escapeLikePattern(String raw) {
    return raw
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_");
  }
}
