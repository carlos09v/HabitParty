package com.habitparty.adapters.in.web;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.RewardApi;
import com.habitparty.adapters.in.web.dtos.request.CreateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.PayDebtPartialDTO;
import com.habitparty.adapters.in.web.dtos.request.ReorderRewardQueueDTO;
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
import com.habitparty.application.usecases.reward.UpdateRewardCommand;
import com.habitparty.application.usecases.reward.UpdateRewardGroupCommand;
import com.habitparty.application.usecases.reward.UpdateRewardGroupUseCase;
import com.habitparty.application.usecases.reward.UpdateRewardUseCase;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.infrastructure.security.AuthenticatedUser;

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
  private final UserTimeResolver userTimeResolver;

  @Override
  public ResponseEntity<Void> redeemReward(
      UUID rewardId,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    redeemRewardUseCase.execute(rewardId, userId);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<DebtPaymentResponseDTO> payDebtPartial(
      UUID rewardId,
      PayDebtPartialDTO requestDTO,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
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
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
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
        requestDTO.lootItems(),
        requestDTO.debtReferenceProfile(),
        requestDTO.hardcoreModeEnabled()
    );
    Reward createdReward = createRewardUseCase.execute(command, userId);
    LocalDate userToday = createdReward.isDebt() ? userTimeResolver.resolveDate(userId) : null;
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    List<RewardQueueItemResponseDTO> queueDtos = RewardQueueItem.supportsQueue(createdReward)
        ? toNullableQueueDtoList(rewardQueueUseCase.listForReward(createdReward.getId(), userId), userZone)
        : null;

    return ResponseEntity.status(HttpStatus.CREATED)
        .body(RewardResponseDTO.fromDomain(createdReward, userToday, userZone, queueDtos));
  }

  @Override
  public ResponseEntity<RewardHistoryStatusResponseDTO> checkRewardHasHistory(
      UUID rewardId,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    boolean hasHistory = checkRewardHasHistoryUseCase.execute(rewardId, userId);

    return ResponseEntity.ok(new RewardHistoryStatusResponseDTO(hasHistory));
  }

  @Override
  public ResponseEntity<RewardHistoryStatusResponseDTO> checkRewardGroupHasHistory(
      List<UUID> ids,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    boolean hasHistory = checkRewardGroupHasHistoryUseCase.execute(ids, userId);

    return ResponseEntity.ok(new RewardHistoryStatusResponseDTO(hasHistory));
  }

  @Override
  public ResponseEntity<Void> deleteReward(
      UUID id,
      boolean deleteHistory,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    deleteRewardUseCase.execute(id, userId, deleteHistory);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> deleteRewardGroup(
      List<UUID> ids,
      boolean deleteHistory,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    deleteRewardGroupUseCase.execute(ids, userId, deleteHistory);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<Void> updateOrderIndex(
      List<UpdateRewardOrderDTO> newOrderList,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    List<RewardOrderCommand> commands = newOrderList.stream()
        .map(dto -> new RewardOrderCommand(dto.id(), dto.newIndex()))
        .toList();
    reorderRewardUseCase.execute(userId, commands);

    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<List<RewardResponseDTO>> updateGroup(
      UpdateRewardGroupDTO dto,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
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
    var queueByRewardId = rewardQueueUseCase.listByRewardIdForUser(userId, updatedRewards);
    List<RewardResponseDTO> responseList = updatedRewards.stream()
        .map(reward -> RewardResponseDTO.fromDomain(
            reward,
            null,
            userZone,
            toNullableQueueDtoList(queueByRewardId.get(reward.getId()), userZone)))
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<RewardResponseDTO> update(
      UUID rewardId,
      UpdateRewardDTO dto,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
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
        dto.lootItems(),
        dto.debtReferenceProfile(),
        dto.hardcoreModeEnabled()
    );
    Reward updatedReward = updateRewardUseCase.execute(rewardId, command, userId);
    LocalDate userToday = updatedReward.isDebt() ? userTimeResolver.resolveDate(userId) : null;
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    List<RewardQueueItemResponseDTO> queueDtos = RewardQueueItem.supportsQueue(updatedReward)
        ? toNullableQueueDtoList(rewardQueueUseCase.listForReward(updatedReward.getId(), userId), userZone)
        : null;
    return ResponseEntity.ok(RewardResponseDTO.fromDomain(updatedReward, userToday, userZone, queueDtos));
  }

  @Override
  public ResponseEntity<List<RewardResponseDTO>> getRewardListByUserId(
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    List<Reward> rewards = listUserRewardsUseCase.execute(userId);
    boolean hasDebts = rewards.stream().anyMatch(Reward::isDebt);
    LocalDate userToday = hasDebts ? userTimeResolver.resolveDate(userId) : null;
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var queueByRewardId = rewardQueueUseCase.listByRewardIdForUser(userId, rewards);

    List<RewardResponseDTO> responseList = rewards.stream()
        .map(reward -> RewardResponseDTO.fromDomain(
            reward,
            userToday,
            userZone,
            toNullableQueueDtoList(queueByRewardId.get(reward.getId()), userZone)))
        .toList();

    return ResponseEntity.ok(responseList);
  }

  @Override
  public ResponseEntity<List<RewardQueueItemResponseDTO>> getRewardQueue(
      UUID rewardId,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    return ResponseEntity.ok(toQueueDtoList(rewardQueueUseCase.listForReward(rewardId, userId), userZone));
  }

  @Override
  public ResponseEntity<RewardQueueItemResponseDTO> addRewardQueueItem(
      UUID rewardId,
      RewardQueueItemRequestDTO dto,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var created = rewardQueueUseCase.addItem(
        rewardId,
        dto != null ? dto.title() : null,
        dto != null ? dto.url() : null,
        userId);
    return ResponseEntity.status(HttpStatus.CREATED)
        .body(RewardQueueItemResponseDTO.fromDomain(created, userZone));
  }

  @Override
  public ResponseEntity<RewardQueueItemResponseDTO> updateRewardQueueItem(
      UUID queueItemId,
      RewardQueueItemRequestDTO dto,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var updated = rewardQueueUseCase.updateItem(
        queueItemId,
        dto != null ? dto.title() : null,
        dto != null ? dto.url() : null,
        dto != null ? dto.completed() : null,
        userId);
    return ResponseEntity.ok(RewardQueueItemResponseDTO.fromDomain(updated, userZone));
  }

  @Override
  public ResponseEntity<Void> deleteRewardQueueItem(
      UUID queueItemId,
      AuthenticatedUser usuarioLogado) {
    rewardQueueUseCase.deleteItem(queueItemId, usuarioLogado.id());
    return ResponseEntity.noContent().build();
  }

  @Override
  public ResponseEntity<List<RewardQueueItemResponseDTO>> reorderRewardQueue(
      UUID rewardId,
      ReorderRewardQueueDTO dto,
      AuthenticatedUser usuarioLogado) {
    UUID userId = usuarioLogado.id();
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    var reordered = rewardQueueUseCase.reorderItems(rewardId, dto != null ? dto.orderedIds() : List.of(), userId);
    return ResponseEntity.ok(toQueueDtoList(reordered, userZone));
  }

  @Override
  public ResponseEntity<Void> clearCompletedRewardQueue(
      UUID rewardId,
      AuthenticatedUser usuarioLogado) {
    rewardQueueUseCase.clearCompleted(rewardId, usuarioLogado.id());
    return ResponseEntity.noContent().build();
  }

  private List<RewardQueueItemResponseDTO> toNullableQueueDtoList(
      List<RewardQueueItem> queueList,
      ZoneId userZone) {
    if (queueList == null || queueList.isEmpty()) {
      return null;
    }
    return toQueueDtoList(queueList, userZone);
  }

  private List<RewardQueueItemResponseDTO> toQueueDtoList(
      List<RewardQueueItem> queueList,
      ZoneId userZone) {
    if (queueList == null || queueList.isEmpty()) {
      return List.of();
    }
    return queueList.stream()
        .map(item -> RewardQueueItemResponseDTO.fromDomain(item, userZone))
        .toList();
  }
}
