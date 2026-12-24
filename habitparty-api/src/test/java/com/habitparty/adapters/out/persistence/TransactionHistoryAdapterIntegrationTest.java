package com.habitparty.adapters.out.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.TransactionHistoryRepository.HistoryKeysetCursor;
import com.habitparty.application.ports.TransactionHistoryRepository.TransactionHistoryFilter;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

@SpringBootTest
@Transactional
class TransactionHistoryAdapterIntegrationTest {

  @Autowired
  private TransactionHistoryRepository txRepository;

  @Autowired
  private UserRepository userRepository;

  @Autowired
  private JdbcTemplate jdbcTemplate;

  @BeforeEach
  void ensureTransactionHistoryTableInH2() {
    jdbcTemplate.execute("""
        CREATE TABLE IF NOT EXISTS transaction_history (
          transaction_history_id UUID PRIMARY KEY,
          user_id UUID NOT NULL,
          transaction_type VARCHAR(50) NOT NULL,
          reference_id UUID,
          name_snapshot VARCHAR(255) NOT NULL,
          gold_amount NUMERIC(38, 2),
          xp_amount INTEGER,
          price_snapshot NUMERIC(38, 2),
          icon_snapshot VARCHAR(255),
          difficulty_snapshot VARCHAR(50),
          package_level_snapshot VARCHAR(50),
          tags_snapshot VARCHAR ARRAY,
          column_name_snapshot VARCHAR(255),
          description_snapshot VARCHAR(500),
          checklist_completed_snapshot BOOLEAN,
          effort_units_snapshot INTEGER,
          reward_type_snapshot VARCHAR(30),
          reward_category_snapshot VARCHAR(30),
          duration_minutes_snapshot INTEGER,
          debt_principal_snapshot NUMERIC(10, 2),
          debt_interest_snapshot NUMERIC(10, 2),
          debt_remaining_snapshot NUMERIC(10, 2),
          reversal_snapshot TEXT,
          reversed_at TIMESTAMP,
          search_text TEXT,
          tags_search TEXT,
          hidden_from_history BOOLEAN NOT NULL DEFAULT FALSE,
          hidden_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL
        )
        """);
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS reversal_snapshot TEXT");
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMP");
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS search_text TEXT");
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS tags_search TEXT");
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMP");
    jdbcTemplate.execute("""
        CREATE TABLE IF NOT EXISTS rewards (
          reward_id UUID PRIMARY KEY,
          user_id UUID NOT NULL,
          name VARCHAR(30) NOT NULL,
          icon VARCHAR(20),
          description VARCHAR(140),
          order_index INTEGER NOT NULL,
          price NUMERIC(10, 2) NOT NULL,
          tags VARCHAR ARRAY,
          reward_type VARCHAR(50) NOT NULL,
          category VARCHAR(50),
          package_level VARCHAR(50),
          base_duration_minutes INTEGER,
          debt_reference_profile VARCHAR(30),
          debt_interest_started_on DATE,
          debt_interest_daily_rate NUMERIC(5, 4),
          debt_interest_cap_rate NUMERIC(5, 4),
          debt_grace_days INTEGER,
          is_hardcore_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
          debt_original_principal NUMERIC(10, 2),
          debt_accrued_interest_carry NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
          debt_interest_paid_total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
          loot_items JSON,
          created_at TIMESTAMP NOT NULL
        )
        """);
  }

  @Test
  @DisplayName("findFiltered, summarizeFiltered, keyset slice e soft-delete/restore funcionam ponta a ponta em SQL/JPA")
  void shouldFilterSummarizeSliceSoftHideAndRestoreTransactions() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId, UserRole.USER, false, false, null, null, SubscriptionStatus.FREE, null,
        "History Tester", "hist_" + userId.toString().substring(0, 8),
        "hist_" + userId.toString().substring(0, 8) + "@habitparty.test",
        "hashed", true, LocalDateTime.now(), BigDecimal.ZERO, BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1), null, UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
    user.initializeTimezone("America/Sao_Paulo", Clock.systemUTC());
    userRepository.save(user);

    UUID tx1Id = UUID.randomUUID();
    UUID tx2Id = UUID.randomUUID();
    UUID tx3Id = UUID.randomUUID();
    LocalDateTime t1 = LocalDateTime.of(2026, 11, 20, 10, 0);
    LocalDateTime t2 = LocalDateTime.of(2026, 11, 21, 10, 0);
    LocalDateTime t3 = LocalDateTime.of(2026, 11, 22, 10, 0);

    txRepository.save(new TransactionHistory(
        tx1Id, userId, UUID.randomUUID(), new BigDecimal("10.00"), 25, null,
        TransactionType.HABIT_COMPLETED, "100% Foco", null, null, TaskDifficulty.MEDIUM,
        List.of("estudos", "prioridade"), "Rotina Manhã", "Descrição detalhada", t1));
    txRepository.save(new TransactionHistory(
        tx2Id, userId, UUID.randomUUID(), new BigDecimal("-4.50"), 0, new BigDecimal("4.50"),
        TransactionType.REWARD_BOUGHT, "Café Especial", "coffee", null, null,
        List.of("lazer"), null, "Pausa merecida", t2));
    txRepository.save(new TransactionHistory(
        tx3Id, userId, UUID.randomUUID(), new BigDecimal("-2.00"), -10, null,
        TransactionType.BAD_HABIT_PENALTY, "Procrastinar", null, null, null,
        List.of("alerta"), "Hábitos", null, t3));

    // 1. Busca escapando wildcard literal '%' encontra somente "100% Foco"
    var pctPage = txRepository.findFiltered(
        userId, new TransactionHistoryFilter(null, null, null, "100%", null, "NEWEST"), 0, 10);
    assertEquals(1, pctPage.getTotalElements());
    assertEquals(tx1Id, pctPage.getContent().get(0).getId());

    // 2. Busca por columnNameSnapshot, descriptionSnapshot e tagsSnapshot (via SQL CAST)
    var colPage = txRepository.findFiltered(
        userId, new TransactionHistoryFilter(null, null, null, "manhã", null, "NEWEST"), 0, 10);
    assertEquals(1, colPage.getTotalElements());
    var descPage = txRepository.findFiltered(
        userId, new TransactionHistoryFilter(null, null, null, "merecida", null, "NEWEST"), 0, 10);
    assertEquals(1, descPage.getTotalElements());
    var tagPage = txRepository.findFiltered(
        userId, new TransactionHistoryFilter(null, null, null, "estudos", null, "NEWEST"), 0, 10);
    assertEquals(1, tagPage.getTotalElements());
    assertEquals(tx1Id, tagPage.getContent().get(0).getId());

    // 2b. Busca direta sem COUNT(*) redundante respeitando HIGHEST_GOLD / LOWEST_GOLD / OLDEST
    assertTrue(txRepository.supportsDirectPageContent());
    var highestGold = txRepository.findFilteredPageContent(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "HIGHEST_GOLD"), 0, 10);
    assertEquals(List.of(tx1Id, tx3Id, tx2Id), highestGold.stream().map(TransactionHistory::getId).toList());
    var lowestGold = txRepository.findFilteredPageContent(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "LOWEST_GOLD"), 0, 10);
    assertEquals(List.of(tx2Id, tx3Id, tx1Id), lowestGold.stream().map(TransactionHistory::getId).toList());
    var oldestSlice = txRepository.findFilteredSliceAfterCursor(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "OLDEST"), null, null, 2);
    assertEquals(List.of(tx1Id, tx2Id), oldestSlice.stream().map(TransactionHistory::getId).toList());
    var oldestSlice2 = txRepository.findFilteredSliceAfterCursor(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "OLDEST"),
        oldestSlice.get(1).getCreatedAt(), oldestSlice.get(1).getId(), 2);
    assertEquals(List.of(tx3Id), oldestSlice2.stream().map(TransactionHistory::getId).toList());

    // 3. Filtro por direção OUT e summary agregado
    var outSummary = txRepository.summarizeFiltered(
        userId, new TransactionHistoryFilter(null, null, null, null, "OUT", "NEWEST"));
    assertEquals(2L, outSummary.totalCount());
    assertEquals(0, new BigDecimal("6.50").compareTo(outSummary.goldSpent()));
    assertEquals(10, outSummary.xpLost());

    // 4. Keyset pagination retorna na ordem NEWEST sem duplicatas
    var slice1 = txRepository.findFilteredSliceAfterCursor(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "NEWEST"), null, null, 2);
    assertEquals(2, slice1.size());
    assertEquals(tx3Id, slice1.get(0).getId());
    assertEquals(tx2Id, slice1.get(1).getId());
    var slice2 = txRepository.findFilteredSliceAfterCursor(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "NEWEST"),
        slice1.get(1).getCreatedAt(), slice1.get(1).getId(), 2);
    assertEquals(1, slice2.size());
    assertEquals(tx1Id, slice2.get(0).getId());

    // 5. Soft-hide remove do extrato visível, mas preserva para consultas operacionais e permite restore!
    assertEquals(1, txRepository.hideByIdAndUserId(tx1Id, userId));
    var afterHide = txRepository.findFiltered(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "NEWEST"), 0, 10);
    assertEquals(2, afterHide.getTotalElements());
    assertEquals(3, txRepository.findAllByUserIdAndPeriod(userId, t1.minusDays(1), t3.plusDays(1)).size());

    assertEquals(1, txRepository.restoreAllByIdsAndUserId(List.of(tx1Id), userId));
    var afterRestore = txRepository.findFiltered(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "NEWEST"), 0, 10);
    assertEquals(3, afterRestore.getTotalElements());
    assertTrue(txRepository.summarizeFiltered(
        userId, new TransactionHistoryFilter(null, null, null, null, null, "NEWEST")).goldEarned().compareTo(new BigDecimal("10.00")) == 0);
  }

  @Test
  @DisplayName("Filtros de rewardType e rewardCategory (incluindo CONSTRUCTIVE) filtram página e resumo agregado")
  void shouldFilterByRewardTypeAndRewardCategoryIncludingConstructiveGroup() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId, UserRole.USER, false, false, null, null, SubscriptionStatus.FREE, null,
        "Reward Filter Tester", "rewf_" + userId.toString().substring(0, 8),
        "rewf_" + userId.toString().substring(0, 8) + "@habitparty.test",
        "hashed", true, LocalDateTime.now(), BigDecimal.ZERO, BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1), null, UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
    user.initializeTimezone("America/Sao_Paulo", Clock.systemUTC());
    userRepository.save(user);

    UUID txYoutubeCouponId = UUID.randomUUID();
    UUID txGuitarCouponId = UUID.randomUUID();
    UUID txConstructiveDebtId = UUID.randomUUID();
    UUID txSingleUseId = UUID.randomUUID();
    LocalDateTime baseTime = LocalDateTime.of(2026, 11, 25, 10, 0);

    txRepository.save(new TransactionHistory(
        txYoutubeCouponId, userId, UUID.randomUUID(), new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.REWARD_BOUGHT, "YouTube (30m)", "tv", null, null, List.of(), null, null, null, null,
        RewardType.TIME_BASED, "ENTERTAINMENT", 30, baseTime));
    txRepository.save(new TransactionHistory(
        txGuitarCouponId, userId, UUID.randomUUID(), new BigDecimal("-5.00"), 0, new BigDecimal("5.00"),
        TransactionType.REWARD_BOUGHT, "Guitar (30m)", "music", null, null, List.of(), null, null, null, null,
        RewardType.TIME_BASED, "HOBBIES", 30, baseTime.plusHours(1)));
    txRepository.save(new TransactionHistory(
        txConstructiveDebtId, userId, UUID.randomUUID(), new BigDecimal("-12.00"), 0, new BigDecimal("12.00"),
        TransactionType.DEBT_PAID, "Guitar Extra", "music", null, null, List.of(), null, null, null, null,
        RewardType.TIME_BASED, "CONSTRUCTIVE", 45, baseTime.plusHours(2)));
    txRepository.save(new TransactionHistory(
        txSingleUseId, userId, UUID.randomUUID(), new BigDecimal("-18.00"), 0, new BigDecimal("18.00"),
        TransactionType.REWARD_BOUGHT, "Delivery", "pizza", null, null, List.of(), null, null, null, null,
        RewardType.SINGLE_USE, "SHOPPING", null, baseTime.plusHours(3)));

    // Filtro por rewardType = TIME_BASED retorna os 3 registros de tempo (cupons + dívida de tempo)
    var timeFilter = new TransactionHistoryFilter(
        null, null, null, null, null, "NEWEST", RewardType.TIME_BASED, null);
    var timePage = txRepository.findFiltered(userId, timeFilter, 0, 10);
    assertEquals(3, timePage.getTotalElements());
    assertEquals(Optional.of(45), timePage.getContent().get(0).getDurationMinutesSnapshot());

    // Filtro por rewardCategory = CONSTRUCTIVE retorna tanto HOBBIES quanto CONSTRUCTIVE
    var constructiveFilter = new TransactionHistoryFilter(
        null, null, null, null, null, "NEWEST", null, "CONSTRUCTIVE");
    var constructivePage = txRepository.findFiltered(userId, constructiveFilter, 0, 10);
    assertEquals(
        List.of(txConstructiveDebtId, txGuitarCouponId),
        constructivePage.getContent().stream().map(TransactionHistory::getId).toList());
    var constructiveSummary = txRepository.summarizeFiltered(userId, constructiveFilter);
    assertEquals(2L, constructiveSummary.totalCount());
    assertEquals(0, new BigDecimal("17.00").compareTo(constructiveSummary.goldSpent()));

    // Filtro combinado: SINGLE_USE + SHOPPING
    var shoppingSingleFilter = new TransactionHistoryFilter(
        null, null, null, null, null, "NEWEST", RewardType.SINGLE_USE, "SHOPPING");
    var shoppingPage = txRepository.findFiltered(userId, shoppingSingleFilter, 0, 10);
    assertEquals(List.of(txSingleUseId), shoppingPage.getContent().stream().map(TransactionHistory::getId).toList());

    // Filtro com excludedTypes (NOT IN): exclui eventos operacionais da mochila no extrato ALL padrão
    UUID txBoxOpenedId = UUID.randomUUID();
    txRepository.save(new TransactionHistory(
        txBoxOpenedId, userId, UUID.randomUUID(), BigDecimal.ZERO, 0, null,
        TransactionType.MYSTERY_BOX_OPENED, "Caixa Aberta: Baú", "gift", null, null, List.of(), null, null,
        baseTime.plusHours(4)));
    var excludedOperationalFilter = new TransactionHistoryFilter(
        null, null, null, null, null, "NEWEST", null, null,
        List.of(TransactionType.ITEM_CONSUMED, TransactionType.ITEM_DISCARDED, TransactionType.MYSTERY_BOX_OPENED));
    var cleanPage = txRepository.findFiltered(userId, excludedOperationalFilter, 0, 10);
    assertEquals(4, cleanPage.getTotalElements());
    assertTrue(cleanPage.getContent().stream().noneMatch(tx -> tx.getId().equals(txBoxOpenedId)));
  }

  @Test
  @DisplayName("findFilteredSliceAfterKeyset deve paginar sem duplicatas nem lacunas em HIGHEST_GOLD e LOWEST_GOLD (incluindo empates e zeros)")
  void shouldKeysetPaginateHighestAndLowestGoldWithTiesAndNullsLast() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId, UserRole.USER, false, false, null, null, SubscriptionStatus.FREE, null,
        "Gold Keyset Tester", "gkey_" + userId.toString().substring(0, 8),
        "gkey_" + userId.toString().substring(0, 8) + "@habitparty.test",
        "hashed", true, LocalDateTime.now(), BigDecimal.ZERO, BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1), null, UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
    user.initializeTimezone("America/Sao_Paulo", Clock.systemUTC());
    userRepository.save(user);

    LocalDateTime base = LocalDateTime.of(2026, 12, 1, 10, 0);
    UUID txHighOlder = UUID.randomUUID();
    UUID txHighNewer = UUID.randomUUID();
    UUID txZero = UUID.randomUUID();
    UUID txLow = UUID.randomUUID();

    txRepository.save(new TransactionHistory(
        txHighOlder, userId, UUID.randomUUID(), new BigDecimal("10.00"), 10, null,
        TransactionType.HABIT_COMPLETED, "High Older", null, null, null, List.of(), null, null, base));
    txRepository.save(new TransactionHistory(
        txHighNewer, userId, UUID.randomUUID(), new BigDecimal("10.00"), 10, null,
        TransactionType.HABIT_COMPLETED, "High Newer", null, null, null, List.of(), null, null, base.plusHours(1)));
    txRepository.save(new TransactionHistory(
        txLow, userId, UUID.randomUUID(), new BigDecimal("-5.00"), 0, new BigDecimal("5.00"),
        TransactionType.REWARD_BOUGHT, "Low", null, null, null, List.of(), null, null, base.plusHours(2)));
    // O construtor de domínio normaliza goldAmount null -> BigDecimal.ZERO (0.00)
    txRepository.save(new TransactionHistory(
        txZero, userId, UUID.randomUUID(), null, 0, null,
        TransactionType.ITEM_CONSUMED, "Zero Gold", null, null, null, List.of(), null, null, base.plusHours(3)));

    // HIGHEST_GOLD: txHighNewer (10, t+1), txHighOlder (10, t), txZero (0), txLow (-5)
    var highFilter = new TransactionHistoryFilter(null, null, null, null, null, "HIGHEST_GOLD");
    var highBatch1 = txRepository.findFilteredSliceAfterKeyset(userId, highFilter, null, 2);
    assertEquals(List.of(txHighNewer, txHighOlder), highBatch1.stream().map(TransactionHistory::getId).toList());

    TransactionHistory last1 = highBatch1.get(1);
    var highBatch2 = txRepository.findFilteredSliceAfterKeyset(
        userId, highFilter, new HistoryKeysetCursor(last1.getGoldAmount().orElse(null), last1.getCreatedAt(), last1.getId()), 2);
    assertEquals(List.of(txZero, txLow), highBatch2.stream().map(TransactionHistory::getId).toList());

    TransactionHistory last2 = highBatch2.get(1);
    var highBatch3 = txRepository.findFilteredSliceAfterKeyset(
        userId, highFilter, new HistoryKeysetCursor(last2.getGoldAmount().orElse(null), last2.getCreatedAt(), last2.getId()), 2);
    assertTrue(highBatch3.isEmpty());

    // LOWEST_GOLD: txLow (-5), txZero (0), txHighNewer (10, t+1), txHighOlder (10, t)
    var lowFilter = new TransactionHistoryFilter(null, null, null, null, null, "LOWEST_GOLD");
    var lowBatch1 = txRepository.findFilteredSliceAfterKeyset(userId, lowFilter, null, 2);
    assertEquals(List.of(txLow, txZero), lowBatch1.stream().map(TransactionHistory::getId).toList());

    TransactionHistory lowLast1 = lowBatch1.get(1);
    var lowBatch2 = txRepository.findFilteredSliceAfterKeyset(
        userId, lowFilter, new HistoryKeysetCursor(lowLast1.getGoldAmount().orElse(null), lowLast1.getCreatedAt(), lowLast1.getId()), 2);
    assertEquals(List.of(txHighNewer, txHighOlder), lowBatch2.stream().map(TransactionHistory::getId).toList());

    TransactionHistory lowLast2 = lowBatch2.get(1);
    var lowBatch3 = txRepository.findFilteredSliceAfterKeyset(
        userId, lowFilter, new HistoryKeysetCursor(lowLast2.getGoldAmount().orElse(null), lowLast2.getCreatedAt(), lowLast2.getId()), 2);
    assertTrue(lowBatch3.isEmpty());

    // Linha legada com gold_amount IS NULL real no banco deve paginar com NULLS LAST sem entrar em loop
    UUID txLegacyNull = UUID.randomUUID();
    jdbcTemplate.update("""
        INSERT INTO transaction_history (transaction_history_id, user_id, transaction_type, name_snapshot, gold_amount, xp_amount, hidden_from_history, created_at)
        VALUES (?, ?, 'ITEM_CONSUMED', 'Legacy Null Gold', NULL, 0, FALSE, ?)
        """, txLegacyNull, userId, base.plusHours(4));
    var lowNullBatch1 = txRepository.findFilteredSliceAfterKeyset(userId, lowFilter, null, 5);
    assertEquals(List.of(txLow, txZero, txHighNewer, txHighOlder, txLegacyNull),
        lowNullBatch1.stream().map(TransactionHistory::getId).toList());
    TransactionHistory lastLegacy = lowNullBatch1.get(4);
    var lowNullBatch2 = txRepository.findFilteredSliceAfterKeyset(
        userId, lowFilter,
        new HistoryKeysetCursor(lastLegacy.getGoldAmount().orElse(null), lastLegacy.getCreatedAt(), lastLegacy.getId()),
        5);
    assertTrue(lowNullBatch2.isEmpty());
  }

  @Test
  @DisplayName("Transações ocultadas (hiddenFromHistory=true) não podem ser consultadas para estorno, estornadas nem editadas")
  void shouldRejectHiddenTransactionsForLookupReversalAndNoteUpdate() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId, UserRole.USER, false, false, null, null, SubscriptionStatus.FREE, null,
        "Hidden Guard Tester", "hid_" + userId.toString().substring(0, 8),
        "hid_" + userId.toString().substring(0, 8) + "@habitparty.test",
        "hashed", true, LocalDateTime.now(), BigDecimal.ZERO, BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1), null, UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
    user.initializeTimezone("America/Sao_Paulo", Clock.systemUTC());
    userRepository.save(user);

    UUID txId = UUID.randomUUID();
    txRepository.save(new TransactionHistory(
        txId, userId, UUID.randomUUID(), new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.REWARD_BOUGHT, "Cupom", null, null, null, List.of(), null, "Nota inicial",
        LocalDateTime.of(2026, 12, 2, 10, 0)));

    assertTrue(txRepository.findByIdAndUserId(txId, userId).isPresent());
    assertEquals(1, txRepository.hideByIdAndUserId(txId, userId));

    assertTrue(txRepository.findByIdAndUserId(txId, userId).isEmpty());
    assertEquals(0, txRepository.updateDescriptionSnapshotByIdAndUserId(txId, userId, "Alterada"));
    assertEquals(0, txRepository.markReversed(txId, userId, LocalDateTime.of(2026, 12, 2, 12, 0)));
  }

  @Test
  @DisplayName("findLatestNonReversedDebtPaymentIdByReferenceIds retorna apenas o pagamento ativo mais recente por dívida")
  void shouldReturnLatestActiveDebtPaymentPerReferenceId() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId, UserRole.USER, false, false, null, null, SubscriptionStatus.FREE, null,
        "Debt Latest Tester", "dlat_" + userId.toString().substring(0, 8),
        "dlat_" + userId.toString().substring(0, 8) + "@habitparty.test",
        "hashed", true, LocalDateTime.now(), BigDecimal.ZERO, BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1), null, UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
    user.initializeTimezone("America/Sao_Paulo", Clock.systemUTC());
    userRepository.save(user);

    UUID debtId = UUID.randomUUID();
    UUID otherDebtId = UUID.randomUUID();
    UUID tx1 = UUID.randomUUID();
    UUID tx2 = UUID.randomUUID();
    UUID tx3 = UUID.randomUUID();
    UUID otherTx = UUID.randomUUID();
    LocalDateTime base = LocalDateTime.of(2026, 12, 3, 10, 0);

    txRepository.save(new TransactionHistory(
        tx1, userId, debtId, new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.DEBT_PAID, "Pago #1", null, null, null, List.of(), null, null, base));
    txRepository.save(new TransactionHistory(
        tx2, userId, debtId, new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.DEBT_PAID, "Pago #2", null, null, null, List.of(), null, null, base.plusHours(1)));
    txRepository.save(new TransactionHistory(
        tx3, userId, debtId, new BigDecimal("-10.00"), 0, new BigDecimal("10.00"),
        TransactionType.DEBT_PAID, "Pago #3", null, null, null, List.of(), null, null, base.plusHours(2)));
    txRepository.save(new TransactionHistory(
        otherTx, userId, otherDebtId, new BigDecimal("-5.00"), 0, new BigDecimal("5.00"),
        TransactionType.DEBT_PAID, "Outra dívida", null, null, null, List.of(), null, null, base));

    assertEquals(1, txRepository.markReversed(tx3, userId, base.plusHours(3)));

    var latestByDebt = txRepository.findLatestNonReversedDebtPaymentIdByReferenceIds(
        userId, List.of(debtId, otherDebtId));
    assertEquals(2, latestByDebt.size());
    assertEquals(tx2, latestByDebt.get(debtId));
    assertEquals(otherTx, latestByDebt.get(otherDebtId));

    // Ocultar tx2 preserva o bloqueio de segurança e expõe hiddenFromHistory = true
    assertEquals(1, txRepository.hideByIdAndUserId(tx2, userId));
    var statuses = txRepository.findLatestNonReversedDebtPaymentStatusByReferenceIds(
        userId, List.of(debtId));
    assertEquals(tx2, statuses.get(debtId).transactionId());
    assertTrue(statuses.get(debtId).hiddenFromHistory());

    // Filtro exato por #tag, status REVERSED e hiddenOnly + totalDurationMinutes
    UUID txTagExact = UUID.randomUUID();
    UUID txTagPrefix = UUID.randomUUID();
    txRepository.save(TransactionHistory.builder()
        .id(txTagExact).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("5.00")).xpAmount(10)
        .transactionType(TransactionType.FOCUS_COMPLETED)
        .nameSnapshot("Sessão Foco").tagsSnapshot(List.of("foco"))
        .durationMinutesSnapshot(25).createdAt(base.plusHours(4)).build());
    txRepository.save(TransactionHistory.builder()
        .id(txTagPrefix).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("6.00")).xpAmount(12)
        .transactionType(TransactionType.FOCUS_COMPLETED)
        .nameSnapshot("Sessão Total").tagsSnapshot(List.of("foco-total"))
        .durationMinutesSnapshot(40).createdAt(base.plusHours(5)).build());
    txRepository.save(TransactionHistory.builder()
        .id(UUID.randomUUID()).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-15.00")).xpAmount(0)
        .transactionType(TransactionType.REWARD_BOUGHT)
        .nameSnapshot("Cupom TV").durationMinutesSnapshot(90)
        .createdAt(base.plusHours(6)).build());

    var exactTagPage = txRepository.findFiltered(
        userId,
        new TransactionHistoryFilter(null, null, null, null, null, "NEWEST", null, null, null, "foco", null, false),
        0, 10);
    assertEquals(List.of(txTagExact), exactTagPage.getContent().stream().map(TransactionHistory::getId).toList());

    var reversedOnlyPage = txRepository.findFiltered(
        userId,
        new TransactionHistoryFilter(null, null, null, null, null, "NEWEST", null, null, null, null, "REVERSED", false),
        0, 10);
    assertEquals(List.of(tx3), reversedOnlyPage.getContent().stream().map(TransactionHistory::getId).toList());

    var hiddenOnlyPage = txRepository.findFiltered(
        userId,
        new TransactionHistoryFilter(null, null, null, null, null, "NEWEST", null, null, null, null, null, true),
        0, 10);
    assertEquals(List.of(tx2), hiddenOnlyPage.getContent().stream().map(TransactionHistory::getId).toList());

    var focusSummary = txRepository.summarizeFiltered(
        userId,
        new TransactionHistoryFilter(List.of(TransactionType.FOCUS_COMPLETED), null, null, null, null, "NEWEST", null, null, null, null, null, false));
    assertEquals(65L, focusSummary.totalDurationMinutes());

    // totalDurationMinutes deve somar apenas FOCUS_COMPLETED (ignora duração de REWARD_BOUGHT)
    var allSummary = txRepository.summarizeFiltered(
        userId,
        new TransactionHistoryFilter(null, null, null, null, null, "NEWEST", null, null, null, null, null, false));
    assertEquals(65L, allSummary.totalDurationMinutes());

    // Preserva hiddenFromHistory ao mapear domínio -> entidade (evita desocultar silenciosamente)
    TransactionHistory hiddenDomain = hiddenOnlyPage.getContent().get(0);
    assertTrue(hiddenDomain.isHiddenFromHistory());
    var mappedEntity = org.mapstruct.factory.Mappers
        .getMapper(com.habitparty.adapters.out.persistence.mappers.TransactionHistoryMapper.class)
        .toEntity(hiddenDomain);
    assertTrue(mappedEntity.isHiddenFromHistory());

    // existsByReferenceIdAndUserId deve ignorar registros ocultos
    assertTrue(txRepository.existsByReferenceIdAndUserId(debtId, userId));
    assertEquals(1, txRepository.hideByIdAndUserId(tx1, userId));
    assertEquals(1, txRepository.hideByIdAndUserId(tx3, userId));
    assertTrue(!txRepository.existsByReferenceIdAndUserId(debtId, userId));
  }

  @Test
  @DisplayName("Queries de retenção purgam apenas ocultos antigos seguros, enxugam retrospectiva e preservam dívidas ativas")
  void shouldExecuteCleanupQueriesSafelyAgainstH2() {
    UUID userId = UUID.randomUUID();
    User user = new User(
        userId, UserRole.USER, false, false, null, null, SubscriptionStatus.FREE, null,
        "Cleanup Tester", "cln_" + userId.toString().substring(0, 8),
        "cln_" + userId.toString().substring(0, 8) + "@habitparty.test",
        "hashed", true, LocalDateTime.now(), BigDecimal.ZERO, BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1), null, UserGender.PREFER_NOT_TO_SAY, 0, 0, 0, LocalDateTime.now());
    user.initializeTimezone("America/Sao_Paulo", Clock.systemUTC());
    userRepository.save(user);

    UUID activeDebtId = UUID.randomUUID();
    UUID deletedDebtId = UUID.randomUUID();
    jdbcTemplate.update("""
        INSERT INTO rewards (reward_id, user_id, name, price, reward_type, category, order_index, is_hardcore_mode_enabled, created_at)
        VALUES (?, ?, 'Dívida Ativa', 50.00, 'SINGLE_USE', 'DEBT', 0, FALSE, ?)
        """, activeDebtId, userId, LocalDateTime.of(2026, 1, 1, 10, 0));

    LocalDateTime oldCreatedAt = LocalDateTime.now().minusDays(90);
    LocalDateTime oldHiddenAt = LocalDateTime.now().minusDays(40);
    LocalDateTime recentHiddenAt = LocalDateTime.now().minusDays(5);

    UUID purgeRewardTx = UUID.randomUUID();
    UUID purgeOrphanDebtTx = UUID.randomUUID();
    UUID keepActiveDebtTx = UUID.randomUUID();
    UUID keepRecentHiddenTx = UUID.randomUUID();
    UUID scrubHabitTx = UUID.randomUUID();
    UUID reversedSnapshotTx = UUID.randomUUID();
    UUID activeBoughtSnapshotTx = UUID.randomUUID();

    txRepository.save(TransactionHistory.builder()
        .id(purgeRewardTx).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-10.00")).xpAmount(0)
        .transactionType(TransactionType.REWARD_BOUGHT).nameSnapshot("Café")
        .createdAt(oldCreatedAt).build());
    txRepository.save(TransactionHistory.builder()
        .id(purgeOrphanDebtTx).userId(userId).referenceId(deletedDebtId)
        .goldAmount(new BigDecimal("-20.00")).xpAmount(0)
        .transactionType(TransactionType.DEBT_PAID).nameSnapshot("Dívida Quitada")
        .createdAt(oldCreatedAt).build());
    txRepository.save(TransactionHistory.builder()
        .id(keepActiveDebtTx).userId(userId).referenceId(activeDebtId)
        .goldAmount(new BigDecimal("-15.00")).xpAmount(0)
        .transactionType(TransactionType.DEBT_PAID).nameSnapshot("Parcela Dívida Ativa")
        .createdAt(oldCreatedAt).build());
    txRepository.save(TransactionHistory.builder()
        .id(keepRecentHiddenTx).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-5.00")).xpAmount(0)
        .transactionType(TransactionType.REWARD_BOUGHT).nameSnapshot("Compra Recente")
        .createdAt(oldCreatedAt).build());
    txRepository.save(TransactionHistory.builder()
        .id(scrubHabitTx).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("8.00")).xpAmount(20)
        .transactionType(TransactionType.HABIT_COMPLETED).nameSnapshot("Ler")
        .iconSnapshot("book").columnNameSnapshot("Manhã").descriptionSnapshot("Capítulo 4")
        .tagsSnapshot(List.of("estudos")).reversalSnapshot("{\"kind\":\"x\"}")
        .createdAt(oldCreatedAt).build());
    txRepository.save(TransactionHistory.builder()
        .id(reversedSnapshotTx).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-12.00")).xpAmount(0)
        .transactionType(TransactionType.REWARD_BOUGHT).nameSnapshot("Estornada")
        .reversalSnapshot("{\"kind\":\"REWARD_BOUGHT\"}")
        .reversedAt(oldCreatedAt.plusHours(1)).createdAt(oldCreatedAt).build());
    txRepository.save(TransactionHistory.builder()
        .id(activeBoughtSnapshotTx).userId(userId).referenceId(UUID.randomUUID())
        .goldAmount(new BigDecimal("-30.00")).xpAmount(0)
        .transactionType(TransactionType.REWARD_BOUGHT).nameSnapshot("Compra Ativa")
        .reversalSnapshot("{\"kind\":\"REWARD_BOUGHT\"}")
        .createdAt(oldCreatedAt).build());

    // Oculta via repositório (grava hidden_at) e ajusta datas para simular 40d vs 5d atrás
    assertEquals(1, txRepository.hideByIdAndUserId(purgeRewardTx, userId));
    assertEquals(1, txRepository.hideByIdAndUserId(purgeOrphanDebtTx, userId));
    assertEquals(1, txRepository.hideByIdAndUserId(keepActiveDebtTx, userId));
    assertEquals(1, txRepository.hideByIdAndUserId(keepRecentHiddenTx, userId));
    assertEquals(1, txRepository.hideByIdAndUserId(scrubHabitTx, userId));

    // Garante que hide grava hidden_at e restore limpa hidden_at
    assertTrue(jdbcTemplate.queryForObject(
        "SELECT hidden_at FROM transaction_history WHERE transaction_history_id = ?",
        LocalDateTime.class, keepRecentHiddenTx) != null);
    assertEquals(1, txRepository.restoreAllByIdsAndUserId(List.of(keepRecentHiddenTx), userId));
    assertEquals(null, jdbcTemplate.queryForObject(
        "SELECT hidden_at FROM transaction_history WHERE transaction_history_id = ?",
        LocalDateTime.class, keepRecentHiddenTx));
    assertEquals(1, txRepository.hideByIdAndUserId(keepRecentHiddenTx, userId));

    jdbcTemplate.update(
        "UPDATE transaction_history SET hidden_at = ? WHERE transaction_history_id IN (?, ?, ?, ?)",
        oldHiddenAt, purgeRewardTx, purgeOrphanDebtTx, keepActiveDebtTx, scrubHabitTx);
    jdbcTemplate.update(
        "UPDATE transaction_history SET hidden_at = ? WHERE transaction_history_id = ?",
        recentHiddenAt, keepRecentHiddenTx);

    LocalDateTime cutoff = LocalDateTime.now().minusDays(30);

    // 1. Purga física: remove apenas REWARD_BOUGHT antigo e DEBT_PAID órfão; preserva dívida ativa e oculto recente
    var purgeIds = txRepository.findPurgeableHiddenIds(
        com.habitparty.application.usecases.transaction.CleanupTransactionHistoryUseCase.PURGEABLE_HIDDEN_TYPES,
        cutoff, 50);
    assertTrue(purgeIds.contains(purgeRewardTx));
    assertTrue(purgeIds.contains(purgeOrphanDebtTx));
    assertTrue(!purgeIds.contains(keepActiveDebtTx));
    assertTrue(!purgeIds.contains(keepRecentHiddenTx));
    assertTrue(!purgeIds.contains(scrubHabitTx));
    // Revalida hiddenFromHistory = true (ignora ativo se passado no lote por corrida)
    assertEquals(2, txRepository.deleteAllByIds(List.of(purgeRewardTx, purgeOrphanDebtTx, activeBoughtSnapshotTx)));
    assertTrue(txRepository.findById(activeBoughtSnapshotTx).isPresent());

    // 2. Scrubbing: zera campos pesados e hidden_at da linha de retrospectiva preservando XP/moedas
    var scrubIds = txRepository.findScrubbableHiddenIds(
        com.habitparty.application.usecases.transaction.CleanupTransactionHistoryUseCase.RETROSPECTIVE_RETENTION_TYPES,
        cutoff, 50);
    assertTrue(scrubIds.contains(scrubHabitTx));
    assertEquals(1, txRepository.scrubHiddenRecordsByIds(List.of(scrubHabitTx, activeBoughtSnapshotTx)));
    assertEquals(null, jdbcTemplate.queryForObject(
        "SELECT description_snapshot FROM transaction_history WHERE transaction_history_id = ?",
        String.class, scrubHabitTx));
    assertEquals(null, jdbcTemplate.queryForObject(
        "SELECT tags_search FROM transaction_history WHERE transaction_history_id = ?",
        String.class, scrubHabitTx));
    assertEquals(null, jdbcTemplate.queryForObject(
        "SELECT hidden_at FROM transaction_history WHERE transaction_history_id = ?",
        LocalDateTime.class, scrubHabitTx));
    assertEquals(Integer.valueOf(20), jdbcTemplate.queryForObject(
        "SELECT xp_amount FROM transaction_history WHERE transaction_history_id = ?",
        Integer.class, scrubHabitTx));
    // Busca textual em Ocultos deve continuar encontrando linha enxugada (search_text NULL) pelo name_snapshot
    var hiddenScrubbedSearch = txRepository.findFiltered(
        userId,
        new TransactionHistoryFilter(null, null, null, "ler", null, "NEWEST", null, null, null, null, null, true),
        0, 20);
    assertEquals(List.of(scrubHabitTx),
        hiddenScrubbedSearch.getContent().stream().map(TransactionHistory::getId).toList());

    // 3. reversal_snapshot: identifica apenas transações estornadas ou candidatas REWARD_BOUGHT ativas
    var reversedIds = txRepository.findReversedIdsWithReversalSnapshot(cutoff, 50);
    assertTrue(reversedIds.contains(reversedSnapshotTx));
    assertTrue(!reversedIds.contains(activeBoughtSnapshotTx));
    assertEquals(1, txRepository.clearReversalSnapshotByIds(List.of(reversedSnapshotTx)));
    assertEquals(null, jdbcTemplate.queryForObject(
        "SELECT reversal_snapshot FROM transaction_history WHERE transaction_history_id = ?",
        String.class, reversedSnapshotTx));

    var candidates = txRepository.findActiveRewardBoughtReversalCandidates(cutoff, null, null, 50);
    assertTrue(candidates.stream().anyMatch(c -> c.id().equals(activeBoughtSnapshotTx)));

    // Linha oculta de retrospectiva com colunas opcionais já nulas também deve ter hidden_at limpo após 30d
    UUID bareHiddenHabitTx = UUID.randomUUID();
    jdbcTemplate.update("""
        INSERT INTO transaction_history (transaction_history_id, user_id, transaction_type, name_snapshot, gold_amount, xp_amount, hidden_from_history, hidden_at, created_at)
        VALUES (?, ?, 'HABIT_COMPLETED', 'Hábito Simples', 2.00, 5, TRUE, ?, ?)
        """, bareHiddenHabitTx, userId, oldHiddenAt, oldCreatedAt);
    var bareScrubIds = txRepository.findScrubbableHiddenIds(
        com.habitparty.application.usecases.transaction.CleanupTransactionHistoryUseCase.RETROSPECTIVE_RETENTION_TYPES,
        cutoff, 50);
    assertTrue(bareScrubIds.contains(bareHiddenHabitTx));
    assertEquals(1, txRepository.scrubHiddenRecordsByIds(List.of(bareHiddenHabitTx)));
    assertEquals(null, jdbcTemplate.queryForObject(
        "SELECT hidden_at FROM transaction_history WHERE transaction_history_id = ?",
        LocalDateTime.class, bareHiddenHabitTx));
  }
}
