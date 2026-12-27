package com.habitparty.adapters.in.web;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.RewardApi;
import com.habitparty.adapters.in.web.dtos.request.CreateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.PayDebtPartialDTO;
import com.habitparty.adapters.in.web.dtos.request.ReorderRewardQueueDTO;
import com.habitparty.adapters.in.web.dtos.request.RewardQueueBatchRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.RewardQueueItemRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardGroupDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.DebtPaymentResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.RewardHistoryStatusResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.RewardQueueItemResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.RewardResponseDTO;
import com.habitparty.application.usecases.reward.CheckRewardGroupHasHistoryUseCase;
import com.habitparty.application.usecases.reward.CheckRewardHasHistoryUseCase;
import com.habitparty.application.usecases.reward.CreateRewardCommand;
import com.habitparty.application.usecases.reward.CreateRewardUseCase;
import com.habitparty.application.usecases.reward.DeleteRewardGroupUseCase;
import com.habitparty.application.usecases.reward.DeleteRewardUseCase;
import com.habitparty.application.usecases.reward.ListUserRewardsUseCase;
import com.habitparty.application.usecases.reward.PayDebtPartialUseCase;
import com.habitparty.application.usecases.reward.RedeemRewardUseCase;
import com.habitparty.application.usecases.reward.ReorderRewardUseCase;
import com.habitparty.application.usecases.reward.RewardOrderCommand;
import com.habitparty.application.usecases.reward.RewardQueueUseCase;
import com.habitparty.application.usecases.reward.SetRewardGoalUseCase;
import com.habitparty.application.usecases.reward.UpdateRewardCommand;
import com.habitparty.application.usecases.reward.UpdateRewardGroupCommand;
import com.habitparty.application.usecases.reward.UpdateRewardGroupUseCase;
import com.habitparty.application.usecases.reward.UpdateRewardUseCase;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class RewardController implements RewardApi {
  private final CheckRewardGroupHasHistoryUseCase checkRewardGroupHasHistoryUseCase;
  private final CheckRewardHasHistoryUseCase checkRewardHasHistoryUseCase;
  private final CreateRewardUseCase createRewardUseCase;
  private final DeleteRewardGroupUseCase deleteRewardGroupUseCase;
  private final DeleteRewardUseCase deleteRewardUseCase;
  private final ListUserRewardsUseCase listUserRewardsUseCase;
  private final PayDebtPartialUseCase payDebtPartialUseCase;
  private final ReorderRewardUseCase reorderRewardUseCase;
  private final RedeemRewardUseCase redeemRewardUseCase;
  private final UpdateRewardGroupUseCase updateRewardGroupUseCase;
  private final UpdateRewardUseCase updateRewardUseCase;
  private final RewardQueueUseCase rewardQueueUseCase;
  private final SetRewardGoalUseCase setRewardGoalUseCase;
  private final UserTimeResolver userTimeResolver;

  @Override
  public ResponseEntity<RewardResponseDTO> setRewardGoal(
      UUID rewardId,
      UUID userId) {
    Reward updatedReward = setRewardGoalUseCase.setGoal(rewardId, userId);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    return ResponseEntity.ok(toRewardResponseDto(updatedReward, userId, null, userZone));
  }

  @Override
  public ResponseEntity<Void> clearRewardGoal(UUID userId) {
    setRewardGoalUseCase.clearGoal(userId);
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> redeemReward(
      UUID rewardId,
      UUID userId) {
    redeemRewardUseCase.execute(rewardId, userId);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<DebtPaymentResponseDTO> payDebtPartial(
      UUID rewardId,
      PayDebtPartialDTO requestDTO,
      UUID userId) {
    var result = payDebtPartialUseCase.execute(
        rewardId,
        requestDTO.amount(),
        Boolean.TRUE.equals(requestDTO.payFull()),
        requestDTO.expectedMaxAmount(),
        userId);

    return ResponseEntity.ok(DebtPaymentResponseDTO.fromResult(result));
  }

  @Override
  public ResponseEntity<RewardResponseDTO> createReward(
      CreateRewardDTO requestDTO,
      UUID userId) {
    var command = new CreateRewardCommand(
        requestDTO.name(),
        requestDTO.icon(),
        requestDTO.description(),
        requestDTO.price(),
        requestDTO.category(),
        requestDTO.tags(),
        requestDTO.type(),
        requestDTO.packageLevel(),
        requestDTO.baseDurationMinutes(),
        requestDTO.lootItems() != null
            ? requestDTO.lootItems().stream()
                .map(com.habitparty.adapters.in.web.dtos.request.MysteryBoxLootItemRequestDTO::toDomain)
                .toList()
            : null,
        requestDTO.debtReferenceProfile(),
        requestDTO.hardcoreModeEnabled()
    );
    Reward createdReward = createRewardUseCase.execute(command, userId);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate userToday = createdReward.isDebt()
        ? LocalDate.now(userTimeResolver.clock().withZone(userZone))
        : null;

    return ResponseEntity.status(HttpStatus.CREATED)
        .body(toRewardResponseDto(createdReward, userId, userToday, userZone));
  }

  @Override
  public ResponseEntity<RewardHistoryStatusResponseDTO> checkRewardHasHistory(
      UUID rewardId,
      UUID userId) {
    boolean hasHistory = checkRewardHasHistoryUseCase.execute(rewardId, userId);

    return ResponseEntity.ok(new RewardHistoryStatusResponseDTO(hasHistory));
  }

  @Override
  public ResponseEntity<RewardHistoryStatusResponseDTO> checkRewardGroupHasHistory(
      List<UUID> ids,
      UUID userId) {
    boolean hasHistory = checkRewardGroupHasHistoryUseCase.execute(ids, userId);

    return ResponseEntity.ok(new RewardHistoryStatusResponseDTO(hasHistory));
  }

  @Override
  public ResponseEntity<Void> deleteReward(
      UUID id,
      boolean deleteHistory,
      UUID userId) {
    deleteRewardUseCase.execute(id, userId, deleteHistory);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> deleteRewardGroup(
      List<UUID> ids,
      boolean deleteHistory,
      UUID userId) {
    deleteRewardGroupUseCase.execute(ids, userId, deleteHistory);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> updateOrderIndex(
      List<UpdateRewardOrderDTO> newOrderList,
      UUID userId) {
    List<RewardOrderCommand> commands = newOrderList.stream()
        .map(dto -> new RewardOrderCommand(dto.id(), dto.newIndex()))
        .toList();
    reorderRewardUseCase.execute(userId, commands);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<List<RewardResponseDTO>> updateGroup(
      UpdateRewardGroupDTO dto,
      UUID userId) {
    List<UpdateRewardGroupCommand.VariantItem> variantItems = dto.variants().stream()
        .map(v -> new UpdateRewardGroupCommand.VariantItem(
            v.id(),
            v.name(),
            v.price(),
            v.packageLevel(),
            v.baseDurationMinutes()))
        .toList();

    var command = new UpdateRewardGroupCommand(
        dto.sourceRewardIds(),
        dto.baseName(),
        dto.icon(),
        dto.description(),
        dto.category(),
        dto.tags(),
        variantItems,
        dto.deleteRemovedHistory());

    ZoneId userZone = userTimeResolver.resolveZone(userId);
    List<Reward> updatedRewards = updateRewardGroupUseCase.execute(command, userId);
    Reward canonicalReward = !updatedRewards.isEmpty() && RewardQueueItem.supportsQueue(updatedRewards.get(0))
        ? updatedRewards.get(0)
        : null;
    List<RewardQueueItem> groupQueueItems = canonicalReward != null
        ? rewardQueueUseCase.listForReward(canonicalReward.getId(), userId)
        : List.of();
    List<RewardQueueItemResponseDTO> canonicalQueueDtos = !groupQueueItems.isEmpty()
        ? toNullableQueueDtoList(
            groupQueueItems,
            userZone,
            rewardQueueUseCase.getTrackedSecondsByItemIds(userId, groupQueueItems))
        : null;
    UUID canonicalId = canonicalReward != null ? canonicalReward.getId() : null;
    List<RewardResponseDTO> responseList = updatedRewards.stream()
        .map(reward -> RewardResponseDTO.fromDomain(
            reward,
            null,
            userZone,
            reward.getId().equals(canonicalId) ? canonicalQueueDtos : null))
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<RewardResponseDTO> update(
      UUID rewardId,
      UpdateRewardDTO dto,
      UUID userId) {
    var command = new UpdateRewardCommand(
        dto.name(),
        dto.icon(),
        dto.description(),
        dto.price(),
        dto.category(),
        dto.tags(),
        dto.type(),
        dto.packageLevel(),
        dto.baseDurationMinutes(),
        dto.lootItems() != null
            ? dto.lootItems().stream()
                .map(com.habitparty.adapters.in.web.dtos.request.MysteryBoxLootItemRequestDTO::toDomain)
                .toList()
            : null,
        dto.debtReferenceProfile(),
        dto.hardcoreModeEnabled()
    );
    Reward updatedReward = updateRewardUseCase.execute(rewardId, command, userId);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate userToday = updatedReward.isDebt()
        ? LocalDate.now(userTimeResolver.clock().withZone(userZone))
        : null;
    return ResponseEntity.ok(toRewardResponseDto(updatedReward, userId, userToday, userZone));
  }

  @Override
  public ResponseEntity<List<RewardResponseDTO>> getRewardListByUserId(
      UUID userId) {
    List<Reward> rewards = listUserRewardsUseCase.execute(userId);
    boolean hasDebts = rewards.stream().anyMatch(Reward::isDebt);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    LocalDate userToday = hasDebts
        ? LocalDate.now(userTimeResolver.clock().withZone(userZone))
        : null;
    var queueByRewardId = rewardQueueUseCase.listByRewardIdForUser(userId, rewards);
    Map<UUID, Long> trackedById = queueByRewardId.isEmpty()
        ? Map.of()
        : rewardQueueUseCase.getTrackedSecondsByUserId(userId);

    List<RewardResponseDTO> responseList = rewards.stream()
        .map(reward -> RewardResponseDTO.fromDomain(
            reward,
            userToday,
            userZone,
            toNullableQueueDtoList(queueByRewardId.get(reward.getId()), userZone, trackedById)))
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<List<RewardQueueItemResponseDTO>> getRewardQueue(
      UUID rewardId,
      UUID userId) {
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    List<RewardQueueItem> items = rewardQueueUseCase.listForReward(rewardId, userId);
    Map<UUID, Long> trackedById = rewardQueueUseCase.getTrackedSecondsByItemIds(userId, items);
    return ResponseEntity.ok(toQueueDtoList(items, userZone, trackedById));
  }

  @Override
  public ResponseEntity<RewardQueueItemResponseDTO> addRewardQueueItem(
      UUID rewardId,
      RewardQueueItemRequestDTO dto,
      UUID userId) {
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var created = rewardQueueUseCase.addItem(
        rewardId,
        dto != null ? dto.title() : null,
        dto != null ? dto.url() : null,
        dto != null ? dto.trackTime() : null,
        userId);
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(RewardQueueItemResponseDTO.fromDomain(created, userZone, 0L));
  }

  @Override
  public ResponseEntity<List<RewardQueueItemResponseDTO>> addRewardQueueItemsBatch(
      UUID rewardId,
      RewardQueueBatchRequestDTO dto,
      UUID userId) {
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    List<RewardQueueUseCase.QueueItemDraft> drafts = dto != null && dto.items() != null
        ? dto.items().stream()
            .map(item -> new RewardQueueUseCase.QueueItemDraft(item.title(), item.url(), item.trackTime()))
            .toList()
        : List.of();
    var created = rewardQueueUseCase.addItemsBatch(rewardId, drafts, userId);
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(toQueueDtoList(created, userZone, Map.of()));
  }

  @Override
  public ResponseEntity<RewardQueueItemResponseDTO> updateRewardQueueItem(
      UUID queueItemId,
      RewardQueueItemRequestDTO dto,
      UUID userId) {
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var updated = rewardQueueUseCase.updateItem(
        queueItemId,
        dto != null ? dto.title() : null,
        dto != null ? dto.url() : null,
        dto != null ? dto.completed() : null,
        dto != null ? dto.trackTime() : null,
        userId);
    long trackedSeconds = rewardQueueUseCase.getTrackedSecondsByItemIds(userId, List.of(updated))
        .getOrDefault(updated.getId(), 0L);
    return ResponseEntity.ok(RewardQueueItemResponseDTO.fromDomain(updated, userZone, trackedSeconds));
  }

  @Override
  public ResponseEntity<Void> deleteRewardQueueItem(
      UUID queueItemId,
      UUID userId) {
    rewardQueueUseCase.deleteItem(queueItemId, userId);
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<List<RewardQueueItemResponseDTO>> reorderRewardQueue(
      UUID rewardId,
      ReorderRewardQueueDTO dto,
      UUID userId) {
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var reordered = rewardQueueUseCase.reorderItems(rewardId, dto != null ? dto.orderedIds() : List.of(), userId);
    Map<UUID, Long> trackedById = rewardQueueUseCase.getTrackedSecondsByItemIds(userId, reordered);
    return ResponseEntity.ok(toQueueDtoList(reordered, userZone, trackedById));
  }

  @Override
  public ResponseEntity<Void> clearCompletedRewardQueue(
      UUID rewardId,
      boolean keepTracked,
      UUID userId) {
    rewardQueueUseCase.clearCompleted(rewardId, userId, keepTracked);
    return ResponseEntity.noContent().build();
  }

  private RewardResponseDTO toRewardResponseDto(
      Reward reward,
      UUID userId,
      LocalDate userToday,
      ZoneId userZone) {
    List<RewardQueueItem> queueItems = RewardQueueItem.supportsQueue(reward)
        ? rewardQueueUseCase.listForReward(reward.getId(), userId)
        : List.of();
    List<RewardQueueItemResponseDTO> queueDtos = !queueItems.isEmpty()
        ? toNullableQueueDtoList(
            queueItems,
            userZone,
            rewardQueueUseCase.getTrackedSecondsByItemIds(userId, queueItems))
        : null;
    return RewardResponseDTO.fromDomain(reward, userToday, userZone, queueDtos);
  }

  private List<RewardQueueItemResponseDTO> toNullableQueueDtoList(
      List<RewardQueueItem> queueList,
      ZoneId userZone,
      Map<UUID, Long> trackedById) {
    if (queueList == null || queueList.isEmpty()) {
      return null;
    }
    return toQueueDtoList(queueList, userZone, trackedById);
  }

  private List<RewardQueueItemResponseDTO> toQueueDtoList(
      List<RewardQueueItem> queueList,
      ZoneId userZone,
      Map<UUID, Long> trackedById) {
    if (queueList == null || queueList.isEmpty()) {
      return List.of();
    }
    Map<UUID, Long> safeTracked = trackedById != null ? trackedById : Map.of();
    return queueList.stream()
        .map(item -> RewardQueueItemResponseDTO.fromDomain(
            item,
            userZone,
            safeTracked.getOrDefault(item.getId(), 0L)))
        .toList();
  }
}
