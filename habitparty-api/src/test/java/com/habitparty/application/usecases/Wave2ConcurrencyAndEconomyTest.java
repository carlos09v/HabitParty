package com.habitparty.application.usecases;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.habitparty.adapters.out.persistence.repository.FocusRecordJpaRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.PaymentGatewayPort;
import com.habitparty.application.ports.ProfileHighlightRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.ActiveDebtPayment;
import com.habitparty.application.ports.UserAchievementRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.AchievementRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.application.usecases.focus.CreateFocusRecordCommand;
import com.habitparty.application.usecases.focus.CreateFocusRecordUseCase;
import com.habitparty.application.usecases.focus.FocusRecordReversalSupport;
import com.habitparty.application.usecases.payment.CreateCheckoutSessionUseCase;
import com.habitparty.application.usecases.social.NotifyFriendsMilestoneUseCase;
import com.habitparty.application.usecases.task.ChangeTaskStatusUseCase;
import com.habitparty.application.usecases.task.DailyResetUseCase;
import com.habitparty.application.usecases.task.UpdateTaskCommand;
import com.habitparty.application.usecases.task.UpdateTaskUseCase;
import com.habitparty.application.usecases.transaction.ListUserTransactionsUseCase;
import com.habitparty.application.usecases.transaction.ReverseTransactionUseCase;
import com.habitparty.application.usecases.transaction.TransactionReversalPayload;
import com.habitparty.application.usecases.transaction.TransactionReversibilityEvaluator;
import com.habitparty.application.usecases.user.EffectiveStreakResolver;
import com.habitparty.application.usecases.user.GlobalStreakSupport;
import com.habitparty.application.usecases.user.UpdateProfilePhotoUseCase;
import com.habitparty.application.usecases.user.UpdateUserProfileCommand;
import com.habitparty.application.usecases.user.UpdateUserProfileUseCase;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.achievement.Achievement;
import com.habitparty.core.domain.entities.focus.FocusActivity;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.focus.FocusReward;
import com.habitparty.core.domain.entities.focus.FocusRewardCalculator;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.task.Daily;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Todo;
import com.habitparty.core.domain.enums.AchievementCategory;
import com.habitparty.core.domain.enums.AchievementCode;
import com.habitparty.core.domain.enums.AchievementRarity;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.FocusRecordType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.PaymentMethodType;
import com.habitparty.core.domain.enums.PlanType;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.task.DailyRepeatType;
import com.habitparty.core.domain.enums.task.HabitImportanceType;
import com.habitparty.core.domain.enums.task.HabitResetCounter;
import com.habitparty.core.domain.enums.task.HabitType;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskPriority;
import com.habitparty.core.domain.enums.task.TaskStatus;
import com.habitparty.core.domain.enums.task.TaskType;
import com.habitparty.core.domain.enums.task.TodoReminderType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.support.UserTestBuilder;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.Collection;

class Wave2ConcurrencyAndEconomyTest {

  private static final Clock FIXED_CLOCK =
      Clock.fixed(Instant.parse("2026-12-24T12:00:00Z"), ZoneOffset.UTC);

  private static PlatformTransactionManager trackingTxManager(AtomicBoolean inTxFlag) {
    return new PlatformTransactionManager() {
      @Override
      public TransactionStatus getTransaction(TransactionDefinition definition) {
        inTxFlag.set(true);
        return new SimpleTransactionStatus();
      }

      @Override
      public void commit(TransactionStatus status) {
        inTxFlag.set(false);
      }

      @Override
      public void rollback(TransactionStatus status) {
        inTxFlag.set(false);
      }
    };
  }

  @Test
  @DisplayName("UpdateUserProfileUseCase deve chamar resetUserIfDue fora da transação (sem self-deadlock)")
  void updateUserProfileShouldCallDailyResetOutsideTransaction() {
    AtomicBoolean inTx = new AtomicBoolean(false);
    AtomicBoolean resetCalledInsideTx = new AtomicBoolean(false);

    User user = UserTestBuilder.aUser().withCoins(BigDecimal.TEN).build();
    user.initializeTimezone("America/Sao_Paulo", FIXED_CLOCK);

    UserRepository userRepo = mock(UserRepository.class);
    DailyResetUseCase dailyReset = mock(DailyResetUseCase.class);
    when(userRepo.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
    when(userRepo.findById(user.getId())).thenReturn(Optional.of(user));
    when(userRepo.save(any(User.class))).thenAnswer(inv -> {
      assertTrue(inTx.get(), "save deve ocorrer dentro da transação curta");
      return inv.getArgument(0);
    });
    when(dailyReset.resetUserIfDue(user.getId())).thenAnswer(inv -> {
      if (inTx.get() || TransactionSynchronizationManager.isActualTransactionActive()) {
        resetCalledInsideTx.set(true);
      }
      return false;
    });

    UpdateUserProfileUseCase useCase = new UpdateUserProfileUseCase(
        userRepo, new EffectiveStreakResolver(null, FIXED_CLOCK), FIXED_CLOCK);
    useCase.setTransactionManager(trackingTxManager(inTx));
    useCase.setDailyResetUseCase(dailyReset);

    useCase.execute(user.getId(), new UpdateUserProfileCommand(null, null, null, null, "Asia/Tokyo"));

    assertFalse(resetCalledInsideTx.get(), "resetUserIfDue não deve rodar dentro de transação ativa");
    verify(dailyReset, org.mockito.Mockito.times(2)).resetUserIfDue(user.getId());
  }

  @Test
  @DisplayName("UpdateProfilePhotoUseCase deve recarregar usuário sob lock após upload para não sobrescrever saldo stale")
  void updateProfilePhotoShouldReloadLockedUserAfterUpload() {
    User initial = UserTestBuilder.aUser().withCoins(new BigDecimal("10.00")).build();
    User freshLocked = UserTestBuilder.aUser().withId(initial.getId()).withCoins(new BigDecimal("99.00")).build();

    UserRepository userRepo = mock(UserRepository.class);
    com.habitparty.application.ports.StoragePort storage = mock(com.habitparty.application.ports.StoragePort.class);
    when(userRepo.findById(initial.getId())).thenReturn(Optional.of(initial));
    when(userRepo.findByIdForUpdate(initial.getId())).thenReturn(Optional.of(freshLocked));
    when(userRepo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    when(storage.uploadFile(any(InputStream.class), eq("avatar.png"), eq(3L))).thenReturn("/uploads/new.png");

    UpdateProfilePhotoUseCase useCase = new UpdateProfilePhotoUseCase(userRepo, storage);
    User saved = useCase.execute(initial.getId(), new ByteArrayInputStream(new byte[]{1, 2, 3}), "avatar.png", 3L);

    assertEquals(new BigDecimal("99.00"), saved.getCurrentCoins());
    assertEquals(Optional.of("/uploads/new.png"), saved.getProfilePhotoUrl());
  }

  @Test
  @DisplayName("CreateCheckoutSessionUseCase deve preservar stripeCustomerId já gravado por corrida após I/O")
  void createCheckoutShouldKeepConcurrentStripeCustomerId() {
    User stale = UserTestBuilder.aUser().withEmailVerified(true).build();
    User lockedWithExisting = UserTestBuilder.aUser()
        .withId(stale.getId())
        .withEmailVerified(true)
        .build();
    lockedWithExisting.setStripeCustomerId("cus_existing_winner");

    UserRepository userRepo = mock(UserRepository.class);
    PaymentGatewayPort gateway = mock(PaymentGatewayPort.class);
    when(userRepo.findById(stale.getId())).thenReturn(Optional.of(stale));
    when(userRepo.findByIdForUpdate(stale.getId())).thenReturn(Optional.of(lockedWithExisting));
    when(gateway.createOrGetCustomer(stale)).thenReturn("cus_late_runner");
    when(gateway.createCheckoutSession(any(), eq(PlanType.MONTHLY), eq(PaymentMethodType.CREDIT_CARD), eq("cus_existing_winner")))
        .thenReturn("https://checkout.stripe.com/ok");

    CreateCheckoutSessionUseCase useCase = new CreateCheckoutSessionUseCase(userRepo, gateway);
    useCase.setTransactionManager(trackingTxManager(new AtomicBoolean(false)));

    String url = useCase.execute(stale.getId(), PlanType.MONTHLY, PaymentMethodType.CREDIT_CARD);
    assertEquals("https://checkout.stripe.com/ok", url);
    verify(userRepo, never()).save(any());
  }

  @Test
  @DisplayName("EvaluateUserAchievementsUseCase não deve notificar amigos para conquistas não inseridas em corrida")
  void evaluateAchievementsShouldOnlyNotifyActuallySavedRecords() {
    User user = UserTestBuilder.aUser().build();
    user.getStats().recordTaskCompleted(false, false);

    Achievement rare = new Achievement(
        UUID.randomUUID(), AchievementCode.TASK_FIRST.name(), "Primeira Tarefa", "Desc", "trophy",
        25, AchievementCategory.TASKS, AchievementRarity.RARE, 1, 1, false);

    AchievementRepository achRepo = mock(AchievementRepository.class);
    UserAchievementRepository userAchRepo = mock(UserAchievementRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    ProfileHighlightRepository highlightRepo = mock(ProfileHighlightRepository.class);
    NotifyFriendsMilestoneUseCase notifier = mock(NotifyFriendsMilestoneUseCase.class);

    when(achRepo.findAllOrdered()).thenReturn(List.of(rare));
    when(userAchRepo.findAllByUserId(user.getId())).thenReturn(List.of());
    when(userAchRepo.saveAll(any())).thenReturn(List.of()); // Simula outra thread já ter inserido
    when(highlightRepo.countByUserId(user.getId())).thenReturn(0L);

    EvaluateUserAchievementsUseCase useCase = new EvaluateUserAchievementsUseCase(
        achRepo, userAchRepo, highlightRepo, userRepo, notifier);

    List<Achievement> unlocked = useCase.execute(user);
    assertTrue(unlocked.isEmpty());
    verify(notifier, never()).notifyAchievementUnlocked(any(), any());
  }

  @Test
  @DisplayName("FocusRewardCalculator deve ser monotônico acima de 120m (3x50m=150m >= 2x50m=100m)")
  void focusRewardCalculatorShouldStayMonotonicAbove120Minutes() {
    UUID userId = UUID.randomUUID();
    UUID activityId = UUID.randomUUID();

    FocusRecord twoDeep = new FocusRecord(
        UUID.randomUUID(), userId, activityId, null, null,
        LocalDateTime.of(2026, 12, 24, 8, 0),
        LocalDateTime.of(2026, 12, 24, 9, 40),
        FocusRecordType.POMO, 2);
    FocusRecord threeDeep = new FocusRecord(
        UUID.randomUUID(), userId, activityId, null, null,
        LocalDateTime.of(2026, 12, 24, 8, 0),
        LocalDateTime.of(2026, 12, 24, 10, 30),
        FocusRecordType.POMO, 3);

    FocusReward r2 = FocusRewardCalculator.calculate(twoDeep, 0);
    FocusReward r3 = FocusRewardCalculator.calculate(threeDeep, 0);

    assertEquals(30, r2.xp());
    assertEquals(new BigDecimal("2.00"), r2.coins());
    assertTrue(r3.xp() >= r2.xp(), "3x50m deve pagar >= 2x50m em XP (atual=" + r3.xp() + ")");
    assertTrue(r3.coins().compareTo(r2.coins()) >= 0, "3x50m deve pagar >= 2x50m em moedas (atual=" + r3.coins() + ")");
    assertEquals(36, r3.xp());
    assertEquals(new BigDecimal("2.40"), r3.coins());
  }

  @Test
  @DisplayName("CreateFocusRecordUseCase: 7d/4h só em registro manual, exceção para live timer, overlap e sessão 30s = 0 min na Task")
  void createFocusRecordShouldEnforceManualLimitsLiveExceptionOverlapAndZeroMinTaskMetric() {
    User user = UserTestBuilder.aUser().build();
    user.setTimezone("UTC");
    UUID activityId = UUID.randomUUID();
    FocusActivity activity = new FocusActivity(
        activityId, user.getId(), "Estudo", "book", 0, FocusRecordType.STOPWATCH, 25, LocalDateTime.now(FIXED_CLOCK));

    FocusRecordRepository focusRepo = mock(FocusRecordRepository.class);
    InventoryItemRepository invRepo = mock(InventoryItemRepository.class);
    FocusActivityRepository actRepo = mock(FocusActivityRepository.class);
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    TaskRepository taskRepo = mock(TaskRepository.class);

    when(userRepo.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
    when(actRepo.findById(activityId)).thenReturn(Optional.of(activity));
    when(actRepo.findAllByUserIdOrderByOrderIndex(user.getId())).thenReturn(List.of(activity));
    when(focusRepo.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));

    CreateFocusRecordUseCase useCase = new CreateFocusRecordUseCase(focusRepo, invRepo, actRepo, txRepo, userRepo);
    useCase.setClock(FIXED_CLOCK);
    useCase.setTaskPort(taskRepo);

    // 1. Manual > 7 dias -> bloqueado
    CreateFocusRecordCommand tooOldManual = new CreateFocusRecordCommand(
        activityId, null, null, "Antigo",
        LocalDateTime.of(2026, 12, 16, 10, 0),
        LocalDateTime.of(2026, 12, 16, 10, 30),
        FocusRecordType.STOPWATCH, null, null, false, false);
    assertThrows(DomainValidationException.class, () -> useCase.execute(user.getId(), tooOldManual));

    // 2. Manual > 4 horas -> bloqueado
    CreateFocusRecordCommand tooLongManual = new CreateFocusRecordCommand(
        activityId, null, null, "Longo manual",
        LocalDateTime.of(2026, 12, 24, 6, 0),
        LocalDateTime.of(2026, 12, 24, 10, 30),
        FocusRecordType.STOPWATCH, null, null, false, false);
    assertThrows(DomainValidationException.class, () -> useCase.execute(user.getId(), tooLongManual));

    // 3. Cronômetro ao vivo (anchorToServerTime = true) > 4 horas -> PERMITIDO (Decisão §6.2)
    CreateFocusRecordCommand longLiveTimer = new CreateFocusRecordCommand(
        activityId, null, null, "Live longo",
        LocalDateTime.of(2026, 12, 24, 6, 0),
        LocalDateTime.of(2026, 12, 24, 11, 0),
        FocusRecordType.STOPWATCH, null, null, false, true);
    FocusRecord liveSaved = useCase.execute(user.getId(), longLiveTimer);
    assertEquals(300, liveSaved.getDurationMinutes());

    // 4. Sobreposição de intervalo -> bloqueado
    when(focusRepo.existsOverlappingProductiveRecord(eq(user.getId()), any(), any(), eq(null))).thenReturn(true);
    CreateFocusRecordCommand overlapping = new CreateFocusRecordCommand(
        activityId, null, null, "Overlap",
        LocalDateTime.of(2026, 12, 24, 10, 0),
        LocalDateTime.of(2026, 12, 24, 10, 30),
        FocusRecordType.STOPWATCH, null, null, false, false);
    assertThrows(DomainValidationException.class, () -> useCase.execute(user.getId(), overlapping));

    // 5. Sessão curta de 30s (0 min) NÃO infla task.totalFocusMinutes com +1
    when(focusRepo.existsOverlappingProductiveRecord(eq(user.getId()), any(), any(), eq(null))).thenReturn(false);
    Todo todo = new Todo(
        UUID.randomUUID(), UUID.randomUUID(), user.getId(), "Ler", null, 0,
        TaskPriority.Low, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING, TaskType.TODO,
        false, LocalDate.of(2026, 12, 25), LocalDateTime.now(FIXED_CLOCK), List.of(),
        TodoReminderType.NONE, null, null);
    when(taskRepo.findById(todo.getId())).thenReturn(Optional.of(todo));

    useCase.execute(user.getId(), new CreateFocusRecordCommand(
        null, null, todo.getId(), "30s",
        LocalDateTime.of(2026, 12, 24, 11, 0, 0),
        LocalDateTime.of(2026, 12, 24, 11, 0, 30),
        FocusRecordType.STOPWATCH, null, null, false, false));
    assertEquals(0, todo.getTotalFocusMinutes());
  }

  @Test
  @DisplayName("ReverseTransactionUseCase deve bloquear caixa aberta, cupom parcialmente usado e dívida alterada/Hardcore")
  void reverseTransactionShouldBlockExploits() {
    User user = UserTestBuilder.aUser().withCoins(new BigDecimal("10.00")).build();
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    RewardRepository rewardRepo = mock(RewardRepository.class);
    InventoryItemRepository invRepo = mock(InventoryItemRepository.class);
    FocusRecordRepository focusRepo = mock(FocusRecordRepository.class);
    when(userRepo.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));

    ReverseTransactionUseCase reverseUseCase = new ReverseTransactionUseCase(
        txRepo, userRepo, rewardRepo, invRepo, focusRepo, FIXED_CLOCK);

    // 1. Item oriundo de Caixa Misteriosa aberta
    UUID boxItemId = UUID.randomUUID();
    InventoryItem openedBoxItem = new InventoryItem(
        boxItemId, user.getId(), UUID.randomUUID(), "Prêmio", new BigDecimal("20.00"),
        RewardType.SINGLE_USE, InventoryItemStatus.AVAILABLE, 0, "gift", null, null, LocalDateTime.now(FIXED_CLOCK));
    openedBoxItem.markOpenedFromMysteryBox();
    TransactionHistory boxBuyTx = new TransactionHistory(
        UUID.randomUUID(), user.getId(), null, new BigDecimal("-20.00"), 0, new BigDecimal("20.00"),
        TransactionType.REWARD_BOUGHT, "Caixa", "gift", null, null, null, null, null, null, null,
        RewardType.MISTERY_BOX, null, null, null, null, null,
        LocalDateTime.now(FIXED_CLOCK),
        TransactionReversalPayload.toJson(TransactionReversalPayload.forRewardPurchase(boxItemId)),
        null);
    when(txRepo.findByIdAndUserId(boxBuyTx.getId(), user.getId())).thenReturn(Optional.of(boxBuyTx));
    when(invRepo.findByIdForUpdate(boxItemId)).thenReturn(Optional.of(openedBoxItem));
    assertThrows(DomainValidationException.class, () -> reverseUseCase.execute(boxBuyTx.getId(), user.getId()));

    // 2. Cupom TIME_BASED com saldo reduzido em relação ao original
    UUID couponId = UUID.randomUUID();
    InventoryItem partiallyUsed = new InventoryItem(
        couponId, user.getId(), UUID.randomUUID(), "Cupom", new BigDecimal("15.00"),
        RewardType.TIME_BASED, InventoryItemStatus.AVAILABLE, 0, "clock", null, 1200,
        LocalDateTime.now(FIXED_CLOCK), null, null, null, null, null, 1800);
    assertTrue(TransactionReversibilityEvaluator.isCouponPartiallyUsed(partiallyUsed));

    // 3. DEBT_PAID em que a dívida foi elevada para Hardcore ou teve preço aumentado
    UUID debtId = UUID.randomUUID();
    Reward beforeDebt = new Reward(
        debtId, user.getId(), "Dívida", new BigDecimal("50.00"), List.of(), RewardType.SINGLE_USE,
        0, "card", null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.CONSTRUCTIVE,
        LocalDate.of(2026, 12, 20), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, false);
    Reward afterHardcore = new Reward(
        debtId, user.getId(), "Dívida", new BigDecimal("40.00"), List.of(), RewardType.SINGLE_USE,
        0, "card", null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.CONSTRUCTIVE,
        LocalDate.of(2026, 12, 20), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, true);
    TransactionReversalPayload debtPayload = TransactionReversalPayload.forDebtPayment(beforeDebt, false);
    assertFalse(TransactionReversibilityEvaluator.isDebtPaidReversalAllowed(debtPayload, afterHardcore));

    TransactionHistory debtTx = new TransactionHistory(
        UUID.randomUUID(), user.getId(), debtId, new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.DEBT_PAID, "Dívida", "card", null, null, null, null, null, null, null,
        RewardType.SINGLE_USE, null, null, new BigDecimal("50.00"), BigDecimal.ZERO, new BigDecimal("40.00"),
        LocalDateTime.now(FIXED_CLOCK), TransactionReversalPayload.toJson(debtPayload), null);
    when(txRepo.findByIdAndUserId(debtTx.getId(), user.getId())).thenReturn(Optional.of(debtTx));
    when(txRepo.findLatestNonReversedDebtPaymentStatusByReferenceIds(eq(user.getId()), anyCollection()))
        .thenReturn(Map.of(debtId, new ActiveDebtPayment(debtTx.getId(), false)));
    when(rewardRepo.findById(debtId)).thenReturn(Optional.of(afterHardcore));
    assertThrows(DomainValidationException.class, () -> reverseUseCase.execute(debtTx.getId(), user.getId()));
  }

  @Test
  @DisplayName("Reward, InventoryItem, FocusRecordJpaRepository, ChangeTaskStatus, Task, Daily, Todo, Habit e UserStats")
  void domainAndRepositoryInvariantsShouldHold() throws Exception {
    // 1. Reward duração de cupom limitada e InventoryItem overflow + cap no original
    assertThrows(DomainValidationException.class, () -> new Reward(
        UUID.randomUUID(), UUID.randomUUID(), "Excesso", BigDecimal.TEN, List.of(),
        RewardType.TIME_BASED, 0, "clock", null, RewardCategory.ENTERTAINMENT, 20000, null));

    InventoryItem coupon = new InventoryItem(
        UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "Cupom", BigDecimal.TEN,
        RewardType.TIME_BASED, InventoryItemStatus.IN_FOCUS, 0, "clock", null, 1800,
        LocalDateTime.now(FIXED_CLOCK), null, null, null, null, null, 1800);
    assertThrows(DomainValidationException.class, () -> coupon.deductTime(Integer.MAX_VALUE));
    assertThrows(DomainValidationException.class, () -> coupon.refundTime(Integer.MAX_VALUE));
    coupon.refundSeconds(600);
    assertEquals(Optional.of(1800), coupon.getRemainingSeconds());

    // 2. FocusRecordJpaRepository não pode limpar taskLinkLocked ao anular taskId
    Method nullifyOne = FocusRecordJpaRepository.class.getMethod("nullifyTaskId", UUID.class);
    Method nullifyMany = FocusRecordJpaRepository.class.getMethod("nullifyTaskIdIn", Collection.class);
    assertFalse(nullifyOne.getAnnotation(Query.class).value().contains("taskLinkLocked = false"));
    assertFalse(nullifyMany.getAnnotation(Query.class).value().contains("taskLinkLocked = false"));

    // 3. ChangeTaskStatusUseCase rejeita status não suportados
    TaskRepository taskRepo = mock(TaskRepository.class);
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    User user = UserTestBuilder.aUser().build();
    Todo todo = new Todo(
        UUID.randomUUID(), UUID.randomUUID(), user.getId(), "Afazer", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.HARD, TaskStatus.PENDING, TaskType.TODO,
        true, LocalDate.of(2026, 12, 20), LocalDateTime.now(FIXED_CLOCK), List.of(),
        TodoReminderType.NONE, null, null);
    when(userRepo.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
    when(taskRepo.findById(todo.getId())).thenReturn(Optional.of(todo));
    ChangeTaskStatusUseCase statusUseCase = new ChangeTaskStatusUseCase(taskRepo, txRepo, userRepo);
    assertThrows(DomainValidationException.class,
        () -> statusUseCase.execute(todo.getId(), user.getId(), TaskStatus.IN_PROGRESS));
    assertThrows(DomainValidationException.class,
        () -> statusUseCase.execute(todo.getId(), user.getId(), TaskStatus.CANCELED));

    // 4. Task Hardcore vencida bloqueia downgrade de dificuldade
    assertThrows(DomainValidationException.class, () -> todo.updateBaseDetails(
        "Afazer", null, TaskPriority.MEDIUM, TaskDifficulty.EASY, List.of(), true, LocalDate.of(2026, 12, 24)));

    // 5. Todo concluído bloqueia alteração de dueDate
    Todo completedTodo = new Todo(
        UUID.randomUUID(), UUID.randomUUID(), user.getId(), "Feito", null, 0,
        TaskPriority.Low, List.of(), TaskDifficulty.EASY, TaskStatus.COMPLETED, TaskType.TODO,
        false, LocalDate.of(2026, 12, 24), LocalDateTime.now(FIXED_CLOCK), List.of(),
        TodoReminderType.NONE, null, LocalDateTime.now(FIXED_CLOCK));
    assertThrows(DomainValidationException.class, () -> completedTodo.updateTodoDetails(
        LocalDate.of(2026, 12, 28), null, TodoReminderType.NONE, null, false, LocalDate.of(2026, 12, 24)));

    // 6. Daily.updateDailyDetails valida antes de mutar e preserva highestStreakPreviouslyAchieved
    Daily daily = new Daily(
        UUID.randomUUID(), UUID.randomUUID(), user.getId(), "Diária", null, 0,
        TaskPriority.Low, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING, TaskType.DAILY,
        false, LocalDate.of(2026, 12, 24), LocalDateTime.now(FIXED_CLOCK), List.of(),
        5, LocalDate.of(2026, 12, 1), DailyRepeatType.DAILY, 1, null, null, null);
    assertThrows(DomainValidationException.class, () -> daily.updateDailyDetails(
        null, DailyRepeatType.WEEKLY, 1, List.of(), null, LocalDate.of(2026, 12, 24)));
    assertEquals(DailyRepeatType.DAILY, daily.getRepeatType(), "Não deve mutar repeatType após erro de validação");

    daily.restoreHighestStreak(5);
    daily.restoreHighestStreakPreviouslyAchieved(true);
    daily.revertCompletion(null, true);
    assertEquals(5, daily.getHighestStreak());

    // 7. Habit: 1ª execução do dia paga 100% (decaimento intradiário) e penalidade não é suavizada por streak alto
    Habit habit = new Habit(
        UUID.randomUUID(), UUID.randomUUID(), user.getId(), "Fumar", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING, TaskType.HABIT,
        false, null, LocalDateTime.now(FIXED_CLOCK), List.of(),
        6, HabitType.BOTH, HabitResetCounter.DAILY, HabitImportanceType.HIGH,
        LocalDateTime.of(2026, 12, 23, 20, 0));
    var rewardDay7 = habit.calculateReward(LocalDate.of(2026, 12, 24));
    assertEquals(25, rewardDay7.xp()); // 1ª execução do dia paga 100% independentemente da ofensiva
    assertEquals(19, habit.calculateRewardForToday(1).xp()); // 2ª execução no mesmo dia: 25 * 0.75 = 18.75 -> 19 (HALF_UP)
    var penaltyHighStreak = habit.calculatePenalty(LocalDate.of(2026, 12, 24));
    assertEquals(12, penaltyHighStreak.xp()); // 50% de 25 base = 12 (não reduzido pelo decaimento)
    assertEquals(new BigDecimal("1.88"), penaltyHighStreak.coins()); // 50% de 3.75 = 1.875 -> 1.88

    // 8. UserStats.incrementStreakForDate reinicia para 1 após hiato > 1 dia
    user.getStats().incrementStreakForDate(LocalDate.of(2026, 12, 10));
    user.getStats().incrementStreakForDate(LocalDate.of(2026, 12, 11));
    assertEquals(2, user.getStats().getCurrentStreak());
    user.getStats().incrementStreakForDate(LocalDate.of(2026, 12, 15));
    assertEquals(1, user.getStats().getCurrentStreak());
  }

  @Test
  @DisplayName("Regressões Wave 4: streak legado, Habit SAME_CYCLE, Focus 10m/1x25m, Todo Hardcore vencido, reversão 30s, ITEM_DISCARDED e dívida alterada")
  void wave4EconomyAndTaskRegressionsShouldPass() {
    LocalDate today = LocalDate.of(2026, 12, 24);

    // 1. GlobalStreakSupport preserva e incrementa streak legado (lastStreakDate == null && currentStreak == 5)
    User legacyUser = UserTestBuilder.aUser().build();
    legacyUser.setCurrentStreak(5);
    legacyUser.setLastStreakDate(null);
    TransactionHistoryRepository txRepo = mock(TransactionHistoryRepository.class);
    FocusRecordRepository focusRepo = mock(FocusRecordRepository.class);
    when(txRepo.hasCompletedTasksYesterday(legacyUser.getId(), ZoneOffset.UTC)).thenReturn(true);
    GlobalStreakSupport.incrementTodayStreakIfYesterdayVerified(legacyUser, ZoneOffset.UTC, today, txRepo, focusRepo);
    assertEquals(6, legacyUser.getCurrentStreak());
    assertEquals(today, legacyUser.getLastStreakDate());

    // 2. Habit.calculateReward no clique #2 de SAME_CYCLE (DAILY e WEEKLY) não antecipa decaimento
    Habit dailyHabitSameCycle = new Habit(
        UUID.randomUUID(), UUID.randomUUID(), legacyUser.getId(), "Água", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING, TaskType.HABIT,
        false, null, LocalDateTime.now(FIXED_CLOCK), List.of(),
        6, HabitType.POSITIVE, HabitResetCounter.DAILY, HabitImportanceType.HIGH,
        LocalDateTime.of(2026, 12, 24, 8, 0));
    var dailyClick2 = dailyHabitSameCycle.calculateReward(today);
    assertEquals(25, dailyClick2.xp());
    assertEquals(new BigDecimal("3.75"), dailyClick2.coins());

    Habit weeklyHabitSameCycle = new Habit(
        UUID.randomUUID(), UUID.randomUUID(), legacyUser.getId(), "Treino", null, 0,
        TaskPriority.MEDIUM, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING, TaskType.HABIT,
        false, null, LocalDateTime.now(FIXED_CLOCK), List.of(),
        1, HabitType.POSITIVE, HabitResetCounter.WEEKLY, HabitImportanceType.HIGH,
        LocalDateTime.of(2026, 12, 22, 9, 0)); // mesma semana ISO de 2026-12-24
    var weeklyClick2 = weeklyHabitSameCycle.calculateReward(today);
    assertEquals(25, weeklyClick2.xp());
    assertEquals(new BigDecimal("3.75"), weeklyClick2.coins());

    // 3. FocusRewardCalculator bloqueia bypass < 15m (10m alegando 1x25m cai no fallback anti-exploit)
    FocusRecord spoofedPomo = new FocusRecord(
        UUID.randomUUID(), legacyUser.getId(), UUID.randomUUID(), null, null, null, null,
        LocalDateTime.of(2026, 12, 24, 10, 0),
        LocalDateTime.of(2026, 12, 24, 10, 10),
        FocusRecordType.POMO, 1, 25, 0, BigDecimal.ZERO);
    FocusReward spoofedReward = FocusRewardCalculator.calculate(spoofedPomo, 0);
    assertEquals(2, spoofedReward.xp());
    assertEquals(new BigDecimal("0.10"), spoofedReward.coins());

    // 4. CreateFocusRecordUseCase não credita pomodoro impossível (10m alegando 1x25m) em totalPomodorosCompleted
    User pomoUser = UserTestBuilder.aUser().build();
    pomoUser.setTimezone("UTC");
    UUID pomoActId = UUID.randomUUID();
    FocusActivity pomoAct = new FocusActivity(
        pomoActId, pomoUser.getId(), "Foco", "timer", 0, FocusRecordType.POMO, 25, LocalDateTime.now(FIXED_CLOCK));
    FocusRecordRepository createFocusRepo = mock(FocusRecordRepository.class);
    FocusActivityRepository actRepo = mock(FocusActivityRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    when(userRepo.findByIdForUpdate(pomoUser.getId())).thenReturn(Optional.of(pomoUser));
    when(actRepo.findById(pomoActId)).thenReturn(Optional.of(pomoAct));
    when(actRepo.findAllByUserIdOrderByOrderIndex(pomoUser.getId())).thenReturn(List.of(pomoAct));
    when(createFocusRepo.save(any(FocusRecord.class))).thenAnswer(inv -> inv.getArgument(0));
    CreateFocusRecordUseCase createFocusUseCase = new CreateFocusRecordUseCase(
        createFocusRepo, mock(InventoryItemRepository.class), actRepo, mock(TransactionHistoryRepository.class), userRepo);
    createFocusUseCase.setClock(FIXED_CLOCK);
    createFocusUseCase.execute(pomoUser.getId(), new CreateFocusRecordCommand(
        pomoActId, null, null, "10m claim",
        LocalDateTime.of(2026, 12, 24, 9, 0),
        LocalDateTime.of(2026, 12, 24, 9, 10),
        FocusRecordType.POMO, 1, 25, false, false));
    assertEquals(0, pomoUser.getStats().getTotalPomodorosCompleted());

    // 5. UpdateTaskUseCase permite ativar Hardcore enquanto estende dueDate de Todo vencido não-Hardcore
    User taskUser = UserTestBuilder.aUser().build();
    taskUser.setTimezone("UTC");
    Todo overdueNormalTodo = new Todo(
        UUID.randomUUID(), UUID.randomUUID(), taskUser.getId(), "Pagar conta", null, 0,
        TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM, TaskStatus.PENDING, TaskType.TODO,
        false, LocalDate.of(2026, 12, 20), LocalDateTime.now(FIXED_CLOCK), List.of(),
        TodoReminderType.NONE, null, null);
    TaskRepository taskRepo = mock(TaskRepository.class);
    UserRepository taskUserRepo = mock(UserRepository.class);
    when(taskRepo.findById(overdueNormalTodo.getId())).thenReturn(Optional.of(overdueNormalTodo));
    when(taskRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));
    when(taskUserRepo.findById(taskUser.getId())).thenReturn(Optional.of(taskUser));
    UpdateTaskUseCase updateTaskUseCase = new UpdateTaskUseCase(
        taskRepo, taskUserRepo, mock(com.habitparty.application.ports.EmailDispatchLogRepository.class), FIXED_CLOCK);
    UpdateTaskCommand enableHardcoreCmd = new UpdateTaskCommand(
        "Pagar conta", null, TaskPriority.HIGH, List.of(), TaskDifficulty.MEDIUM,
        true, LocalDate.of(2026, 12, 26),
        null, null, null, null, null, null, null, null,
        TodoReminderType.NONE, null, false);
    Todo updatedTodo = (Todo) updateTaskUseCase.execute(overdueNormalTodo.getId(), taskUser.getId(), enableHardcoreCmd);
    assertTrue(updatedTodo.isHardcoreModeEnabled());
    assertEquals(Optional.of(LocalDate.of(2026, 12, 26)), updatedTodo.getDueDate());

    // 6. FocusRecordReversalSupport não subtrai 1m ao estornar sessão de 30s (0 min)
    Todo linkedTodo = new Todo(
        UUID.randomUUID(), UUID.randomUUID(), taskUser.getId(), "Estudar", null, 0,
        TaskPriority.Low, List.of(), TaskDifficulty.EASY, TaskStatus.PENDING, TaskType.TODO,
        false, LocalDate.of(2026, 12, 25), LocalDateTime.now(FIXED_CLOCK), List.of(),
        TodoReminderType.NONE, null, null);
    linkedTodo.addFocusSession(10, 0);
    FocusRecord thirtySec = new FocusRecord(
        UUID.randomUUID(), taskUser.getId(), null, null, linkedTodo.getId(), "Estudar", "30s",
        LocalDateTime.of(2026, 12, 24, 11, 0, 0),
        LocalDateTime.of(2026, 12, 24, 11, 0, 30),
        FocusRecordType.STOPWATCH, null, null, 0, BigDecimal.ZERO);
    TaskRepository reversalTaskRepo = mock(TaskRepository.class);
    when(reversalTaskRepo.findById(linkedTodo.getId())).thenReturn(Optional.of(linkedTodo));
    FocusRecordReversalSupport.revertDeletedRecords(
        taskUser.getId(), List.of(thirtySec), null, null, null, reversalTaskRepo, null, FIXED_CLOCK);
    assertEquals(10, linkedTodo.getTotalFocusMinutes());

    // 7. ListUserTransactionsUseCase aceita rewardType/rewardCategory em ITEM_DISCARDED e tab=BACKPACK
    var discardedFilter = ListUserTransactionsUseCase.buildFilter(
        "BACKPACK", null, null, null, null, null, null,
        "TIME_BASED", "ENTERTAINMENT", true, null, "ITEM_DISCARDED", null, "VISIBLE",
        FIXED_CLOCK, ZoneOffset.UTC);
    assertEquals(List.of(TransactionType.ITEM_DISCARDED), discardedFilter.types());
    assertEquals(RewardType.TIME_BASED, discardedFilter.rewardType());
    assertEquals("ENTERTAINMENT", discardedFilter.rewardCategory());

    var backpackTabFilter = ListUserTransactionsUseCase.buildFilter(
        "BACKPACK", null, null, null, null, null, null,
        "SINGLE_USE", "CONSTRUCTIVE", true, null, null, null, "VISIBLE",
        FIXED_CLOCK, ZoneOffset.UTC);
    assertEquals(RewardType.SINGLE_USE, backpackTabFilter.rewardType());
    assertEquals("CONSTRUCTIVE", backpackTabFilter.rewardCategory());

    // 8. ReverseTransactionUseCase bloqueia alteração de principal da dívida para baixo (30 != 40)
    UUID debtId = UUID.randomUUID();
    Reward debtBefore = new Reward(
        debtId, taskUser.getId(), "Dívida", new BigDecimal("50.00"), List.of(), RewardType.SINGLE_USE,
        0, "card", null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.SINGLE_USE,
        LocalDate.of(2026, 12, 20), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, false);
    Reward debtEditedDown = new Reward(
        debtId, taskUser.getId(), "Dívida", new BigDecimal("30.00"), List.of(), RewardType.SINGLE_USE,
        0, "card", null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.SINGLE_USE,
        LocalDate.of(2026, 12, 20), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, false);
    TransactionReversalPayload debtPay = TransactionReversalPayload.forDebtPayment(debtBefore, false);
    assertFalse(TransactionReversibilityEvaluator.isDebtPaidReversalAllowed(
        debtPay, debtEditedDown, new BigDecimal("10.00")));
    assertTrue(TransactionReversibilityEvaluator.isDebtPaidReversalAllowed(
        debtPay,
        new Reward(debtId, taskUser.getId(), "Dívida", new BigDecimal("40.00"), List.of(), RewardType.SINGLE_USE,
            0, "card", null, RewardCategory.DEBT, null, null, null, DebtReferenceProfile.SINGLE_USE,
            LocalDate.of(2026, 12, 20), new BigDecimal("0.0500"), new BigDecimal("2.0000"), 1, false),
        new BigDecimal("10.00")));
  }
}
