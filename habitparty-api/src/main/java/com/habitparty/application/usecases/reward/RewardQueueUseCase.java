package com.habitparty.application.usecases.reward;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardGrouping;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.LimitExceededException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class RewardQueueUseCase {
  private final RewardQueueItemRepository queuePort;
  private final RewardRepository rewardPort;
  private final Clock clock;
  private InventoryItemRepository inventoryItemPort;
  private FocusRecordRepository focusRecordPort;
  private UserRepository userPort;

  @Autowired
  public RewardQueueUseCase(
      RewardQueueItemRepository queuePort,
      RewardRepository rewardPort,
      Clock clock) {
    this.queuePort = queuePort;
    this.rewardPort = rewardPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public RewardQueueUseCase(RewardQueueItemRepository queuePort, RewardRepository rewardPort) {
    this(queuePort, rewardPort, Clock.systemUTC());
  }

  @Autowired(required = false)
  public void setInventoryItemPort(InventoryItemRepository inventoryItemPort) {
    this.inventoryItemPort = inventoryItemPort;
  }

  @Autowired(required = false)
  public void setFocusRecordPort(FocusRecordRepository focusRecordPort) {
    this.focusRecordPort = focusRecordPort;
  }

  @Autowired(required = false)
  public void setUserPort(UserRepository userPort) {
    this.userPort = userPort;
  }

  @Transactional(readOnly = true)
  public List<RewardQueueItem> listForReward(UUID rewardId, UUID userId) {
    RewardScope scope = resolveRewardScope(rewardId, userId, true);
    return queuePort.findByUserIdAndRewardIds(userId, scope.groupRewardIds());
  }

  /**
   * Agrupa em lote todos os itens da fila do usuário por chave de card agrupado,
   * retornando um mapa indexado por cada {@code rewardId} elegível.
   */
  @Transactional(readOnly = true)
  public Map<UUID, List<RewardQueueItem>> listByRewardIdForUser(UUID userId, List<Reward> userRewards) {
    if (userId == null || userRewards == null || userRewards.isEmpty()) {
      return Map.of();
    }
    List<RewardQueueItem> allItems = queuePort.findAllByUserId(userId);
    if (allItems.isEmpty()) {
      return Map.of();
    }

    Map<UUID, String> groupKeyByRewardId = new HashMap<>(userRewards.size());
    Map<String, List<UUID>> rewardIdsByGroupKey = new HashMap<>();
    for (Reward r : userRewards) {
      if (RewardQueueItem.supportsQueue(r)) {
        String key = RewardGrouping.groupKey(r);
        groupKeyByRewardId.put(r.getId(), key);
        rewardIdsByGroupKey.computeIfAbsent(key, ignored -> new ArrayList<>()).add(r.getId());
      }
    }

    Map<String, List<RewardQueueItem>> itemsByGroupKey = new HashMap<>();
    for (RewardQueueItem item : allItems) {
      String key = groupKeyByRewardId.get(item.getRewardId());
      if (key != null) {
        itemsByGroupKey.computeIfAbsent(key, ignored -> new ArrayList<>()).add(item);
      }
    }

    // Atribui a lista uma única vez ao primeiro card canônico de cada grupo para evitar
    // serializar cópias idênticas em todas as variantes na resposta de GET /rewards.
    // Mantém todos os itens pendentes e limita concluídos aos mais recentes para proteger o payload.
    Map<UUID, List<RewardQueueItem>> result = new HashMap<>();
    for (var entry : rewardIdsByGroupKey.entrySet()) {
      List<RewardQueueItem> groupItems = itemsByGroupKey.get(entry.getKey());
      List<UUID> groupRewardIds = entry.getValue();
      if (groupItems != null && !groupItems.isEmpty() && !groupRewardIds.isEmpty()) {
        List<RewardQueueItem> pending = new ArrayList<>();
        List<RewardQueueItem> completed = new ArrayList<>();
        for (RewardQueueItem item : groupItems) {
          if (item.isCompleted()) {
            completed.add(item);
          } else {
            pending.add(item);
          }
        }
        if (completed.size() > RewardQueueItem.MAX_COMPLETED_ITEMS_IN_OVERVIEW) {
          completed.sort(Comparator
              .comparing((RewardQueueItem i) -> i.getCompletedAt().orElse(i.getCreatedAt()),
                  Comparator.nullsLast(Comparator.reverseOrder()))
              .thenComparing(RewardQueueItem::getOrderIndex));
          completed = completed.subList(0, RewardQueueItem.MAX_COMPLETED_ITEMS_IN_OVERVIEW);
        }
        List<RewardQueueItem> overview = new ArrayList<>(pending.size() + completed.size());
        overview.addAll(pending);
        overview.addAll(completed);
        result.put(groupRewardIds.get(0), List.copyOf(overview));
      }
    }
    return result;
  }

  public record QueueItemDraft(String title, String url, Boolean trackTime) {}

  @Transactional
  public List<RewardQueueItem> addItemsBatch(
      UUID rewardId,
      List<QueueItemDraft> drafts,
      UUID userId) {
    if (drafts == null || drafts.isEmpty()) {
      return List.of();
    }
    boolean isPremium = resolveIsPremiumLocked(userId);
    RewardScope scope = resolveRewardScope(rewardId, userId, true);
    for (QueueItemDraft draft : drafts) {
      if (draft == null) {
        throw new DomainValidationException("Item inválido no envio em lote.");
      }
      if (Boolean.TRUE.equals(draft.trackTime()) && scope.rewardType() != RewardType.TIME_BASED) {
        throw new DomainValidationException(
            "O registro de tempo no Foco está disponível apenas para recompensas do tipo Cupom de Tempo.");
      }
    }
    assertPendingQuotaAvailable(userId, scope.groupRewardIds(), drafts.size(), isPremium);
    int nextOrder = queuePort.getMaxOrderIndexForRewardIds(userId, scope.groupRewardIds()) + 1;
    LocalDateTime now = LocalDateTime.now(clock);
    List<RewardQueueItem> toSave = new ArrayList<>(drafts.size());
    for (QueueItemDraft draft : drafts) {
      toSave.add(new RewardQueueItem(
          UUID.randomUUID(),
          userId,
          scope.canonicalRewardId(),
          draft.title(),
          draft.url(),
          false,
          Boolean.TRUE.equals(draft.trackTime()),
          null,
          nextOrder++,
          now));
    }
    return queuePort.saveAll(toSave);
  }

  @Transactional
  public RewardQueueItem addItem(UUID rewardId, String title, String url, UUID userId) {
    return addItem(rewardId, title, url, null, userId);
  }

  @Transactional
  public RewardQueueItem addItem(
      UUID rewardId,
      String title,
      String url,
      Boolean trackTime,
      UUID userId) {
    // Lock canônico User -> Reward/Queue serializa verificações concorrentes da cota 25 Free / 50 Premium
    boolean isPremium = resolveIsPremiumLocked(userId);
    RewardScope scope = resolveRewardScope(rewardId, userId, true);
    if (Boolean.TRUE.equals(trackTime) && scope.rewardType() != RewardType.TIME_BASED) {
      throw new DomainValidationException(
          "O registro de tempo no Foco está disponível apenas para recompensas do tipo Cupom de Tempo.");
    }
    assertPendingQuotaAvailable(userId, scope.groupRewardIds(), 1, isPremium);
    int maxOrder = queuePort.getMaxOrderIndexForRewardIds(userId, scope.groupRewardIds());
    RewardQueueItem item = new RewardQueueItem(
        UUID.randomUUID(),
        userId,
        scope.canonicalRewardId(),
        title,
        url,
        false,
        Boolean.TRUE.equals(trackTime),
        null,
        maxOrder + 1,
        LocalDateTime.now(clock));
    return queuePort.save(item);
  }

  @Transactional
  public RewardQueueItem updateItem(
      UUID queueItemId,
      String title,
      String url,
      Boolean completed,
      UUID userId) {
    return updateItem(queueItemId, title, url, completed, null, userId);
  }

  @Transactional
  public RewardQueueItem updateItem(
      UUID queueItemId,
      String title,
      String url,
      Boolean completed,
      Boolean trackTime,
      UUID userId) {
    RewardQueueItem item = queuePort.findById(queueItemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item da fila não encontrado."));
    item.validateOwnership(userId);

    if (title != null || url != null) {
      String nextTitle = title != null ? title : item.getTitle();
      String nextUrl = url != null ? url : item.getUrl().orElse(null);
      item.updateDetails(nextTitle, nextUrl);
    }

    if (completed != null) {
      if (Boolean.FALSE.equals(completed) && item.isCompleted()) {
        boolean isPremium = resolveIsPremiumLocked(userId);
        RewardScope scope = resolveRewardScope(item.getRewardId(), userId, false);
        assertPendingQuotaAvailable(userId, scope.groupRewardIds(), 1, isPremium);
      }
      item.markCompleted(completed, LocalDateTime.now(clock));
    }

    if (trackTime != null) {
      if (Boolean.TRUE.equals(trackTime)) {
        Reward linkedReward = rewardPort.findById(item.getRewardId())
            .orElseThrow(() -> new ResourceNotFoundException("Recompensa vinculada ao item da fila não encontrada."));
        if (!RewardQueueItem.supportsTrackTime(linkedReward)) {
          throw new DomainValidationException(
              "O registro de tempo no Foco está disponível apenas para recompensas do tipo Cupom de Tempo.");
        }
      }
      item.setTrackTime(trackTime);
    }

    RewardQueueItem saved = queuePort.save(item);
    if (inventoryItemPort != null && (title != null || url != null)) {
      inventoryItemPort.syncQueueItemDetailsForActiveItems(
          userId, saved.getId(), saved.getTitle(), saved.getUrl().orElse(null));
    }
    if (focusRecordPort != null && title != null) {
      focusRecordPort.syncQueueItemTitleSnapshot(userId, saved.getId(), saved.getTitle());
    }
    return saved;
  }

  @Transactional(readOnly = true)
  public Map<UUID, Long> getTrackedSecondsByUserId(UUID userId) {
    if (focusRecordPort == null || userId == null) {
      return Map.of();
    }
    return focusRecordPort.sumTrackedSecondsByUserId(userId);
  }

  @Transactional(readOnly = true)
  public Map<UUID, Long> getTrackedSecondsByItemIds(UUID userId, Collection<RewardQueueItem> items) {
    if (focusRecordPort == null || userId == null || items == null || items.isEmpty()) {
      return Map.of();
    }
    List<UUID> ids = items.stream()
        .map(RewardQueueItem::getId)
        .filter(Objects::nonNull)
        .distinct()
        .toList();
    if (ids.isEmpty()) {
      return Map.of();
    }
    return focusRecordPort.sumTrackedSecondsByQueueItemIds(userId, ids);
  }

  @Transactional(readOnly = true)
  public Optional<RewardQueueItem> findOwnedQueueItem(UUID queueItemId, UUID userId) {
    if (queueItemId == null || userId == null) {
      return Optional.empty();
    }
    return queuePort.findById(queueItemId)
        .filter(item -> Objects.equals(item.getUserId(), userId));
  }

  @Transactional(readOnly = true)
  public Optional<RewardQueueItem> resolveTrackableQueueItem(UUID queueItemId, UUID userId) {
    return findOwnedQueueItem(queueItemId, userId)
        .filter(RewardQueueItem::isTrackTime);
  }

  @Transactional
  public void deleteItem(UUID queueItemId, UUID userId) {
    RewardQueueItem item = queuePort.findById(queueItemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item da fila não encontrado."));
    item.validateOwnership(userId);
    queuePort.deleteById(item.getId());
    if (inventoryItemPort != null) {
      inventoryItemPort.clearQueueItemForActiveItems(userId, List.of(item.getId()));
    }
  }

  @Transactional
  public List<RewardQueueItem> reorderItems(UUID rewardId, List<UUID> orderedIds, UUID userId) {
    RewardScope scope = resolveRewardScope(rewardId, userId, true);
    List<RewardQueueItem> existing = queuePort.findByUserIdAndRewardIds(userId, scope.groupRewardIds());
    if (existing.isEmpty()) {
      return List.of();
    }

    Map<UUID, RewardQueueItem> byId = existing.stream()
        .collect(Collectors.toMap(RewardQueueItem::getId, i -> i));

    List<RewardQueueItem> reordered = new ArrayList<>(existing.size());
    Set<UUID> seen = new LinkedHashSet<>();
    int idx = 0;
    if (orderedIds != null) {
      for (UUID id : orderedIds) {
        RewardQueueItem found = byId.get(id);
        if (found != null && seen.add(id)) {
          found.setOrderIndex(idx++);
          reordered.add(found);
        }
      }
    }
    for (RewardQueueItem remaining : existing) {
      if (seen.add(remaining.getId())) {
        remaining.setOrderIndex(idx++);
        reordered.add(remaining);
      }
    }
    return queuePort.saveAll(reordered);
  }

  @Transactional(readOnly = true)
  public RewardQueueItem resolveValidQueueItemForReward(UUID rewardId, UUID queueItemId, UUID userId) {
    RewardQueueItem queueItem = queuePort.findById(queueItemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item da fila não encontrado."));
    queueItem.validateOwnership(userId);

    if (Objects.equals(queueItem.getRewardId(), rewardId)) {
      return queueItem;
    }

    // Se a recompensa ainda existir e pertencer a um grupo com outros pacotes, valida pelo groupKey
    // buscando apenas as duas recompensas envolvidas em vez de carregar toda a coleção do usuário.
    List<Reward> pairRewards = rewardPort.findAllByIds(List.of(rewardId, queueItem.getRewardId()))
        .orElseGet(() -> rewardPort.findAllByUserId(userId));
    String itemRewardGroupKey = pairRewards.stream()
        .filter(r -> Objects.equals(r.getId(), rewardId) && Objects.equals(r.getUserId(), userId))
        .findFirst()
        .map(RewardGrouping::groupKey)
        .orElse(null);
    String queueRewardGroupKey = pairRewards.stream()
        .filter(r -> Objects.equals(r.getId(), queueItem.getRewardId()) && Objects.equals(r.getUserId(), userId))
        .findFirst()
        .map(RewardGrouping::groupKey)
        .orElse(null);

    if (itemRewardGroupKey == null || !itemRewardGroupKey.equals(queueRewardGroupKey)) {
      throw new DomainValidationException("O item da fila selecionado não pertence a esta recompensa.");
    }
    return queueItem;
  }

  @Transactional
  public int clearCompleted(UUID rewardId, UUID userId) {
    return clearCompleted(rewardId, userId, false);
  }

  @Transactional
  public int clearCompleted(UUID rewardId, UUID userId, boolean keepTracked) {
    RewardScope scope = resolveRewardScope(rewardId, userId, true);
    List<RewardQueueItem> completedItems = (inventoryItemPort != null || keepTracked)
        ? queuePort.findByUserIdAndRewardIds(userId, scope.groupRewardIds()).stream()
            .filter(RewardQueueItem::isCompleted)
            .toList()
        : List.of();
    Set<UUID> excludedIds = Set.of();
    if (keepTracked && !completedItems.isEmpty()) {
      Map<UUID, Long> trackedById = getTrackedSecondsByItemIds(userId, completedItems);
      excludedIds = completedItems.stream()
          .map(RewardQueueItem::getId)
          .filter(id -> trackedById.getOrDefault(id, 0L) > 0L)
          .collect(Collectors.toSet());
    }
    final Set<UUID> finalExcludedIds = excludedIds;
    List<UUID> deletedIds = completedItems.stream()
        .map(RewardQueueItem::getId)
        .filter(id -> !finalExcludedIds.contains(id))
        .toList();
    if ((inventoryItemPort != null || keepTracked) && deletedIds.isEmpty()) {
      return 0;
    }
    int deleted = excludedIds.isEmpty()
        ? queuePort.deleteCompletedByUserIdAndRewardIds(userId, scope.groupRewardIds())
        : queuePort.deleteCompletedByUserIdAndRewardIdsExcluding(userId, scope.groupRewardIds(), excludedIds);
    if (inventoryItemPort != null && !deletedIds.isEmpty()) {
      inventoryItemPort.clearQueueItemForActiveItems(userId, deletedIds);
    }
    return deleted;
  }

  private boolean resolveIsPremiumLocked(UUID userId) {
    if (userPort == null || userId == null) {
      return false;
    }
    return userPort.findByIdForUpdate(userId)
        .map(User::isPremium)
        .orElse(false);
  }

  private void assertPendingQuotaAvailable(
      UUID userId,
      Collection<UUID> groupRewardIds,
      int incomingCount,
      boolean isPremium) {
    int maxPending = RewardQueueItem.getMaxPendingItems(isPremium);
    int existingPendingCount = queuePort.countPendingByUserIdAndRewardIds(userId, groupRewardIds);
    if (existingPendingCount + Math.max(1, incomingCount) > maxPending) {
      throw new LimitExceededException(
          isPremium
              ? "Cada card suporta no máximo " + maxPending + " itens pendentes na lista no plano Premium."
              : "Cada card suporta no máximo " + maxPending
                  + " itens pendentes na lista no plano gratuito. Conclua itens ou assine o Premium para expandir para "
                  + RewardQueueItem.MAX_PENDING_ITEMS_PREMIUM + " itens.");
    }
  }

  @Transactional
  public boolean markItemCompletedIfOwned(UUID queueItemId, UUID userId) {
    if (queueItemId == null || userId == null) {
      return false;
    }
    return queuePort.findById(queueItemId)
        .filter(item -> Objects.equals(item.getUserId(), userId))
        .map(item -> {
          if (item.isCompleted()) {
            return false;
          }
          item.markCompleted(true, LocalDateTime.now(clock));
          queuePort.save(item);
          return true;
        })
        .orElse(false);
  }

  private record RewardScope(UUID canonicalRewardId, Set<UUID> groupRewardIds, RewardType rewardType) {}

  private RewardScope resolveRewardScope(UUID rewardId, UUID userId, boolean requireQueueSupport) {
    List<Reward> userRewards = rewardPort.findAllByUserId(userId);
    Reward target = userRewards.stream()
        .filter(r -> Objects.equals(r.getId(), rewardId))
        .findFirst()
        .orElseGet(() -> {
          Reward other = rewardPort.findById(rewardId)
              .orElseThrow(() -> new ResourceNotFoundException("Recompensa não encontrada!"));
          other.validateOwnership(userId);
          return other;
        });

    if (requireQueueSupport && !RewardQueueItem.supportsQueue(target)) {
      throw new DomainValidationException(
          "A fila opcional está disponível apenas para recompensas de Uso Único ou Cupom de Tempo.");
    }

    String key = RewardGrouping.groupKey(target);
    Set<UUID> groupIds = new LinkedHashSet<>();
    UUID canonicalId = target.getId();
    for (Reward r : userRewards) {
      if (Objects.equals(RewardGrouping.groupKey(r), key)) {
        if (groupIds.isEmpty()) {
          canonicalId = r.getId();
        }
        groupIds.add(r.getId());
      }
    }
    groupIds.add(target.getId());
    return new RewardScope(canonicalId, groupIds, target.getType());
  }
}
