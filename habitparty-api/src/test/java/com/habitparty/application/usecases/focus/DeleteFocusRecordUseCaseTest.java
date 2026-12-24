package com.habitparty.application.usecases.focus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserLevel;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.PartialReversalConfirmationRequiredException;

@ExtendWith(MockitoExtension.class)
class DeleteFocusRecordUseCaseTest {

  @Mock
  private FocusRecordRepository port;

  @Mock
  private InventoryItemRepository inventoryItemPort;

  @Mock
  private TransactionHistoryRepository transactionPort;

  @Mock
  private TaskRepository taskPort;

  @Mock
  private UserRepository userPort;

  @InjectMocks
  private DeleteFocusRecordUseCase useCase;

  private UUID userId;
  private UUID recordId;
  private UUID activityId;

  @BeforeEach
  void setUp() {
    useCase.setTaskPort(taskPort);
    useCase.setUserPort(userPort);
    userId = UUID.randomUUID();
    recordId = UUID.randomUUID();
    activityId = UUID.randomUUID();
  }

  private User createUser(int totalXp, BigDecimal currentCoins, BigDecimal totalGoldEarned) {
    User user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero Test",
        "herotest",
        "hero@habitparty.com",
        "pwd",
        currentCoins,
        totalGoldEarned,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        totalXp,
        0,
        0,
        LocalDateTime.now());
    user.getStats().recordFocusCompleted(30, 1);
    return user;
  }

  @Test
  @DisplayName("Deve exigir confirmação (409) ao excluir registro de foco sem saldo/XP suficientes e estornar com segurança quando confirmado")
  void shouldRevertXpAndCoinsSafelyWithinLevelFloorAndNonNegativeBalance() {
    // Usuário no nível APPRENTICE (minXp = 100) com 105 XP e 0.30 moedas (já gastou parte)
    User user = createUser(105, new BigDecimal("0.30"), new BigDecimal("2.00"));
    assertEquals(UserLevel.APPRENTICE, user.getCurrentLevel());

    FocusRecord record = new FocusRecord(
        recordId,
        userId,
        activityId,
        null,
        null,
        null,
        "Sessão errada",
        LocalDateTime.of(2026, 10, 16, 10, 0),
        LocalDateTime.of(2026, 10, 16, 10, 30),
        FocusRecordType.POMO,
        1,
        15,
        new BigDecimal("1.00"));

    when(port.findById(recordId)).thenReturn(Optional.of(record));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    // Sem confirmação explícita: lança 409 sem mutar saldo, XP, transações ou registro
    PartialReversalConfirmationRequiredException conflict = assertThrows(
        PartialReversalConfirmationRequiredException.class,
        () -> useCase.execute(userId, recordId, true));
    assertTrue(conflict.isInsufficientXp());
    assertTrue(conflict.isInsufficientCoins());
    assertEquals(15, conflict.getRequiredXp());
    assertEquals(5, conflict.getAvailableXp());
    assertEquals(10, conflict.getMissingXp());
    assertEquals(0, new BigDecimal("1.00").compareTo(conflict.getRequiredCoins()));
    assertEquals(0, new BigDecimal("0.30").compareTo(conflict.getAvailableCoins()));
    assertEquals(0, new BigDecimal("0.70").compareTo(conflict.getMissingCoins()));
    assertEquals(105, user.getTotalXp());
    assertEquals(0, new BigDecimal("0.30").compareTo(user.getCurrentCoins()));
    verify(userPort, never()).save(any());
    verify(transactionPort, never()).deleteAllByReferenceIdAndUserId(any(), any());
    verify(port, never()).deleteById(any());

    when(port.findMaxProductiveDurationMinutesExcludingRecord(userId, recordId)).thenReturn(0);

    // Com confirmação explícita: estorna respeitando piso do nível e saldo >= 0
    useCase.execute(userId, recordId, true, true);

    // XP não cai abaixo de 100 (piso do nível APPRENTICE)
    assertEquals(100, user.getTotalXp());
    assertEquals(UserLevel.APPRENTICE, user.getCurrentLevel());
    // Moedas não ficam negativas (0.30 - 1.00 -> 0) e totalGoldEarned cai para 1.00
    assertEquals(0, BigDecimal.ZERO.compareTo(user.getCurrentCoins()));
    assertEquals(0, new BigDecimal("1.00").compareTo(user.getTotalGoldEarned()));
    // Contadores de foco estornados
    assertEquals(0, user.getStats().getTotalFocusMinutes());
    assertEquals(0, user.getStats().getTotalFocusSessions());
    assertEquals(0, user.getStats().getTotalPomodorosCompleted());
    assertEquals(0, user.getStats().getLongestFocusSessionMinutes());

    verify(userPort).save(user);
    verify(transactionPort).deleteAllByReferenceIdAndUserId(recordId, userId);
    verify(port).deleteById(recordId);
  }

  @Test
  @DisplayName("Deve remover transação FOCUS_COMPLETED mesmo quando deleteHistory for false (evita fantasma +XP/+Ouro)")
  void shouldDeleteFocusCompletedTransactionEvenWhenFlagIsFalse() {
    User user = createUser(200, new BigDecimal("5.00"), new BigDecimal("5.00"));
    FocusRecord record = new FocusRecord(
        recordId,
        userId,
        activityId,
        null,
        null,
        null,
        null,
        LocalDateTime.of(2026, 10, 16, 10, 0),
        LocalDateTime.of(2026, 10, 16, 10, 30),
        FocusRecordType.POMO,
        1,
        8,
        new BigDecimal("0.50"));

    when(port.findById(recordId)).thenReturn(Optional.of(record));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    useCase.execute(userId, recordId, false);

    assertEquals(192, user.getTotalXp());
    assertEquals(new BigDecimal("4.50"), user.getCurrentCoins());
    verify(transactionPort, never()).deleteAllByReferenceIdAndUserId(any(), any());
    verify(transactionPort).deleteAllByReferenceIdAndUserIdAndType(recordId, userId, TransactionType.FOCUS_COMPLETED);
    verify(port).deleteById(recordId);
  }

  @Test
  @DisplayName("Deve recalcular longestFocusSessionMinutes e estornar contador noturno/madrugador ao excluir sessão")
  void shouldRecalculateLongestSessionAndRevertTimeOfDayCounters() {
    User user = createUser(200, new BigDecimal("5.00"), new BigDecimal("5.00"));
    java.time.ZoneId userZone = user.resolveZoneId(java.time.ZoneId.of(User.DEFAULT_TIMEZONE));
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 23, 15);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 23, 45);
    user.getStats().recordFocusCompleted(45, 1);
    user.getStats().recordFocusTimeOfDay(start, end, 45);
    assertEquals(1, user.getStats().getTotalNightFocusSessions());
    assertEquals(45, user.getStats().getLongestFocusSessionMinutes());

    LocalDateTime serverStart = start.atZone(userZone)
        .withZoneSameInstant(java.time.ZoneId.systemDefault())
        .toLocalDateTime();
    LocalDateTime serverEnd = end.plusMinutes(15).atZone(userZone)
        .withZoneSameInstant(java.time.ZoneId.systemDefault())
        .toLocalDateTime();

    FocusRecord record = new FocusRecord(
        recordId,
        userId,
        activityId,
        null,
        null,
        null,
        null,
        serverStart,
        serverEnd,
        FocusRecordType.POMO,
        1,
        8,
        new BigDecimal("0.50"));

    when(port.findById(recordId)).thenReturn(Optional.of(record));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.findMaxProductiveDurationMinutesExcludingRecord(userId, recordId)).thenReturn(30);

    useCase.execute(userId, recordId, false);

    assertEquals(30, user.getStats().getLongestFocusSessionMinutes());
    assertEquals(0, user.getStats().getTotalNightFocusSessions());
  }

  @Test
  @DisplayName("Deve reembolsar segundos exatos (não truncados para minutos), reativar cupom esgotado e estornar totalCouponsDepleted")
  void shouldRefundExactSecondsForInventoryCouponRecord() {
    UUID itemId = UUID.randomUUID();
    User user = createUser(200, new BigDecimal("5.00"), new BigDecimal("5.00"));
    user.getStats().recordCouponDepleted();
    assertEquals(1, user.getStats().getTotalCouponsDepleted());

    InventoryItem coupon = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Cupom Série",
        new BigDecimal("5.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.CONSUMED,
        0,
        "tv",
        null,
        0,
        LocalDateTime.of(2026, 10, 15, 10, 0));

    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 10, 0, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 10, 25, 45);
    FocusRecord record = new FocusRecord(
        recordId,
        userId,
        null,
        itemId,
        "Episódio",
        start,
        end,
        FocusRecordType.STOPWATCH,
        null);

    when(port.findById(recordId)).thenReturn(Optional.of(record));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(coupon));

    useCase.execute(userId, recordId, false);

    assertEquals(Optional.of(1545), coupon.getRemainingSeconds());
    assertEquals(InventoryItemStatus.AVAILABLE, coupon.getStatus());
    assertEquals(0, user.getStats().getTotalCouponsDepleted());
    verify(inventoryItemPort).save(coupon);
    verify(userPort).save(user);
    verify(transactionPort).deleteAllByReferenceIdAndUserIdAndType(itemId, userId, TransactionType.ITEM_CONSUMED);
  }

  @Test
  @DisplayName("Não deve reembolsar nem alterar status de item DISCARDED ao excluir registro de foco")
  void shouldNotRefundOrModifyDiscardedInventoryItemOnDelete() {
    UUID itemId = UUID.randomUUID();
    InventoryItem discardedCoupon = new InventoryItem(
        itemId,
        userId,
        UUID.randomUUID(),
        "Cupom Descartado",
        new BigDecimal("5.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.DISCARDED,
        0,
        "tv",
        null,
        300,
        LocalDateTime.of(2026, 10, 15, 10, 0));

    FocusRecord record = new FocusRecord(
        recordId,
        userId,
        null,
        itemId,
        null,
        LocalDateTime.of(2026, 10, 16, 10, 0),
        LocalDateTime.of(2026, 10, 16, 10, 20),
        FocusRecordType.STOPWATCH,
        null);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(createUser(200, BigDecimal.ZERO, BigDecimal.ZERO)));
    when(port.findById(recordId)).thenReturn(Optional.of(record));
    when(inventoryItemPort.findByIdForUpdate(itemId)).thenReturn(Optional.of(discardedCoupon));

    useCase.execute(userId, recordId, false);

    assertEquals(Optional.of(300), discardedCoupon.getRemainingSeconds());
    assertEquals(InventoryItemStatus.DISCARDED, discardedCoupon.getStatus());
    verify(inventoryItemPort, never()).save(any());
    verify(port).deleteById(recordId);
  }

  @Test
  @DisplayName("Deve bloquear exclusão de registro de foco travado por elevação de esforço (taskLinkLocked)")
  void shouldRejectDeletingFocusRecordWhenTaskLinkIsLocked() {
    UUID linkedTaskId = UUID.randomUUID();
    FocusRecord lockedRecord = new FocusRecord(
        recordId,
        userId,
        activityId,
        null,
        linkedTaskId,
        "Tarefa Elevada",
        "Sessão travada",
        LocalDateTime.of(2026, 10, 16, 9, 0),
        LocalDateTime.of(2026, 10, 16, 10, 30),
        FocusRecordType.STOPWATCH,
        null,
        null,
        30,
        new BigDecimal("2.00"),
        false,
        true);

    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(createUser(200, BigDecimal.ZERO, BigDecimal.ZERO)));
    when(port.findById(recordId)).thenReturn(Optional.of(lockedRecord));

    assertThrows(DomainValidationException.class, () -> useCase.execute(userId, recordId, true, true));

    verify(port, never()).deleteById(any());
    verify(userPort, never()).save(any());
  }
}
