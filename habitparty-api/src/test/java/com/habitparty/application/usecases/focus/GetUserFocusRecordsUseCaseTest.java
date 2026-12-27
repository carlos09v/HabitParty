package com.habitparty.application.usecases.focus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;

import com.habitparty.adapters.in.web.dtos.response.FocusRecordResponseDTO;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class GetUserFocusRecordsUseCaseTest {

  @Mock
  private FocusRecordRepository focusRecordPort;

  @Mock
  private InventoryItemRepository inventoryItemPort;

  @InjectMocks
  private GetUserFocusRecordsUseCase useCase;

  private UUID userId;

  @BeforeEach
  void setUp() {
    userId = UUID.randomUUID();
  }

  @Test
  @DisplayName("Deve enriquecer registros de inventário (inclusive CONSUMED e DISCARDED) em lote sem alterar registros produtivos")
  void shouldEnrichInventoryRecordsIncludingConsumedAndDiscardedInSingleBatch() {
    UUID activityId = UUID.randomUUID();
    UUID consumedItemId = UUID.randomUUID();
    UUID discardedItemId = UUID.randomUUID();

    FocusRecord productiveRecord = new FocusRecord(
        UUID.randomUUID(),
        userId,
        activityId,
        null,
        "Estudo",
        LocalDateTime.of(2026, 10, 16, 9, 0),
        LocalDateTime.of(2026, 10, 16, 9, 30),
        FocusRecordType.POMO,
        1,
        8,
        new BigDecimal("0.50"));

    FocusRecord consumedItemRecord = new FocusRecord(
        UUID.randomUUID(),
        userId,
        null,
        consumedItemId,
        "Zelda",
        LocalDateTime.of(2026, 10, 16, 11, 0),
        LocalDateTime.of(2026, 10, 16, 11, 30),
        FocusRecordType.STOPWATCH,
        null);

    FocusRecord discardedItemRecord = new FocusRecord(
        UUID.randomUUID(),
        userId,
        null,
        discardedItemId,
        null,
        LocalDateTime.of(2026, 10, 16, 12, 0),
        LocalDateTime.of(2026, 10, 16, 12, 15),
        FocusRecordType.STOPWATCH,
        null);

    InventoryItem consumedItem = new InventoryItem(
        consumedItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.CONSUMED,
        0,
        "gamepad",
        null,
        0,
        LocalDateTime.of(2026, 10, 15, 10, 0));

    InventoryItem discardedItem = new InventoryItem(
        discardedItemId,
        userId,
        UUID.randomUUID(),
        "Assistir Série",
        new BigDecimal("5.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.DISCARDED,
        1,
        "tv",
        null,
        900,
        LocalDateTime.of(2026, 10, 15, 10, 0));

    when(focusRecordPort.findAllByUserId(userId, 0, 20))
        .thenReturn(new PageImpl<>(List.of(productiveRecord, consumedItemRecord, discardedItemRecord)));
    when(inventoryItemPort.findAllByIds(List.of(consumedItemId, discardedItemId)))
        .thenReturn(List.of(consumedItem, discardedItem));

    Page<FocusRecord> result = useCase.execute(userId, 0, 20);

    assertEquals(3, result.getContent().size());

    FocusRecord first = result.getContent().get(0);
    assertEquals(Optional.empty(), first.getInventoryItemName());
    assertEquals(Optional.empty(), first.getInventoryItemStatus());

    FocusRecord second = result.getContent().get(1);
    assertEquals(Optional.of("Jogar Videogame"), second.getInventoryItemName());
    assertEquals(Optional.of("gamepad"), second.getInventoryItemIcon());
    assertEquals(Optional.of(InventoryItemStatus.CONSUMED), second.getInventoryItemStatus());

    FocusRecordResponseDTO secondDto = FocusRecordResponseDTO.fromDomain(second);
    assertEquals("Jogar Videogame", secondDto.inventoryItemName());
    assertEquals("gamepad", secondDto.inventoryItemIcon());
    assertEquals(InventoryItemStatus.CONSUMED, secondDto.inventoryItemStatus());

    FocusRecord third = result.getContent().get(2);
    assertEquals(Optional.of("Assistir Série"), third.getInventoryItemName());
    assertEquals(Optional.of("tv"), third.getInventoryItemIcon());
    assertEquals(Optional.of(InventoryItemStatus.DISCARDED), third.getInventoryItemStatus());

    FocusRecordResponseDTO firstDto = FocusRecordResponseDTO.fromDomain(first);
    assertNull(firstDto.inventoryItemName());
    assertNull(firstDto.inventoryItemIcon());
    assertNull(firstDto.inventoryItemStatus());
  }

  @Test
  @DisplayName("Não deve consultar inventário quando a página só contiver sessões produtivas")
  void shouldSkipInventoryBatchQueryWhenPageHasOnlyProductiveRecords() {
    FocusRecord productiveRecord = new FocusRecord(
        UUID.randomUUID(),
        userId,
        UUID.randomUUID(),
        null,
        null,
        LocalDateTime.of(2026, 10, 16, 9, 0),
        LocalDateTime.of(2026, 10, 16, 9, 25),
        FocusRecordType.POMO,
        1);

    when(focusRecordPort.findAllProductiveByUserId(userId, 0, 20))
        .thenReturn(new PageImpl<>(List.of(productiveRecord)));

    Page<FocusRecord> result = useCase.execute(userId, 0, 20, "PRODUCTIVE");

    assertEquals(1, result.getContent().size());
    verify(focusRecordPort).findAllProductiveByUserId(userId, 0, 20);
    verify(inventoryItemPort, never()).findAllByIds(any());
  }

  @Test
  @DisplayName("Deve consultar apenas registros de inventário quando scope=INVENTORY")
  void shouldQueryOnlyInventoryRecordsWhenScopeIsInventory() {
    UUID itemId = UUID.randomUUID();
    FocusRecord itemRecord = new FocusRecord(
        UUID.randomUUID(),
        userId,
        null,
        itemId,
        null,
        LocalDateTime.of(2026, 10, 16, 14, 0),
        LocalDateTime.of(2026, 10, 16, 14, 20),
        FocusRecordType.STOPWATCH,
        null);

    InventoryItem item = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Pausa Café",
        new BigDecimal("2.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "coffee",
        null,
        600,
        LocalDateTime.of(2026, 10, 16, 13, 0));

    when(focusRecordPort.findAllInventoryByUserId(userId, 0, 20))
        .thenReturn(new PageImpl<>(List.of(itemRecord)));
    when(inventoryItemPort.findAllByIds(List.of(itemId)))
        .thenReturn(List.of(item));

    Page<FocusRecord> result = useCase.execute(userId, 0, 20, "inventory");

    assertEquals(1, result.getContent().size());
    assertEquals(Optional.of("Pausa Café"), result.getContent().get(0).getInventoryItemName());
    assertEquals(Optional.of(InventoryItemStatus.IN_FOCUS), result.getContent().get(0).getInventoryItemStatus());
    verify(focusRecordPort).findAllInventoryByUserId(userId, 0, 20);
  }

  @Test
  @DisplayName("Deve rejeitar escopo inválido com DomainValidationException")
  void shouldRejectInvalidScope() {
    assertThrows(DomainValidationException.class, () -> useCase.execute(userId, 0, 20, "INVALID"));
  }

  @Test
  @DisplayName("Deve consultar registros filtrados por data no fuso do usuário e enriquecer inventário")
  void shouldQueryRecordsByDateAndEnrichInventoryMetadata() {
    LocalDate targetDate = LocalDate.of(2026, 10, 16);
    ZoneId userZone = ZoneId.of("America/Sao_Paulo");
    UUID itemId = UUID.randomUUID();

    FocusRecord itemRecord = new FocusRecord(
        UUID.randomUUID(),
        userId,
        null,
        itemId,
        "Descanso",
        LocalDateTime.of(2026, 10, 16, 20, 0),
        LocalDateTime.of(2026, 10, 16, 20, 30),
        FocusRecordType.STOPWATCH,
        null);

    InventoryItem item = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Filme",
        new BigDecimal("5.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.CONSUMED,
        0,
        "film",
        null,
        0,
        LocalDateTime.of(2026, 10, 15, 10, 0));

    when(focusRecordPort.findAllByUserIdOnDate(userId, targetDate, userZone, "ALL", null, 0, 100))
        .thenReturn(new PageImpl<>(List.of(itemRecord)));
    when(inventoryItemPort.findAllByIds(List.of(itemId)))
        .thenReturn(List.of(item));

    Page<FocusRecord> result = useCase.execute(userId, 0, 100, null, targetDate, null, userZone);

    assertEquals(1, result.getContent().size());
    assertEquals(Optional.of("Filme"), result.getContent().get(0).getInventoryItemName());
    verify(focusRecordPort).findAllByUserIdOnDate(userId, targetDate, userZone, "ALL", null, 0, 100);
  }

  @Test
  @DisplayName("Deve retornar página vazia quando activityId for combinado com scope=INVENTORY")
  void shouldReturnEmptyPageWhenActivityCombinedWithInventoryScope() {
    LocalDate targetDate = LocalDate.of(2026, 10, 16);
    ZoneId userZone = ZoneId.of("America/Sao_Paulo");
    UUID activityId = UUID.randomUUID();

    Page<FocusRecord> result = useCase.execute(userId, 0, 50, "INVENTORY", targetDate, activityId, userZone);

    assertEquals(0, result.getContent().size());
    verify(focusRecordPort, never()).findAllByUserIdOnDate(any(), any(), any(), any(), any(), anyInt(), anyInt());
    verify(inventoryItemPort, never()).findAllByIds(any());
  }

  @Test
  @DisplayName("Deve filtrar registros por queueItemId com e sem data e retornar vazio para scope=PRODUCTIVE ou activityId")
  void shouldFilterByQueueItemIdAndReturnEmptyOnIncompatibleFilters() {
    UUID queueItemId = UUID.randomUUID();
    UUID itemId = UUID.randomUUID();
    ZoneId userZone = ZoneId.of("America/Sao_Paulo");
    LocalDate targetDate = LocalDate.of(2026, 12, 20);

    FocusRecord record = new FocusRecord(
        UUID.randomUUID(), userId, null, itemId, "Hollow Knight",
        LocalDateTime.of(2026, 12, 20, 14, 0), LocalDateTime.of(2026, 12, 20, 14, 45),
        FocusRecordType.STOPWATCH, null);

    when(focusRecordPort.findAllByUserIdAndQueueItemId(userId, queueItemId, 0, 20))
        .thenReturn(new PageImpl<>(List.of(record)));
    when(focusRecordPort.findAllByUserIdAndQueueItemIdOnDate(userId, targetDate, userZone, queueItemId, 0, 20))
        .thenReturn(new PageImpl<>(List.of(record)));
    when(inventoryItemPort.findAllByIds(List.of(itemId))).thenReturn(List.of());

    Page<FocusRecord> withoutDate = useCase.execute(userId, 0, 20, "INVENTORY", null, null, queueItemId, userZone);
    assertEquals(1, withoutDate.getContent().size());
    verify(focusRecordPort).findAllByUserIdAndQueueItemId(userId, queueItemId, 0, 20);

    Page<FocusRecord> withDate = useCase.execute(userId, 0, 20, "INVENTORY", targetDate, null, queueItemId, userZone);
    assertEquals(1, withDate.getContent().size());
    verify(focusRecordPort).findAllByUserIdAndQueueItemIdOnDate(userId, targetDate, userZone, queueItemId, 0, 20);

    Page<FocusRecord> productiveEmpty = useCase.execute(userId, 0, 20, "PRODUCTIVE", null, null, queueItemId, userZone);
    assertEquals(0, productiveEmpty.getContent().size());

    Page<FocusRecord> activityEmpty = useCase.execute(userId, 0, 20, "INVENTORY", null, UUID.randomUUID(), queueItemId, userZone);
    assertEquals(0, activityEmpty.getContent().size());
  }
}
