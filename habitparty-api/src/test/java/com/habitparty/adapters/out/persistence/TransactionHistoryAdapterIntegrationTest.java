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
          hidden_from_history BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMP NOT NULL
        )
        """);
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS reversal_snapshot TEXT");
    jdbcTemplate.execute(
        "ALTER TABLE transaction_history ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMP");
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
  }
}
