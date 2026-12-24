package com.habitparty.application.usecases;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.lang.reflect.Method;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;
import org.springframework.jdbc.core.JdbcTemplate;

import com.habitparty.adapters.out.persistence.PaymentEventPersistenceAdapter;
import com.habitparty.adapters.out.persistence.UserAchievementAdapter;
import com.habitparty.adapters.out.persistence.entities.ProcessedPaymentEventJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.UserAchievementMapper;
import com.habitparty.adapters.out.persistence.repository.ProcessedPaymentEventJpaRepository;
import com.habitparty.adapters.out.persistence.repository.TaskJpaRepository;
import com.habitparty.adapters.out.persistence.repository.TransactionHistoryJpaRepository;
import com.habitparty.adapters.out.persistence.repository.UserAchievementJpaRepository;
import com.habitparty.application.ports.AdminMetricsRepository;
import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.PaymentEventRepository;
import com.habitparty.application.ports.PaymentWebhookEvent;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TransactionCsvExporterPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.admin.GetAdminOverviewUseCase;
import com.habitparty.application.usecases.inventory.ListUserInventoryUseCase;
import com.habitparty.application.usecases.payment.ProcessStripeWebhookUseCase;
import com.habitparty.application.usecases.task.SendTaskRemindersUseCase;
import com.habitparty.application.usecases.transaction.ListUserTransactionsUseCase;
import com.habitparty.application.ports.TransactionHistoryRepository.TransactionHistoryFilter;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserSubscription;
import com.habitparty.core.domain.entities.achievement.UserAchievement;
import com.habitparty.core.domain.enums.PaymentEventStatus;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.support.UserTestBuilder;

class Wave3PerformanceAndBillingTest {

  private static final Clock FIXED_CLOCK =
      Clock.fixed(Instant.parse("2026-12-24T12:00:00Z"), ZoneOffset.UTC);

  @Test
  @DisplayName("UserSubscription.prepaidDaysBonus preserva dias Pix durante syncActiveSubscription e cancelSubscription sem transformar dias Stripe em pré-pago")
  void prepaidDaysBonusShouldSurviveStripeSyncAndCancel() {
    UUID userId = UUID.randomUUID();
    LocalDateTime stripeCycleEnd = LocalDateTime.now().plusDays(30);
    UserSubscription sub = new UserSubscription(
        userId, true, false, "cus_1", "sub_1", SubscriptionStatus.ACTIVE,
        stripeCycleEnd, null, false, LocalDateTime.now());

    // Compra 7 dias via Pix sobre assinatura Stripe ativa
    sub.extendSubscriptionDays(7);
    assertEquals(7, sub.getPrepaidDaysBonus());
    assertTrue(sub.getPrepaidEndsAt().isBefore(LocalDateTime.now().plusDays(9)));

    // Sync Stripe do ciclo mensal (30 dias) preserva os +7 dias de bônus Pix (37 dias no total)
    sub.syncActiveSubscription("cus_1", "sub_1", stripeCycleEnd, false);
    assertTrue(sub.getSubscriptionEndsAt().isAfter(stripeCycleEnd.plusDays(6)));
    assertFalse(sub.getSubscriptionEndsAt().isAfter(stripeCycleEnd.plusDays(8)));

    // Renovação Stripe para próximo mês mantém os +7 dias de bônus até cancelamento
    LocalDateTime nextCycleEnd = stripeCycleEnd.plusDays(30);
    sub.syncActiveSubscription("cus_1", "sub_1", nextCycleEnd, true);
    assertTrue(sub.isCancelAtPeriodEnd());
    assertTrue(sub.getSubscriptionEndsAt().isAfter(nextCycleEnd.plusDays(6)));

    // Ao cancelar, converte prepaidDaysBonus em prepaidEndsAt concreto e zera o contador
    sub.cancelSubscription();
    assertEquals(0, sub.getPrepaidDaysBonus());
    assertTrue(sub.isPremium());
    assertTrue(sub.getPrepaidEndsAt().isAfter(LocalDateTime.now().plusDays(6)));
  }

  @Test
  @DisplayName("ListUserInventoryUseCase deve rejeitar CONSUMED e DISCARDED em GET /inventory")
  void listUserInventoryShouldRejectPastStatuses() {
    User user = UserTestBuilder.aUser().build();
    InventoryItemRepository invRepo = mock(InventoryItemRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    when(userRepo.findById(user.getId())).thenReturn(Optional.of(user));

    ListUserInventoryUseCase useCase = new ListUserInventoryUseCase(invRepo, userRepo);
    assertThrows(DomainValidationException.class, () -> useCase.execute(user.getId(), "CONSUMED"));
    assertThrows(DomainValidationException.class, () -> useCase.execute(user.getId(), "DISCARDED"));
    useCase.execute(user.getId(), "IN_FOCUS");
    verify(invRepo).findByUserIdAndStatusIn(eq(user.getId()), any());
  }

  @Test
  @DisplayName("ListUserTransactionsUseCase preserva rewardType/rewardCategory quando eventType é REWARD_BOUGHT ou DEBT_PAID")
  void listUserTransactionsShouldPreserveRewardFiltersForShoppingEventTypes() {
    TransactionHistoryFilter filter = ListUserTransactionsUseCase.buildFilter(
        "ALL", null, null, null, null, null, null,
        "TIME_BASED", "ENTERTAINMENT", true, null, "REWARD_BOUGHT", null, "VISIBLE",
        FIXED_CLOCK, ZoneOffset.UTC);

    assertEquals(List.of(TransactionType.REWARD_BOUGHT), filter.types());
    assertEquals(RewardType.TIME_BASED, filter.rewardType());
    assertEquals("ENTERTAINMENT", filter.rewardCategory());
  }

  @Test
  @DisplayName("GetAdminOverviewUseCase usa cache Caffeine de 60s evitando consultas repetidas")
  void adminOverviewShouldCacheResult() {
    UserRepository userRepo = mock(UserRepository.class);
    EmailDispatchLogRepository emailRepo = mock(EmailDispatchLogRepository.class);
    AdminMetricsRepository metricsRepo = mock(AdminMetricsRepository.class);

    when(userRepo.summarizeAdminUserStats()).thenReturn(
        Optional.of(new UserRepository.AdminUserStatsSummary(10, 8, 2, 1, 1, 9)));
    when(metricsRepo.countTotalTasks()).thenReturn(50L);
    when(metricsRepo.countTotalActiveTasks()).thenReturn(20L);
    when(metricsRepo.calculateTotalDatabaseStorageBytes()).thenReturn(1024L);

    GetAdminOverviewUseCase useCase = new GetAdminOverviewUseCase(
        userRepo, emailRepo, metricsRepo, 3000, 16, FIXED_CLOCK);

    var first = useCase.execute();
    var second = useCase.execute();
    assertEquals(first.totalUsers(), second.totalUsers());
    verify(metricsRepo, times(1)).calculateTotalDatabaseStorageBytes();
  }

  @Test
  @DisplayName("UserAchievementAdapter.saveAll deve usar batchUpdate do JdbcTemplate e retornar apenas linhas inseridas")
  void userAchievementAdapterShouldBatchInsertWithoutLoopClear() {
    UserAchievementJpaRepository jpaRepo = mock(UserAchievementJpaRepository.class);
    JdbcTemplate jdbc = mock(JdbcTemplate.class);
    UserAchievementAdapter adapter = new UserAchievementAdapter(
        jpaRepo, org.mapstruct.factory.Mappers.getMapper(UserAchievementMapper.class));
    adapter.setJdbcTemplate(jdbc);

    UUID userId = UUID.randomUUID();
    UserAchievement a1 = UserAchievement.createNewlyUnlocked(userId, UUID.randomUUID());
    UserAchievement a2 = UserAchievement.createNewlyUnlocked(userId, UUID.randomUUID());

    when(jdbc.batchUpdate(any(String.class), any(List.class))).thenReturn(new int[]{1, 0});

    List<UserAchievement> saved = adapter.saveAll(List.of(a1, a2));
    assertEquals(1, saved.size());
    assertEquals(a1.getAchievementId(), saved.get(0).getAchievementId());
    verify(jpaRepo, times(0)).insertIfAbsent(any(), any(), any(), eq(false));
  }

  @Test
  @DisplayName("SendTaskRemindersUseCase deve solicitar lote paginado (MAX_REMINDERS_PER_RUN=100)")
  void sendTaskRemindersShouldQueryWithBatchLimit() {
    TaskRepository taskRepo = mock(TaskRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    EmailDispatchLogRepository emailLogRepo = mock(EmailDispatchLogRepository.class);
    when(taskRepo.findPendingEmailReminders(any(), any(), eq(SendTaskRemindersUseCase.MAX_REMINDERS_PER_RUN)))
        .thenReturn(List.of());

    SendTaskRemindersUseCase useCase = new SendTaskRemindersUseCase(
        taskRepo, userRepo, mock(com.habitparty.application.ports.EmailSenderPort.class), emailLogRepo, FIXED_CLOCK);
    assertEquals(0, useCase.execute());
    verify(taskRepo).findPendingEmailReminders(any(), any(), eq(100));
  }

  @Test
  @DisplayName("Queries corrigidas: resetDailyMetricsByUserId, aggregateForRetrospective, ORDER BY de dívidas e default CSV sem loop")
  void queryBugsAndCsvDefaultShouldBeFixed() throws Exception {
    Method resetDaily = TaskJpaRepository.class.getMethod("resetDailyMetricsByUserId", UUID.class);
    String resetQuery = resetDaily.getAnnotation(Query.class).value();
    assertTrue(resetQuery.contains("previousStreakBeforeBreak = 0"));
    assertTrue(resetQuery.contains("streakBrokenOnDate = null"));
    assertTrue(resetQuery.contains("highestStreakPreviouslyAchieved = false"));

    Method aggRetro = TransactionHistoryJpaRepository.class.getMethod(
        "aggregateForRetrospective", UUID.class, Collection.class, Collection.class, LocalDateTime.class, LocalDateTime.class);
    String aggQuery = aggRetro.getAnnotation(Query.class).value();
    assertFalse(aggQuery.contains("effortUnitsSnapshot > 1"));

    Method activeDebt = TransactionHistoryJpaRepository.class.getMethod(
        "findActiveDebtPaymentsByUserIdAndReferenceIdsOrderByCreatedAtDesc", UUID.class, Collection.class);
    assertTrue(activeDebt.getAnnotation(Query.class).value().contains("ORDER BY t.createdAt DESC, t.id DESC"));

    TransactionCsvExporterPort stub = (provider, batch, opts, writer, onBefore) -> {};
    assertThrows(UnsupportedOperationException.class, () -> stub.exportTransactionsByLastItem(
        last -> List.of(), 10, null, null, () -> {}));
  }

  @Test
  @DisplayName("Regressões Wave 4 Billing: refund Pix, dispute sem userId, sub.deleted preserva bônus, checkout fora de ordem, cancelAtPeriodEnd protegido e PaymentEventPersistenceAdapter")
  void wave4BillingAndWebhookRegressionsShouldPass() {
    UserRepository userRepo = mock(UserRepository.class);
    PaymentEventRepository eventRepo = mock(PaymentEventRepository.class);
    when(eventRepo.claimEvent(any(), any(), any())).thenReturn(true);
    when(userRepo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    ProcessStripeWebhookUseCase webhookUseCase = new ProcessStripeWebhookUseCase(userRepo, eventRepo);

    // 1. charge.refunded de compra Pix Founder revoga prepaidEndsAt, isPremium e isFounder
    User pixFounder = UserTestBuilder.aUser().build();
    pixFounder.setStripeCustomerId("cus_pix_f");
    pixFounder.grantFounderStatus();
    pixFounder.extendSubscriptionDays(365);
    assertTrue(pixFounder.isPremium());
    assertTrue(pixFounder.isFounder());
    when(userRepo.findByStripeCustomerId("cus_pix_f")).thenReturn(Optional.of(pixFounder));
    when(userRepo.findByIdForUpdate(pixFounder.getId())).thenReturn(Optional.of(pixFounder));

    webhookUseCase.execute(new PaymentWebhookEvent.ChargeRefundedOrDisputed(
        "evt_refund_pix", "charge.refunded", "cus_pix_f", "pi_1",
        Instant.parse("2026-12-24T12:00:00Z"), Map.of("plan", "FOUNDER_ANNUAL")));
    assertFalse(pixFounder.isPremium());
    assertFalse(pixFounder.isFounder());
    assertEquals(null, pixFounder.getPrepaidEndsAt());
    assertEquals(SubscriptionStatus.CANCELED, pixFounder.getSubscriptionStatus());

    // 2. charge.dispute.created sem usuário localizado é gravado como IGNORED (nunca PROCESSED)
    webhookUseCase.execute(new PaymentWebhookEvent.ChargeRefundedOrDisputed(
        "evt_dispute_missing", "charge.dispute.created", null, "pi_missing",
        Instant.parse("2026-12-24T12:05:00Z"), Map.of()));
    verify(eventRepo).recordEvent(
        eq("evt_dispute_missing"),
        eq("charge.dispute.created"),
        eq(null),
        eq(PaymentEventStatus.IGNORED),
        eq("Usuário não localizado para charge/dispute"));

    // 3. customer.subscription.deleted converte prepaidDaysBonus em prepaidEndsAt, zera bônus e limpa stripeSubscriptionId
    User subWithBonus = UserTestBuilder.aUser().build();
    subWithBonus.activateSubscription("cus_b", "sub_b", LocalDateTime.now().plusDays(30));
    subWithBonus.extendSubscriptionDays(10);
    assertEquals(10, subWithBonus.getSubscription().getPrepaidDaysBonus());
    when(userRepo.findByIdForUpdate(subWithBonus.getId())).thenReturn(Optional.of(subWithBonus));

    webhookUseCase.execute(new PaymentWebhookEvent.SubscriptionDeleted(
        "evt_sub_del_bonus", "sub_b", "cus_b", subWithBonus.getId(), Map.of(),
        Instant.parse("2026-12-24T12:10:00Z")));
    assertEquals(SubscriptionStatus.CANCELED, subWithBonus.getSubscriptionStatus());
    assertEquals(null, subWithBonus.getStripeSubscriptionId());
    assertEquals(0, subWithBonus.getSubscription().getPrepaidDaysBonus());
    assertTrue(subWithBonus.isPremium());
    assertTrue(subWithBonus.getPrepaidEndsAt().isAfter(LocalDateTime.now().plusDays(8)));

    // 4. Out-of-order checkout.session.completed (mode=subscription) não ressuscita assinatura cancelada
    User canceledUser = UserTestBuilder.aUser().build();
    canceledUser.setSubscriptionStatus(SubscriptionStatus.CANCELED);
    canceledUser.setLastStripeEventCreatedAt(Instant.parse("2026-12-24T12:30:00Z"));
    when(userRepo.findByIdForUpdate(canceledUser.getId())).thenReturn(Optional.of(canceledUser));

    webhookUseCase.execute(new PaymentWebhookEvent.CheckoutCompleted(
        "evt_chk_late", "cs_late", "subscription", "cus_late", "sub_late",
        canceledUser.getId(), "late@habitparty.com", 365, Map.of("plan", "FOUNDER_ANNUAL"),
        Instant.parse("2026-12-24T12:00:00Z")));
    assertFalse(canceledUser.isPremium());
    assertFalse(canceledUser.isFounder());
    assertEquals(SubscriptionStatus.CANCELED, canceledUser.getSubscriptionStatus());
    assertEquals(Instant.parse("2026-12-24T12:30:00Z"), canceledUser.getLastStripeEventCreatedAt());

    // 5. handleSubscriptionUpdated protege assinatura atual com cancelAtPeriodEnd=true contra evento tardio da antiga
    User cancelingCurrentUser = UserTestBuilder.aUser().build();
    LocalDateTime currentEnd = LocalDateTime.now().plusDays(20);
    cancelingCurrentUser.syncActiveSubscription("cus_c", "sub_new", currentEnd, true);
    when(userRepo.findByIdForUpdate(cancelingCurrentUser.getId())).thenReturn(Optional.of(cancelingCurrentUser));

    webhookUseCase.execute(new PaymentWebhookEvent.SubscriptionUpdated(
        "evt_old_sub_canceled", "sub_old", "cus_c", cancelingCurrentUser.getId(),
        LocalDateTime.now().plusDays(1), "canceled", Map.of(), false,
        Instant.parse("2026-12-24T12:40:00Z")));
    assertEquals("sub_new", cancelingCurrentUser.getStripeSubscriptionId());
    assertEquals(SubscriptionStatus.ACTIVE, cancelingCurrentUser.getSubscriptionStatus());
    assertTrue(cancelingCurrentUser.isCancelAtPeriodEnd());

    // 6. PaymentEventPersistenceAdapter.recordEvent nunca rebaixa PROCESSED nem PROCESSING ativo para FAILED
    ProcessedPaymentEventJpaRepository jpaRepo = mock(ProcessedPaymentEventJpaRepository.class);
    PaymentEventPersistenceAdapter adapter = new PaymentEventPersistenceAdapter(jpaRepo);

    ProcessedPaymentEventJpaEntity processedRow = ProcessedPaymentEventJpaEntity.builder()
        .id(UUID.randomUUID())
        .userId(pixFounder.getId())
        .stripeEventId("evt_done")
        .eventType("CheckoutCompleted")
        .status(PaymentEventStatus.PROCESSED)
        .processedAt(LocalDateTime.now())
        .build();
    when(jpaRepo.findByStripeEventId("evt_done")).thenReturn(Optional.of(processedRow));
    adapter.recordEvent("evt_done", "CheckoutCompleted", pixFounder.getId(), PaymentEventStatus.FAILED, "boom");
    assertEquals(PaymentEventStatus.PROCESSED, processedRow.getStatus());

    ProcessedPaymentEventJpaEntity processingRow = ProcessedPaymentEventJpaEntity.builder()
        .id(UUID.randomUUID())
        .userId(pixFounder.getId())
        .stripeEventId("evt_busy")
        .eventType("CheckoutCompleted")
        .status(PaymentEventStatus.PROCESSING)
        .processedAt(LocalDateTime.now())
        .build();
    when(jpaRepo.findByStripeEventId("evt_busy")).thenReturn(Optional.of(processingRow));
    adapter.recordEvent("evt_busy", "CheckoutCompleted", pixFounder.getId(), PaymentEventStatus.FAILED, "late rollback");
    assertEquals(PaymentEventStatus.PROCESSING, processingRow.getStatus());
    verify(jpaRepo, times(0)).saveAndFlush(any());
  }
}
