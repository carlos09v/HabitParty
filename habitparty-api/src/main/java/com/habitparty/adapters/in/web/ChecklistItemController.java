package com.habitparty.adapters.in.web;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.ChecklistItemApi;
import com.habitparty.adapters.in.web.dtos.request.CreateChecklistItemDTO;
import com.habitparty.adapters.in.web.dtos.response.ChecklistItemResponseDTO;
import com.habitparty.application.usecases.task.checklistItem.AddChecklistItemUseCase;
import com.habitparty.application.usecases.task.checklistItem.DeleteChecklistItemUseCase;
import com.habitparty.application.usecases.task.checklistItem.ToggleChecklistItemUseCase;
import com.habitparty.application.usecases.task.checklistItem.UpdateChecklistItemUseCase;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class ChecklistItemController implements ChecklistItemApi {
  private final AddChecklistItemUseCase addChecklistItemUseCase;
  private final UpdateChecklistItemUseCase updateChecklistItemUseCase;
  private final DeleteChecklistItemUseCase deleteChecklistItemUseCase;
  private final ToggleChecklistItemUseCase toggleChecklistItemUseCase;

  @Override
  public ResponseEntity<ChecklistItemResponseDTO> addItem(
      UUID taskId,
      UUID userId,
      CreateChecklistItemDTO dto) {
    var item = addChecklistItemUseCase.execute(taskId, userId, dto.name());
    return ResponseEntity.status(HttpStatus.CREATED).body(ChecklistItemResponseDTO.fromDomain(item));
  }

  @Override
  public ResponseEntity<ChecklistItemResponseDTO> updateItem(
      UUID itemId,
      UUID userId,
      CreateChecklistItemDTO dto) {
    var item = updateChecklistItemUseCase.execute(itemId, userId, dto.name());
    return ResponseEntity.ok(ChecklistItemResponseDTO.fromDomain(item));
  }

  @Override
  public ResponseEntity<ChecklistItemResponseDTO> toggleItem(
      UUID itemId,
      UUID userId) {
    var item = toggleChecklistItemUseCase.execute(itemId, userId);
    return ResponseEntity.ok(ChecklistItemResponseDTO.fromDomain(item));
  }

  @Override
  public ResponseEntity<Void> deleteItem(
      UUID itemId,
      UUID userId) {

    deleteChecklistItemUseCase.execute(itemId, userId);
    return ResponseEntity.noContent().build();
  }
}
