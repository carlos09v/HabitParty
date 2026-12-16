package com.habitparty.adapters.out.persistence;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Component;

import com.habitparty.adapters.out.persistence.entities.InventoryItemJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.InventoryItemMapper;
import com.habitparty.adapters.out.persistence.repository.InventoryItemJpaRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;

@Component
public class InventoryItemAdapter implements InventoryItemRepository {
  private static final List<InventoryItemStatus> ACTIVE_BACKPACK_STATUSES = List.of(
      InventoryItemStatus.AVAILABLE,
      InventoryItemStatus.IN_FOCUS);
  private static final List<InventoryItemStatus> PAST_BACKPACK_STATUSES = List.of(
      InventoryItemStatus.CONSUMED,
      InventoryItemStatus.DISCARDED);
  private static final int MAX_PAST_SEARCH_LENGTH = 120;

  private final InventoryItemJpaRepository repository;
  private final InventoryItemMapper mapper;

  public InventoryItemAdapter(InventoryItemJpaRepository repository, InventoryItemMapper mapper) {
    this.repository = repository;
    this.mapper = mapper;
  }

  @Override
  public InventoryItem save(InventoryItem item) {
    InventoryItemJpaEntity entity = repository.findById(item.getId())
        .map(existing -> {
          mapper.updateEntityFromDomain(existing, item);
          return existing;
        })
        .orElseGet(() -> mapper.toEntity(item));
    InventoryItemJpaEntity savedEntity = repository.save(entity);
    return mapper.toDomain(savedEntity);
  }

  @Override
  public Optional<InventoryItem> findById(UUID id) {
    return repository.findById(id).map(mapper::toDomain);
  }

  @Override
  public Optional<InventoryItem> findByIdForUpdate(UUID id) {
    return repository.findByIdForUpdate(id).map(mapper::toDomain);
  }

  @Override
  public List<InventoryItem> findAllByIds(Collection<UUID> ids) {
    if (ids == null || ids.isEmpty()) {
      return List.of();
    }
    return repository.findAllById(ids).stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public int countByUserId(UUID userId) {
    return repository.countByUserIdAndStatusIn(userId, ACTIVE_BACKPACK_STATUSES);
  }

  @Override
  public List<InventoryItem> saveAll(List<InventoryItem> items) {
    if (items == null || items.isEmpty()) {
      return List.of();
    }
    List<UUID> ids = items.stream()
        .map(InventoryItem::getId)
        .filter(Objects::nonNull)
        .toList();
    Map<UUID, InventoryItemJpaEntity> existingById = repository.findAllById(ids).stream()
        .collect(Collectors.toMap(InventoryItemJpaEntity::getId, Function.identity(), (a, b) -> a));

    List<InventoryItemJpaEntity> entities = new ArrayList<>(items.size());
    for (InventoryItem item : items) {
      InventoryItemJpaEntity entity = existingById.get(item.getId());
      if (entity != null) {
        mapper.updateEntityFromDomain(entity, item);
      } else {
        entity = mapper.toEntity(item);
      }
      entities.add(entity);
    }

    List<InventoryItemJpaEntity> savedEntities = repository.saveAll(entities);
    return savedEntities.stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public List<InventoryItem> findByUserIdAndStatusIn(UUID userId, List<InventoryItemStatus> statuses) {
    return repository.findByUserIdAndStatusInOrderByOrderIndexAscAcquiredAtDesc(userId, statuses)
        .stream()
        .map(mapper::toDomain)
        .collect(Collectors.toList());
  }

  @Override
  public PastInventoryPage findPastPage(
      UUID userId,
      List<InventoryItemStatus> statuses,
      String search,
      int page,
      int size) {
    int safePage = Math.max(0, page);
    int safeSize = Math.min(100, Math.max(1, size));
    String trimmedSearch = search == null ? "" : search.trim();
    if (trimmedSearch.length() > MAX_PAST_SEARCH_LENGTH) {
      trimmedSearch = trimmedSearch.substring(0, MAX_PAST_SEARCH_LENGTH);
    }
    String normalizedSearch = trimmedSearch.toLowerCase(Locale.ROOT);

    long consumedCount = 0L;
    long discardedCount = 0L;
    for (Object[] row : repository.countPastByStatus(userId, PAST_BACKPACK_STATUSES)) {
      if (row == null || row.length < 2 || row[0] == null || row[1] == null) {
        continue;
      }
      long count = ((Number) row[1]).longValue();
      if (row[0] == InventoryItemStatus.CONSUMED) {
        consumedCount = count;
      } else if (row[0] == InventoryItemStatus.DISCARDED) {
        discardedCount = count;
      }
    }

    PageRequest pageRequest = PageRequest.of(safePage, safeSize);
    if (normalizedSearch.isEmpty()) {
      long totalElements = 0L;
      if (statuses.contains(InventoryItemStatus.CONSUMED)) {
        totalElements += consumedCount;
      }
      if (statuses.contains(InventoryItemStatus.DISCARDED)) {
        totalElements += discardedCount;
      }
      int totalPages = totalElements == 0L ? 0 : (int) Math.ceil((double) totalElements / safeSize);
      List<InventoryItemJpaEntity> content = totalElements == 0L
          ? List.of()
          : repository.findPastWithoutSearchByUserId(userId, statuses, pageRequest);
      return new PastInventoryPage(
          content.stream().map(mapper::toDomain).toList(),
          safePage,
          safeSize,
          totalElements,
          totalPages,
          consumedCount,
          discardedCount);
    }

    String searchPattern = "%" + escapeLikePattern(normalizedSearch) + "%";
    Page<InventoryItemJpaEntity> result = repository.findPastByUserId(
        userId, statuses, searchPattern, pageRequest);
    return new PastInventoryPage(
        result.getContent().stream().map(mapper::toDomain).toList(),
        result.getNumber(),
        result.getSize(),
        result.getTotalElements(),
        result.getTotalPages(),
        consumedCount,
        discardedCount);
  }

  static String escapeLikePattern(String raw) {
    return raw
        .replace("\\", "\\\\")
        .replace("%", "\\%")
        .replace("_", "\\_");
  }

  @Override
  public int getMaxOrderIndex(UUID userId) {
    return repository.findMaxOrderIndexByUserIdAndStatusIn(userId, ACTIVE_BACKPACK_STATUSES);
  }

  @Override
  public void syncQueueItemDetailsForActiveItems(UUID userId, UUID queueItemId, String title, String url) {
    if (userId == null || queueItemId == null || title == null || title.isBlank()) {
      return;
    }
    String trimmedTitle = title.trim();
    String boundedTitle = trimmedTitle.length() > 120 ? trimmedTitle.substring(0, 120) : trimmedTitle;
    String normalizedUrl = (url != null && !url.isBlank()) ? url.trim() : null;
    repository.syncQueueItemDetailsForStatuses(
        userId, queueItemId, boundedTitle, normalizedUrl, ACTIVE_BACKPACK_STATUSES);
  }

  @Override
  public void clearQueueItemForActiveItems(UUID userId, Collection<UUID> queueItemIds) {
    if (userId == null || queueItemIds == null || queueItemIds.isEmpty()) {
      return;
    }
    repository.clearQueueItemForStatuses(userId, queueItemIds, ACTIVE_BACKPACK_STATUSES);
  }

  @Override
  public void clearQueueItemForActiveItemsByRewardIds(UUID userId, Collection<UUID> rewardIds) {
    if (userId == null || rewardIds == null || rewardIds.isEmpty()) {
      return;
    }
    repository.clearQueueItemByRewardIdsForStatuses(userId, rewardIds, ACTIVE_BACKPACK_STATUSES);
  }

  @Override
  public void deleteById(UUID id) {
    if (id != null) {
      repository.deleteById(id);
    }
  }

  @Override
  public void deleteAllByUserId(UUID userId) {
    repository.deleteAllByUserId(userId);
  }
}
