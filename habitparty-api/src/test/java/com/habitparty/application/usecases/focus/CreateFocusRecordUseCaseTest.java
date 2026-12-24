package com.habitparty.application.usecases.focus;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.habitparty.adapters.in.web.dtos.response.FocusRecordResponseDTO;

import com.habitparty.core.exceptions.LimitExceededException;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.focus.FocusRewardCalculator;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class CreateFocusRecordUseCaseTest {

  @Mock
  private FocusRecordRepository port;

  @Mock
  private InventoryItemRepository inventoryItemPort;

  @Mock
  private FocusActivityRepository focusActivityPort;

  @Mock
  private TransactionHistoryRepository transactionHistoryPort;

  @Mock
  private UserRepository userPort;

  @Mock
  private TaskRepository taskPort;

  @InjectMocks
  private CreateFocusRecordUseCase useCase;

  private UUID userId;
  private UUID activityId;
  private UUID inventoryItemId;
  private User user;

  @BeforeEach
  void setUp() {
    useCase.setTaskPort(taskPort);
    useCase.setClock(java.time.Clock.fixed(
        java.time.Instant.parse("2026-10-17T02:00:00Z"),
        ZoneOffset.UTC));
    userId = UUID.randomUUID();
    activityId = UUID.randomUUID();
    inventoryItemId = UUID.randomUUID();

    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero Test",
        "herotest",
        "hero@habitparty.com",
        "hashed_pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  @Test
  @DisplayName("Sessão de atividade produtiva deve calcular XP/Gold, creditar no User e registrar transação")
  void shouldCreditUserAndLogTransactionForProductiveFocus() {
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 9, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 9, 30); // 30 min, 1 pomo -> 8 XP, 0.50 moedas

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        activityId,
        null,
        "Estudo de Java",
        start,
        end,
        FocusRecordType.POMO,
        1);

    FocusActivity activity = new FocusActivity(
        activityId,
        userId,
        "Estudos",
        "book",
        0,
        FocusRecordType.POMO,
        30,
        LocalDateTime.now());

    when(port.sumFocusMinutesOnDate(eq(userId), eq(LocalDate.of(2026, 10, 16)), any())).thenReturn(0);
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(List.of(activity));

    FocusRecord result = useCase.execute(userId, command);

    assertNotNull(result);
    assertEquals(8, result.getXpEarned().orElse(0));
    assertEquals(new BigDecimal("0.50"), result.getCoinsEarned().orElse(BigDecimal.ZERO));

    // Verifica que o User recebeu o XP e as moedas
    assertEquals(8, user.getTotalXp());
    assertEquals(new BigDecimal("0.50"), user.getCurrentCoins());
    verify(userPort).save(user);

    // Verifica que a transação foi salva com os valores corretos
    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory tx = txCaptor.getValue();
    assertEquals(TransactionType.FOCUS_COMPLETED, tx.getTransactionType());
    assertEquals(8, tx.getXpAmount());
    assertEquals(Optional.of(new BigDecimal("0.50")), tx.getGoldAmount());
    assertEquals("Estudos", tx.getNameSnapshot());
    assertEquals(Optional.of("Estudo de Java"), tx.getDescriptionSnapshot());
    assertEquals(result.getEndTime(), tx.getCreatedAt());
  }

  @Test
  @DisplayName("Deve lançar LimitExceededException quando usuário Free tentar focar em atividade além da cota de 4")
  void shouldThrowLimitExceededWhenActivityIsBeyondFreeLimit() {
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 9, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 9, 30);

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        activityId,
        null,
        "Estudo Excedente",
        start,
        end,
        FocusRecordType.POMO,
        1);

    FocusActivity activity = new FocusActivity(
        activityId,
        userId,
        "Atividade 5",
        "book",
        4,
        FocusRecordType.POMO,
        30,
        LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    List<FocusActivity> activities = List.of(
        new FocusActivity(UUID.randomUUID(), userId, "A1", "book", 0, FocusRecordType.POMO, 30, LocalDateTime.now()),
        new FocusActivity(UUID.randomUUID(), userId, "A2", "book", 1, FocusRecordType.POMO, 30, LocalDateTime.now()),
        new FocusActivity(UUID.randomUUID(), userId, "A3", "book", 2, FocusRecordType.POMO, 30, LocalDateTime.now()),
        new FocusActivity(UUID.randomUUID(), userId, "A4", "book", 3, FocusRecordType.POMO, 30, LocalDateTime.now()),
        activity
    );
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(activities);

    assertThrows(LimitExceededException.class, () -> useCase.execute(userId, command));
  }

  @Test
  @DisplayName("Uso de item de inventário (mochila) deve deduzir tempo e NÃO deve creditar XP/moedas")
  void shouldDeductTimeAndNotCreditUserForInventoryItem() {
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 10, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 10, 20); // 20 min = 1200 seg

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        inventoryItemId,
        "Jogando switch",
        start,
        end,
        FocusRecordType.STOPWATCH,
        null);

    InventoryItem item = new InventoryItem(
        inventoryItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        null,
        1800, // 30 min disponíveis
        LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(item));
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

    FocusRecord result = useCase.execute(userId, command);

    assertNotNull(result);
    assertEquals(0, result.getXpEarned().orElse(0));
    assertEquals(new BigDecimal("0.00"), result.getCoinsEarned().orElse(BigDecimal.ZERO));
    assertFalse(result.isInventoryItemConsumed());

    // Item deve ter perdido 1200 segundos (1800 - 1200 = 600 segundos)
    assertEquals(600, item.getRemainingSeconds().orElse(0));
    assertEquals(InventoryItemStatus.IN_FOCUS, item.getStatus());
    verify(inventoryItemPort).save(item);

    // Usuário NUNCA deve ser alterado
    verify(userPort, never()).save(any());
    // Transação FOCUS_COMPLETED não é gerada para itens de inventário
    verify(transactionHistoryPort, never()).save(any());
  }

  @Test
  @DisplayName("Timer ao vivo (autoConsumeOnDepletion=true) deve consumir automaticamente o cupom ao zerar e registrar ITEM_CONSUMED")
  void shouldAutoConsumeInventoryCouponWhenDepletedWithFlagEnabled() {
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 10, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 10, 30); // 30 min = 1800 seg

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        inventoryItemId,
        null,
        "Sessão completa de lazer",
        start,
        end,
        FocusRecordType.STOPWATCH,
        null,
        null,
        true);

    InventoryItem item = new InventoryItem(
        inventoryItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        null,
        1800,
        LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(item));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

    FocusRecord result = useCase.execute(userId, command);

    assertTrue(result.isInventoryItemConsumed());
    assertEquals(InventoryItemStatus.CONSUMED, item.getStatus());
    assertEquals(0, item.getRemainingSeconds().orElse(-1));
    assertEquals(1, user.getStats().getTotalCouponsDepleted());

    FocusRecordResponseDTO dto = FocusRecordResponseDTO.fromDomain(result);
    assertEquals(Boolean.TRUE, dto.inventoryItemConsumed());
    assertEquals("Jogar Videogame", dto.inventoryItemName());
    assertEquals("gamepad", dto.inventoryItemIcon());
    assertEquals(InventoryItemStatus.CONSUMED, dto.inventoryItemStatus());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory consumedTx = txCaptor.getValue();
    assertEquals(TransactionType.ITEM_CONSUMED, consumedTx.getTransactionType());
    assertEquals(Optional.of(inventoryItemId), consumedTx.getReferenceId());
    assertEquals("Jogar Videogame", consumedTx.getNameSnapshot());
    assertEquals(Optional.of(new BigDecimal("10.00")), consumedTx.getPriceSnapshot());
    assertEquals(0, consumedTx.getXpAmount());
    assertEquals(0, BigDecimal.ZERO.compareTo(consumedTx.getGoldAmount().orElse(BigDecimal.ONE)));
  }

  @Test
  @DisplayName("Timer ao vivo com saldo restante > 1s não deve consumir o cupom antecipadamente")
  void shouldNotAutoConsumeInventoryCouponWhenRemainingTimeIsPositive() {
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 10, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 10, 20); // 20 min de 30 min

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        inventoryItemId,
        null,
        "Parada parcial",
        start,
        end,
        FocusRecordType.STOPWATCH,
        null,
        null,
        true);

    InventoryItem item = new InventoryItem(
        inventoryItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        null,
        1800,
        LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(item));
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

    FocusRecord result = useCase.execute(userId, command);

    assertFalse(result.isInventoryItemConsumed());
    assertEquals(InventoryItemStatus.IN_FOCUS, item.getStatus());
    assertEquals(600, item.getRemainingSeconds().orElse(-1));
    verify(transactionHistoryPort, never()).save(any());
  }

  @Test
  @DisplayName("Registro manual (autoConsumeOnDepletion=false) que zera o cupom deve manter o fluxo manual do botão Check")
  void shouldKeepManualCheckFlowWhenAutoConsumeFlagIsFalse() {
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 10, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 10, 30); // 30 min = zera o saldo

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        inventoryItemId,
        null,
        "Registro manual",
        start,
        end,
        FocusRecordType.STOPWATCH,
        null,
        null,
        false);

    InventoryItem item = new InventoryItem(
        inventoryItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        null,
        1800,
        LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(item));
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

    FocusRecord result = useCase.execute(userId, command);

    assertFalse(result.isInventoryItemConsumed());
    assertNull(FocusRecordResponseDTO.fromDomain(result).inventoryItemConsumed());
    assertEquals(InventoryItemStatus.IN_FOCUS, item.getStatus());
    assertEquals(0, item.getRemainingSeconds().orElse(-1));
    verify(transactionHistoryPort, never()).save(any());
  }

  @Test
  @DisplayName("Sessão vinculada a uma Tarefa (Todo) deve acumular minutos e ciclos na Task e salvar snapshot")
  void shouldAccumulateFocusMetricsOnLinkedTodoTask() {
    UUID taskId = UUID.randomUUID();
    LocalDateTime start = LocalDateTime.of(2026, 10, 16, 14, 0);
    LocalDateTime end = LocalDateTime.of(2026, 10, 16, 14, 25); // 25 min, 1 pomo

    Todo todo = new Todo(
        taskId,
        UUID.randomUUID(),
        userId,
        "Aprender dedilhado da música X",
        null,
        0,
        TaskPriority.MEDIUM,
        List.of(),
        TaskDifficulty.MEDIUM,
        TaskStatus.PENDING,
        TaskType.TODO,
        false,
        LocalDate.of(2026, 10, 20),
        LocalDateTime.now(),
        List.of(),
        TodoReminderType.NONE,
        null,
        null);

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        null,
        taskId,
        "Treino de violão",
        start,
        end,
        FocusRecordType.POMO,
        1);

    when(taskPort.findById(taskId)).thenReturn(Optional.of(todo));
    when(port.sumFocusMinutesOnDate(eq(userId), eq(LocalDate.of(2026, 10, 16)), any())).thenReturn(0);
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    FocusRecord result = useCase.execute(userId, command);

    assertNotNull(result);
    assertEquals(Optional.of(taskId), result.getTaskId());
    assertEquals(Optional.of("Aprender dedilhado da música X"), result.getTaskNameSnapshot());
    assertEquals(25, todo.getTotalFocusMinutes());
    assertEquals(1, todo.getFocusCyclesCount());
    verify(taskPort).save(todo);
  }

  @Test
  @DisplayName("Deve rejeitar vínculo de foco com tarefa do tipo Hábito")
  void shouldRejectHabitTaskInFocusRecord() {
    UUID habitId = UUID.randomUUID();
    Habit habit = new Habit(
        habitId,
        UUID.randomUUID(),
        userId,
        "Beber água",
        null,
        0,
        TaskPriority.NONE,
        List.of(),
        TaskDifficulty.EASY,
        TaskStatus.PENDING,
        TaskType.HABIT,
        false,
        null,
        LocalDateTime.now(),
        List.of(),
        0,
        HabitType.POSITIVE,
        HabitResetCounter.DAILY,
        HabitImportanceType.NORMAL,
        null);

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        null,
        habitId,
        null,
        LocalDateTime.of(2026, 10, 16, 14, 0),
        LocalDateTime.of(2026, 10, 16, 14, 25),
        FocusRecordType.POMO,
        1);

    when(taskPort.findById(habitId)).thenReturn(Optional.of(habit));

    assertThrows(DomainValidationException.class, () -> useCase.execute(userId, command));
  }

  @Test
  @DisplayName("Sessão em fuso distinto do servidor deve normalizar armazenamento para o servidor, avaliar conquista na hora do usuário e serializar com offset do usuário")
  void shouldNormalizeFocusTimestampsBetweenUserZoneAndServerZone() {
    ZoneId tokyoZone = ZoneId.of("Asia/Tokyo");
    user.setTimezone("Asia/Tokyo");

    LocalDateTime tokyoStart = LocalDateTime.of(2026, 10, 16, 23, 0);
    LocalDateTime tokyoEnd = LocalDateTime.of(2026, 10, 16, 23, 30);

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        activityId,
        null,
        null,
        "Sessão noturna em Tóquio",
        tokyoStart,
        tokyoEnd,
        FocusRecordType.POMO,
        1);

    FocusActivity activity = new FocusActivity(
        activityId,
        userId,
        "Leitura",
        "book",
        0,
        FocusRecordType.POMO,
        30,
        LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(List.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.sumFocusMinutesOnDate(userId, LocalDate.of(2026, 10, 16), tokyoZone)).thenReturn(0);
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

    FocusRecord saved = useCase.execute(userId, command);

    LocalDateTime expectedServerStart = tokyoStart
        .atZone(tokyoZone)
        .withZoneSameInstant(ZoneId.systemDefault())
        .toLocalDateTime();
    LocalDateTime expectedServerEnd = tokyoEnd
        .atZone(tokyoZone)
        .withZoneSameInstant(ZoneId.systemDefault())
        .toLocalDateTime();

    assertEquals(expectedServerStart, saved.getStartTime());
    assertEquals(expectedServerEnd, saved.getEndTime());
    // 23:00-23:30 no relógio do usuário em Tóquio conta como foco noturno (22h..06h)
    assertEquals(1, user.getStats().getTotalNightFocusSessions());

    FocusRecordResponseDTO dto = FocusRecordResponseDTO.fromDomain(saved, tokyoZone);
    assertEquals(OffsetDateTime.of(tokyoStart, ZoneOffset.ofHours(9)), dto.startTime());
    assertEquals(OffsetDateTime.of(tokyoEnd, ZoneOffset.ofHours(9)), dto.endTime());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    assertEquals(expectedServerEnd, txCaptor.getValue().getCreatedAt());
  }

  @Test
  @DisplayName("Deve rejeitar pomoTargetMinutes fora do intervalo permitido (1..180)")
  void shouldRejectOutOfRangePomoTargetMinutes() {
    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        activityId,
        null,
        null,
        "Sessão inválida",
        LocalDateTime.of(2026, 10, 16, 9, 0),
        LocalDateTime.of(2026, 10, 16, 9, 30),
        FocusRecordType.POMO,
        1,
        300);

    assertThrows(DomainValidationException.class, () -> useCase.execute(userId, command));
  }

  @Test
  @DisplayName("Registro retroativo deve consultar minutos acumulados na data da sessão para cálculo de diminishing returns")
  void shouldEvaluateDailyCapAgainstSessionTargetDateRatherThanToday() {
    LocalDate retroDate = LocalDate.of(2026, 10, 14);
    LocalDateTime start = retroDate.atTime(10, 0);
    LocalDateTime end = retroDate.atTime(10, 30);

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        activityId,
        null,
        null,
        "Sessão retroativa",
        start,
        end,
        FocusRecordType.POMO,
        1);

    FocusActivity activity = new FocusActivity(
        activityId,
        userId,
        "Estudos",
        "book",
        0,
        FocusRecordType.POMO,
        30,
        LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(List.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    // Data retroativa já havia atingido soft cap (480 min) — não deve receber moedas/XP mesmo se hoje estiver zerado
    when(port.sumFocusMinutesOnDate(eq(userId), eq(retroDate), any())).thenReturn(FocusRewardCalculator.DAILY_TIER3_MINUTES);
    when(port.save(any(FocusRecord.class))).thenAnswer(invocation -> invocation.getArgument(0));

    FocusRecord result = useCase.execute(userId, command);

    assertEquals(0, result.getXpEarned().orElse(0));
    assertEquals(0, BigDecimal.ZERO.compareTo(result.getCoinsEarned().orElse(BigDecimal.ZERO)));
    verify(port).sumFocusMinutesOnDate(eq(userId), eq(retroDate), any());
  }

  @Test
  @DisplayName("Deve incrementar ofensiva global ao atingir 30m de foco no dia mesmo sem tarefas concluídas")
  void shouldIncrementGlobalStreakWhenReaching30FocusMinutesEvenWithoutTasks() {
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-10-16T18:00:00Z"),
        ZoneOffset.UTC);
    useCase.setClock(fixedClock);
    LocalDate today = LocalDate.of(2026, 10, 16);

    FocusActivity activity = new FocusActivity(
        activityId, userId, "Estudos", "book", 0, FocusRecordType.POMO, 25, LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.sumFocusMinutesOnDate(eq(userId), eq(today), any())).thenReturn(20);
    when(port.sumProductiveFocusMinutesOnDate(eq(userId), eq(today), any())).thenReturn(20);
    when(transactionHistoryPort.countCompletedTasksToday(eq(userId), any())).thenReturn(0);
    when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));

    CreateFocusRecordCommand secondSessionCmd = new CreateFocusRecordCommand(
        activityId, null, null, null,
        today.atTime(14, 0), today.atTime(14, 15),
        FocusRecordType.POMO, 1);

    useCase.execute(userId, secondSessionCmd);

    assertEquals(1, user.getCurrentStreak());
    verify(userPort).save(user);
  }

  @Test
  @DisplayName("Não deve duplicar ofensiva no foco quando tarefa já garantiu hoje, foco já passava de 30m ou registro é retroativo")
  void shouldNotIncrementStreakTwiceWhenTaskAlreadyCompletedOrAlreadyQualifiedOrRetroactive() {
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-10-16T18:00:00Z"),
        ZoneOffset.UTC);
    useCase.setClock(fixedClock);
    LocalDate today = LocalDate.of(2026, 10, 16);

    FocusActivity activity = new FocusActivity(
        activityId, userId, "Estudos", "book", 0, FocusRecordType.POMO, 30, LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));

    // Caso 1: tarefa já havia sido concluída hoje -> foco de 35m não incrementa novamente
    user.incrementStreak(); // streak = 1
    when(port.sumProductiveFocusMinutesOnDate(eq(userId), eq(today), any())).thenReturn(0);
    when(transactionHistoryPort.countCompletedTasksToday(eq(userId), any())).thenReturn(1);
    useCase.execute(userId, new CreateFocusRecordCommand(
        activityId, null, null, null,
        today.atTime(10, 0), today.atTime(10, 35),
        FocusRecordType.POMO, 1));
    assertEquals(1, user.getCurrentStreak());

    // Caso 2: já possuía >= 30m antes desta sessão -> não duplica
    when(port.sumProductiveFocusMinutesOnDate(eq(userId), eq(today), any())).thenReturn(35);
    useCase.execute(userId, new CreateFocusRecordCommand(
        activityId, null, null, null,
        today.atTime(11, 0), today.atTime(11, 30),
        FocusRecordType.POMO, 1));
    assertEquals(1, user.getCurrentStreak());

    // Caso 3: registro retroativo de ontem não mexe na ofensiva de hoje
    LocalDate yesterday = today.minusDays(1);
    useCase.execute(userId, new CreateFocusRecordCommand(
        activityId, null, null, null,
        yesterday.atTime(10, 0), yesterday.atTime(10, 40),
        FocusRecordType.POMO, 1));
    assertEquals(1, user.getCurrentStreak());
  }

  @Test
  @DisplayName("Sessão produtiva sem recompensa (curta < 10 min ou após teto diário) não deve gravar transação FOCUS_COMPLETED")
  void shouldNotLogTransactionWhenProductiveSessionYieldsZeroRewards() {
    LocalDate date = LocalDate.of(2026, 10, 16);
    FocusActivity activity = new FocusActivity(
        activityId, userId, "Estudos", "book", 0, FocusRecordType.STOPWATCH, 25, LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.sumFocusMinutesOnDate(eq(userId), eq(date), any())).thenReturn(0);
    when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));

    // 5 minutos (< 10 min) -> 0 XP e 0 moedas
    FocusRecord shortSession = useCase.execute(userId, new CreateFocusRecordCommand(
        activityId, null, "Revisão rápida",
        date.atTime(10, 0), date.atTime(10, 5),
        FocusRecordType.STOPWATCH, null));

    assertEquals(0, shortSession.getXpEarned().orElse(0));
    assertEquals(0, BigDecimal.ZERO.compareTo(shortSession.getCoinsEarned().orElse(BigDecimal.ZERO)));
    verify(transactionHistoryPort, never()).save(any(TransactionHistory.class));

    // Pós-teto diário (>= 480 min) -> 0 XP e 0 moedas mesmo em sessão de 30 min
    when(port.sumFocusMinutesOnDate(eq(userId), eq(date), any())).thenReturn(480);
    FocusRecord postCapSession = useCase.execute(userId, new CreateFocusRecordCommand(
        activityId, null, "Sessão pós-teto",
        date.atTime(20, 0), date.atTime(20, 30),
        FocusRecordType.POMO, 1));

    assertEquals(0, postCapSession.getXpEarned().orElse(0));
    assertEquals(0, BigDecimal.ZERO.compareTo(postCapSession.getCoinsEarned().orElse(BigDecimal.ZERO)));
    verify(transactionHistoryPort, never()).save(any(TransactionHistory.class));
  }

  @Test
  @DisplayName("Auto-consumo de cupom ao esgotar tempo deve consolidar notas de todas as sessões e preencher metadados no Histórico")
  void shouldConsolidateAllSessionNotesAndPopulateRewardMetaOnAutoConsume() {
    FocusRecord earlier = new FocusRecord(
        UUID.randomUUID(),
        userId,
        null,
        inventoryItemId,
        "Sessão 1: Fase inicial",
        LocalDateTime.of(2026, 10, 16, 9, 0),
        LocalDateTime.of(2026, 10, 16, 9, 15),
        FocusRecordType.STOPWATCH,
        null);

    InventoryItem item = new InventoryItem(
        inventoryItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        null,
        900,
        LocalDateTime.now());

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        inventoryItemId,
        null,
        "Sessão 2: Chefe final",
        LocalDateTime.of(2026, 10, 16, 10, 0),
        LocalDateTime.of(2026, 10, 16, 10, 15),
        FocusRecordType.STOPWATCH,
        null,
        null,
        true);

    when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(item));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    when(port.findAllByInventoryItemIdOrderByStartTimeAsc(inventoryItemId)).thenReturn(List.of(earlier));

    FocusRecord result = useCase.execute(userId, command);

    assertTrue(result.isInventoryItemConsumed());
    assertEquals(Optional.of(1800), item.getOriginalDurationSeconds());
    assertTrue(item.getResolvedAt().isPresent());
    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    TransactionHistory tx = txCaptor.getValue();
    assertEquals(TransactionType.ITEM_CONSUMED, tx.getTransactionType());
    assertEquals(Optional.of("Sessão 1: Fase inicial\nSessão 2: Chefe final"), tx.getDescriptionSnapshot());
    assertEquals(Optional.of(RewardType.TIME_BASED), tx.getRewardTypeSnapshot());
    assertEquals(Optional.of(30), tx.getDurationMinutesSnapshot());
  }

  @Test
  @DisplayName("Sessão ao vivo (anchorToServerTime=true) deve ignorar relógio desregulado do PC e ancorar no relógio do servidor no fuso do usuário")
  void shouldAnchorLiveSessionToServerClockIgnoringSkewedClientTime() {
    ZoneId spZone = ZoneId.of("America/Sao_Paulo");
    user.setTimezone("America/Sao_Paulo");
    // Relógio real do servidor: 21:40 UTC = 18:40 em America/Sao_Paulo
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-10-16T21:40:00Z"),
        ZoneOffset.UTC);
    useCase.setClock(fixedClock);

    // Simula PC do usuário com relógio adiantado em +3h (envia 21:15..21:40 em vez de 18:15..18:40)
    LocalDateTime skewedStart = LocalDateTime.of(2026, 10, 16, 21, 15);
    LocalDateTime skewedEnd = LocalDateTime.of(2026, 10, 16, 21, 40);

    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        activityId,
        null,
        null,
        "Sessão com relógio do PC errado",
        skewedStart,
        skewedEnd,
        FocusRecordType.POMO,
        1,
        25,
        false,
        true);

    FocusActivity activity = new FocusActivity(
        activityId,
        userId,
        "Estudos",
        "book",
        0,
        FocusRecordType.POMO,
        25,
        LocalDateTime.now());

    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(List.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.sumFocusMinutesOnDate(userId, LocalDate.of(2026, 10, 16), spZone)).thenReturn(0);
    when(port.sumProductiveFocusMinutesOnDate(userId, LocalDate.of(2026, 10, 16), spZone)).thenReturn(0);
    when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));

    FocusRecord saved = useCase.execute(userId, command);

    FocusRecordResponseDTO dto = FocusRecordResponseDTO.fromDomain(saved, spZone);
    assertEquals(OffsetDateTime.of(LocalDateTime.of(2026, 10, 16, 18, 15), ZoneOffset.ofHours(-3)), dto.startTime());
    assertEquals(OffsetDateTime.of(LocalDateTime.of(2026, 10, 16, 18, 40), ZoneOffset.ofHours(-3)), dto.endTime());
    assertEquals(25, saved.getDurationMinutes());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    assertEquals(saved.getEndTime(), txCaptor.getValue().getCreatedAt());
  }

  @Test
  @DisplayName("Sessão ao vivo de cupom da mochila (anchorToServerTime=true) deve ancorar registro e ITEM_CONSUMED no relógio do servidor")
  void shouldAnchorLiveInventorySessionToServerClock() {
    ZoneId spZone = ZoneId.of("America/Sao_Paulo");
    user.setTimezone("America/Sao_Paulo");
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-10-16T21:40:00Z"),
        ZoneOffset.UTC);
    useCase.setClock(fixedClock);

    // PC adiantado em +3h envia 21:10..21:40 para sessão de 30 min que esgota o cupom
    CreateFocusRecordCommand command = new CreateFocusRecordCommand(
        null,
        inventoryItemId,
        null,
        "Lazer com relógio errado",
        LocalDateTime.of(2026, 10, 16, 21, 10),
        LocalDateTime.of(2026, 10, 16, 21, 40),
        FocusRecordType.STOPWATCH,
        null,
        null,
        true,
        true);

    InventoryItem item = new InventoryItem(
        inventoryItemId,
        userId,
        UUID.randomUUID(),
        "Jogar Videogame",
        new BigDecimal("10.00"),
        RewardType.TIME_BASED,
        InventoryItemStatus.IN_FOCUS,
        0,
        "gamepad",
        null,
        1800,
        LocalDateTime.now());

    when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(item));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));

    FocusRecord saved = useCase.execute(userId, command);

    assertTrue(saved.isInventoryItemConsumed());
    FocusRecordResponseDTO dto = FocusRecordResponseDTO.fromDomain(saved, spZone);
    assertEquals(OffsetDateTime.of(LocalDateTime.of(2026, 10, 16, 18, 10), ZoneOffset.ofHours(-3)), dto.startTime());
    assertEquals(OffsetDateTime.of(LocalDateTime.of(2026, 10, 16, 18, 40), ZoneOffset.ofHours(-3)), dto.endTime());

    ArgumentCaptor<TransactionHistory> txCaptor = ArgumentCaptor.forClass(TransactionHistory.class);
    verify(transactionHistoryPort).save(txCaptor.capture());
    assertEquals(saved.getEndTime(), txCaptor.getValue().getCreatedAt());
  }

  @Test
  @DisplayName("Registro manual no futuro além da tolerância deve ser rejeitado pelo backend")
  void shouldRejectManualSessionInTheFuture() {
    user.setTimezone("America/Sao_Paulo");
    // 21:40 UTC = 18:40 BRT
    java.time.Clock fixedClock = java.time.Clock.fixed(
        java.time.Instant.parse("2026-10-16T21:40:00Z"),
        ZoneOffset.UTC);
    useCase.setClock(fixedClock);

    FocusActivity activity = new FocusActivity(
        activityId, userId, "Estudos", "book", 0, FocusRecordType.POMO, 25, LocalDateTime.now());
    when(focusActivityPort.findById(activityId)).thenReturn(Optional.of(activity));
    when(focusActivityPort.findAllByUserIdOrderByOrderIndex(userId)).thenReturn(List.of(activity));
    when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    CreateFocusRecordCommand futureCommand = new CreateFocusRecordCommand(
        activityId,
        null,
        null,
        "Manual no futuro",
        LocalDateTime.of(2026, 10, 16, 21, 15),
        LocalDateTime.of(2026, 10, 16, 21, 40),
        FocusRecordType.POMO,
        1);

    assertThrows(DomainValidationException.class, () -> useCase.execute(userId, futureCommand));
    verify(port, never()).save(any());
  }

  @Test
  @DisplayName("Timer ao vivo auto-consumido expõe metadados de item pendente da fila apenas quando não concluído")
  void shouldExposePendingQueueMetadataWhenAutoConsumedCouponEnds() {
    RewardQueueItemRepository queuePort = mock(RewardQueueItemRepository.class);
    useCase.setQueuePort(queuePort);
    try {
      LocalDateTime start = LocalDateTime.of(2026, 10, 16, 10, 0);
      LocalDateTime end = LocalDateTime.of(2026, 10, 16, 10, 30);
      UUID queueItemId = UUID.randomUUID();
      UUID rewardId = UUID.randomUUID();

      InventoryItem pendingBoundCoupon = new InventoryItem(
          inventoryItemId,
          userId,
          rewardId,
          "Jogar Game",
          new BigDecimal("10.00"),
          RewardType.TIME_BASED,
          InventoryItemStatus.IN_FOCUS,
          0,
          "gamepad",
          null,
          1800,
          LocalDateTime.now(),
          null,
          queueItemId,
          "Elden Ring",
          null);
      RewardQueueItem pendingQueueItem = new RewardQueueItem(
          queueItemId, userId, rewardId, "Elden Ring", null, false, null, 0, LocalDateTime.now());

      when(inventoryItemPort.findByIdForUpdate(inventoryItemId)).thenReturn(Optional.of(pendingBoundCoupon));
      when(userPort.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
      when(port.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
      when(queuePort.findById(queueItemId)).thenReturn(Optional.of(pendingQueueItem));

      CreateFocusRecordCommand command = new CreateFocusRecordCommand(
          null, inventoryItemId, null, "Sessão completa", start, end,
          FocusRecordType.STOPWATCH, null, null, true);

      FocusRecord result = useCase.execute(userId, command);
      FocusRecordResponseDTO pendingDto = FocusRecordResponseDTO.fromDomain(result);
      assertEquals(queueItemId, pendingDto.inventoryQueueItemId());
      assertEquals("Elden Ring", pendingDto.inventoryQueueItemTitle());

      UUID completedItemId = UUID.randomUUID();
      InventoryItem completedBoundCoupon = new InventoryItem(
          completedItemId,
          userId,
          rewardId,
          "Jogar Game",
          new BigDecimal("10.00"),
          RewardType.TIME_BASED,
          InventoryItemStatus.IN_FOCUS,
          1,
          "gamepad",
          null,
          1800,
          LocalDateTime.now(),
          null,
          queueItemId,
          "Elden Ring",
          null);
      RewardQueueItem completedQueueItem = new RewardQueueItem(
          queueItemId, userId, rewardId, "Elden Ring", null, true, LocalDateTime.now(), 0, LocalDateTime.now());

      when(inventoryItemPort.findByIdForUpdate(completedItemId)).thenReturn(Optional.of(completedBoundCoupon));
      when(queuePort.findById(queueItemId)).thenReturn(Optional.of(completedQueueItem));

      CreateFocusRecordCommand completedCmd = new CreateFocusRecordCommand(
          null, completedItemId, null, "Segunda sessão", start, end,
          FocusRecordType.STOPWATCH, null, null, true);

      FocusRecord completedResult = useCase.execute(userId, completedCmd);
      FocusRecordResponseDTO completedDto = FocusRecordResponseDTO.fromDomain(completedResult);
      assertNull(completedDto.inventoryQueueItemId());
      assertNull(completedDto.inventoryQueueItemTitle());
      assertNull(completedDto.rewardQueueItemId());
      assertNull(completedDto.queueItemTitleSnapshot());

      // Item com trackTime = true deve gravar rewardQueueItemId e queueItemTitleSnapshot no registro de foco
      UUID trackedItemId = UUID.randomUUID();
      InventoryItem trackedBoundCoupon = new InventoryItem(
          trackedItemId,
          userId,
          rewardId,
          "Jogar Game",
          new BigDecimal("10.00"),
          RewardType.TIME_BASED,
          InventoryItemStatus.IN_FOCUS,
          2,
          "gamepad",
          null,
          3600,
          LocalDateTime.now(),
          null,
          queueItemId,
          "Elden Ring",
          null);
      RewardQueueItem trackedQueueItem = new RewardQueueItem(
          queueItemId, userId, rewardId, "Elden Ring", null, false, true, null, 0, LocalDateTime.now());

      when(inventoryItemPort.findByIdForUpdate(trackedItemId)).thenReturn(Optional.of(trackedBoundCoupon));
      when(queuePort.findById(queueItemId)).thenReturn(Optional.of(trackedQueueItem));

      CreateFocusRecordCommand trackedCmd = new CreateFocusRecordCommand(
          null, trackedItemId, null, "Sessão rastreada", start, end,
          FocusRecordType.STOPWATCH, null, null, false);

      FocusRecord trackedResult = useCase.execute(userId, trackedCmd);
      FocusRecordResponseDTO trackedDto = FocusRecordResponseDTO.fromDomain(trackedResult);
      assertEquals(queueItemId, trackedDto.rewardQueueItemId());
      assertEquals("Elden Ring", trackedDto.queueItemTitleSnapshot());
    } finally {
      useCase.setQueuePort(null);
    }
  }
}
