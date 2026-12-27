package com.habitparty.adapters.in.web;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

import com.habitparty.adapters.in.web.api.FocusRecordApi;
import com.habitparty.adapters.in.web.dtos.request.CreateFocusRecordDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateFocusRecordDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusRecordResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusSummaryResponseDTO;
import com.habitparty.application.usecases.focus.CreateFocusRecordCommand;
import com.habitparty.application.usecases.focus.CreateFocusRecordUseCase;
import com.habitparty.application.usecases.focus.DeleteFocusRecordUseCase;
import com.habitparty.application.usecases.focus.GetFocusRecordsByActivityUseCase;
import com.habitparty.application.usecases.focus.GetFocusRecordsByTaskUseCase;
import com.habitparty.application.usecases.focus.GetFocusSummaryUseCase;
import com.habitparty.application.usecases.focus.GetUserFocusRecordsUseCase;
import com.habitparty.application.usecases.focus.UpdateFocusRecordCommand;
import com.habitparty.application.usecases.focus.UpdateFocusRecordUseCase;
import com.habitparty.application.usecases.user.UserTimeResolver;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class FocusRecordController implements FocusRecordApi {
  private final CreateFocusRecordUseCase createUseCase;
  private final UpdateFocusRecordUseCase updateUseCase;
  private final DeleteFocusRecordUseCase deleteUseCase;
  private final GetFocusRecordsByActivityUseCase getByActivityUseCase;
  private final GetFocusRecordsByTaskUseCase getByTaskUseCase;
  private final GetUserFocusRecordsUseCase getUserRecordsUseCase;
  private final GetFocusSummaryUseCase getSummaryUseCase;
  private final UserTimeResolver userTimeResolver;

  @Override
  public ResponseEntity<FocusSummaryResponseDTO> getSummary(
      UUID activityId,
      UUID userId) {
    var result = getSummaryUseCase.execute(userId, activityId);
    return ResponseEntity.ok(FocusSummaryResponseDTO.fromResult(result));
  }

  @Override
  public ResponseEntity<Page<FocusRecordResponseDTO>> getMyRecords(
      int page,
      int size,
      String scope,
      LocalDate date,
      UUID activityId,
      UUID queueItemId,
      UUID userId) {

    ZoneId userZone = userTimeResolver.resolveZone(userId);
    Page<FocusRecordResponseDTO> response = getUserRecordsUseCase
        .execute(userId, page, size, scope, date, activityId, queueItemId, userZone)
        .map(record -> FocusRecordResponseDTO.fromDomain(record, userZone));
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<Page<FocusRecordResponseDTO>> getByActivity(
      UUID activityId,
      int page,
      UUID userId) {

    ZoneId userZone = userTimeResolver.resolveZone(userId);
    Page<FocusRecordResponseDTO> response = getByActivityUseCase.execute(userId, activityId, page)
        .map(record -> FocusRecordResponseDTO.fromDomain(record, userZone));
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<Page<FocusRecordResponseDTO>> getByTask(
      UUID taskId,
      int page,
      int size,
      UUID userId) {

    ZoneId userZone = userTimeResolver.resolveZone(userId);
    Page<FocusRecordResponseDTO> response = getByTaskUseCase.execute(userId, taskId, page, size)
        .map(record -> FocusRecordResponseDTO.fromDomain(record, userZone));
    return ResponseEntity.ok(response);
  }

  @Override
  public ResponseEntity<FocusRecordResponseDTO> create(
      CreateFocusRecordDTO request,
      UUID userId) {

    var command = new CreateFocusRecordCommand(
        request.focusActivityId(),
        request.inventoryItemId(),
        request.taskId(),
        request.notes(),
        request.startTime(),
        request.endTime(),
        request.recordType(),
        request.completedPomos(),
        request.pomoTargetMinutes(),
        Boolean.TRUE.equals(request.autoConsumeOnDepletion()),
        Boolean.TRUE.equals(request.anchorToServerTime())
    );
    var record = createUseCase.execute(userId, command);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    return ResponseEntity.status(HttpStatus.CREATED).body(FocusRecordResponseDTO.fromDomain(record, userZone));
  }

  @Override
  public ResponseEntity<FocusRecordResponseDTO> update(
      UUID recordId,
      UpdateFocusRecordDTO request,
      boolean confirmPartialReversal,
      UUID userId) {

    var command = new UpdateFocusRecordCommand(
        request.focusActivityId(),
        request.inventoryItemId(),
        request.taskId(),
        request.notes(),
        request.startTime(),
        request.endTime(),
        request.recordType(),
        request.completedPomos(),
        request.pomoTargetMinutes(),
        Boolean.TRUE.equals(request.autoConsumeOnDepletion()));
    var record = updateUseCase.execute(userId, recordId, command, confirmPartialReversal);
    ZoneId userZone = userTimeResolver.resolveZone(userId);
    return ResponseEntity.ok(FocusRecordResponseDTO.fromDomain(record, userZone));
  }

  @Override
  public ResponseEntity<Void> delete(
      UUID recordId,
      boolean deleteHistory,
      boolean confirmPartialReversal,
      UUID userId) {

    deleteUseCase.execute(userId, recordId, deleteHistory, confirmPartialReversal);
    return ResponseEntity.noContent().build();
  }
}
