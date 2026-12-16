package com.habitparty.adapters.in.web;

import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.InventoryItemApi;
import com.habitparty.adapters.in.web.dtos.request.ConsumeInventoryItemRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.SelectInventoryQueueItemDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateInventoryOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusRecordResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.InventoryItemResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.InventoryPastPageResponseDTO;
import com.habitparty.application.usecases.inventory.ConsumeInventoryItemUseCase;
import com.habitparty.application.usecases.inventory.DiscardInventoryItemUseCase;
import com.habitparty.application.usecases.inventory.InventoryItemOrderCommand;
import com.habitparty.application.usecases.inventory.ListUserInventoryUseCase;
import com.habitparty.application.usecases.inventory.OpenMysteryBoxUseCase;
import com.habitparty.application.usecases.inventory.ReorderInventoryItemUseCase;
import com.habitparty.application.usecases.inventory.ReturnItemToBagUseCase;
import com.habitparty.application.usecases.inventory.SelectInventoryQueueItemUseCase;
import com.habitparty.application.usecases.inventory.SendItemToFocusUseCase;
import com.habitparty.application.usecases.user.UserTimeResolver;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.infrastructure.security.AuthenticatedUser;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class InventoryItemController implements InventoryItemApi {
    private final ListUserInventoryUseCase listUseCase;
    private final ReorderInventoryItemUseCase reorderUseCase;
    private final ConsumeInventoryItemUseCase consumeUseCase;
    private final DiscardInventoryItemUseCase discardUseCase;
    private final SendItemToFocusUseCase sendItemFocusUseCase;
    private final ReturnItemToBagUseCase returnItemBagUseCase;
    private final OpenMysteryBoxUseCase openMysteryBoxUseCase;
    private final SelectInventoryQueueItemUseCase selectInventoryQueueItemUseCase;
    private final UserTimeResolver userTimeResolver;

    @Override
    public ResponseEntity<List<InventoryItemResponseDTO>> getMyInventory(
            String status,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        List<InventoryItem> domainList = listUseCase.execute(userId, status);
        boolean hasResolvedAt = domainList.stream().anyMatch(item -> item.getResolvedAt().isPresent());
        ZoneId userZone = hasResolvedAt ? userTimeResolver.resolveZone(userId) : null;

        List<InventoryItemResponseDTO> response = domainList.stream()
                .map(item -> InventoryItemResponseDTO.fromDomain(item, userZone))
                .toList();

        return ResponseEntity.ok(response);
    }

    @Override
    public ResponseEntity<InventoryPastPageResponseDTO> getMyPastInventory(
            String status,
            String search,
            int page,
            int size,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        ZoneId userZone = userTimeResolver.resolveZone(userId);
        var pastPage = listUseCase.executePastPage(userId, status, search, page, size);
        List<InventoryItemResponseDTO> items = pastPage.items().stream()
                .map(item -> InventoryItemResponseDTO.fromDomain(item, userZone))
                .toList();
        return ResponseEntity.ok(new InventoryPastPageResponseDTO(
                items,
                pastPage.page(),
                pastPage.size(),
                pastPage.totalElements(),
                pastPage.totalPages(),
                pastPage.consumedCount(),
                pastPage.discardedCount()));
    }

    @Override
    public ResponseEntity<Void> reorderInventory(
            List<UpdateInventoryOrderDTO> orderList,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        List<InventoryItemOrderCommand> commands = orderList.stream()
                .map(dto -> new InventoryItemOrderCommand(dto.itemId(), dto.newIndex()))
                .toList();
        reorderUseCase.execute(userId, commands);

        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> consumeItem(
            UUID itemId,
            ConsumeInventoryItemRequestDTO dto,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        consumeUseCase.execute(
                itemId,
                userId,
                dto != null ? dto.queueItemId() : null,
                dto != null && Boolean.TRUE.equals(dto.clearQueueItem()),
                dto != null && Boolean.TRUE.equals(dto.markQueueItemCompleted()),
                dto != null ? dto.customNote() : null);

        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<FocusRecordResponseDTO> useInventoryItemNow(
            UUID itemId,
            ConsumeInventoryItemRequestDTO dto,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        FocusRecord record = consumeUseCase.executeUseNow(
                itemId,
                userId,
                dto != null ? dto.queueItemId() : null,
                dto != null && Boolean.TRUE.equals(dto.clearQueueItem()),
                dto != null && Boolean.TRUE.equals(dto.markQueueItemCompleted()),
                dto != null ? dto.customNote() : null);
        ZoneId userZone = userTimeResolver.resolveZone(userId);

        return ResponseEntity.ok(FocusRecordResponseDTO.fromDomain(record, userZone));
    }

    @Override
    public ResponseEntity<InventoryItemResponseDTO> selectQueueItem(
            UUID itemId,
            SelectInventoryQueueItemDTO dto,
            AuthenticatedUser usuarioLogado) {
        InventoryItem updated = selectInventoryQueueItemUseCase.execute(
                itemId,
                dto != null ? dto.queueItemId() : null,
                usuarioLogado.id());
        return ResponseEntity.ok(InventoryItemResponseDTO.fromDomain(updated));
    }

    @Override
    public ResponseEntity<Void> discardItem(
            UUID itemId,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        discardUseCase.execute(itemId, userId);

        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> sendToFocus(
            UUID itemId,
            AuthenticatedUser usuarioLogado) {
        sendItemFocusUseCase.execute(itemId, usuarioLogado.id());
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> returnToBackpack(
            UUID itemId,
            AuthenticatedUser usuarioLogado) {
        returnItemBagUseCase.execute(itemId, usuarioLogado.id());
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<InventoryItemResponseDTO> openMysteryBox(
            UUID itemId,
            AuthenticatedUser usuarioLogado) {
        UUID userId = usuarioLogado.id();
        OpenMysteryBoxUseCase.OpenMysteryBoxResult result = openMysteryBoxUseCase.executeWithDrop(itemId, userId);
        return ResponseEntity.ok(InventoryItemResponseDTO.fromDomain(
                result.item(),
                result.droppedArtifact(),
                result.droppedUserArtifact()));
    }
}