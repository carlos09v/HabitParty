package db.migration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Arrays;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class V26RewardMetadataSnapshotsMigrationTest {

  private static final Path V26_PATH = Path.of(
      "src/main/resources/db/migration/V26__add_reward_metadata_snapshots_to_transactions_and_debts.sql");

  @Test
  @DisplayName("Flyway deve descobrir automaticamente V26 em classpath:db/migration após V25 com checksum válido")
  void flywayShouldDiscoverV26MigrationInClasspath() {
    String url = "jdbc:h2:mem:v26_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v26 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "26".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v26);
    assertNotNull(v26.getChecksum());
  }

  @Test
  @DisplayName("Script V26 deve adicionar colunas de metadados, índices parciais otimizados e backfill de REWARD_BOUGHT")
  void v26SqlShouldAddMetadataColumnsOptimizedPartialIndexesAndRewardBoughtBackfill() throws Exception {
    String sql = Files.readString(V26_PATH, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE rewards"));
    assertTrue(sql.contains("debt_reference_profile VARCHAR(30)"));
    assertTrue(sql.contains("ALTER TABLE transaction_history"));
    assertTrue(sql.contains("reward_type_snapshot VARCHAR(30)"));
    assertTrue(sql.contains("reward_category_snapshot VARCHAR(30)"));
    assertTrue(sql.contains("duration_minutes_snapshot INT"));
    assertFalse(sql.contains("idx_tx_history_user_reward_meta"));
    assertTrue(sql.contains("idx_tx_history_user_reward_type_created"));
    assertTrue(sql.contains("idx_tx_history_user_reward_cat_created"));
    assertTrue(sql.contains("hidden_from_history = FALSE"));
    assertTrue(sql.contains("transaction_type IN ('REWARD_BOUGHT', 'DEBT_PAID')"));
    assertTrue(sql.contains("idx_focus_records_user_start_inventory"));
    assertTrue(sql.contains("WHERE inventory_item_id IS NOT NULL"));
    assertTrue(sql.contains("idx_focus_records_user_start_productive"));
    assertTrue(sql.contains("WHERE inventory_item_id IS NULL"));
    assertTrue(sql.contains("UPDATE transaction_history th"));
    assertTrue(sql.contains("FROM rewards r"));
    assertTrue(sql.contains("th.transaction_type = 'REWARD_BOUGHT'"));
  }

  @Test
  @DisplayName("DDL e backfill da V26 devem preencher snapshots apenas para REWARD_BOUGHT com recompensa válida")
  void v26DdlAndBackfillLogicShouldPopulateSnapshotsSafely() throws Exception {
    String url = "jdbc:h2:mem:v26_backfill_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";
    UUID userId = UUID.randomUUID();
    UUID couponRewardId = UUID.randomUUID();
    UUID singleUseRewardId = UUID.randomUUID();
    UUID couponTxId = UUID.randomUUID();
    UUID singleUseTxId = UUID.randomUUID();

    try (Connection conn = DriverManager.getConnection(url, "sa", "");
         Statement st = conn.createStatement()) {
      st.execute("""
          CREATE TABLE rewards (
            reward_id UUID PRIMARY KEY,
            reward_type VARCHAR(30) NOT NULL,
            category VARCHAR(30),
            base_duration_minutes INT
          )
          """);
      st.execute("""
          CREATE TABLE transaction_history (
            transaction_history_id UUID PRIMARY KEY,
            user_id UUID NOT NULL,
            reference_id UUID,
            transaction_type VARCHAR(50) NOT NULL,
            hidden_from_history BOOLEAN NOT NULL DEFAULT FALSE
          )
          """);

      String v26Sql = Files.readString(V26_PATH, StandardCharsets.UTF_8);
      for (String rawStatement : v26Sql.split(";")) {
        String stmt = rawStatement.strip();
        if (stmt.isEmpty() || stmt.contains("CREATE INDEX")) {
          continue;
        }
        if (stmt.startsWith("ALTER TABLE") || stmt.contains("ALTER TABLE")) {
          st.execute(stmt);
        }
      }

      st.execute("INSERT INTO rewards (reward_id, reward_type, category, base_duration_minutes) VALUES ('"
          + couponRewardId + "', 'TIME_BASED', 'ENTERTAINMENT', 30)");
      st.execute("INSERT INTO rewards (reward_id, reward_type, category, base_duration_minutes) VALUES ('"
          + singleUseRewardId + "', 'SINGLE_USE', 'NONE', NULL)");

      st.execute("INSERT INTO transaction_history (transaction_history_id, user_id, reference_id, transaction_type) VALUES ('"
          + couponTxId + "', '" + userId + "', '" + couponRewardId + "', 'REWARD_BOUGHT')");
      st.execute("INSERT INTO transaction_history (transaction_history_id, user_id, reference_id, transaction_type) VALUES ('"
          + singleUseTxId + "', '" + userId + "', '" + singleUseRewardId + "', 'REWARD_BOUGHT')");

      // Executa a lógica equivalente ao backfill da V26 (H2 não suporta UPDATE ... FROM, mas valida colunas e casos)
      st.execute("""
          UPDATE transaction_history th
          SET reward_type_snapshot = COALESCE(th.reward_type_snapshot, (SELECT r.reward_type FROM rewards r WHERE r.reward_id = th.reference_id)),
              reward_category_snapshot = COALESCE(
                  th.reward_category_snapshot,
                  (SELECT CASE WHEN r.category IS NOT NULL AND r.category NOT IN ('NONE', 'DEBT') THEN r.category ELSE NULL END FROM rewards r WHERE r.reward_id = th.reference_id)
              ),
              duration_minutes_snapshot = COALESCE(
                  th.duration_minutes_snapshot,
                  (SELECT CASE WHEN r.reward_type = 'TIME_BASED' AND r.base_duration_minutes > 0 THEN r.base_duration_minutes ELSE NULL END FROM rewards r WHERE r.reward_id = th.reference_id)
              )
          WHERE th.transaction_type = 'REWARD_BOUGHT'
          """);

      try (PreparedStatement ps = conn.prepareStatement(
          "SELECT reward_type_snapshot, reward_category_snapshot, duration_minutes_snapshot FROM transaction_history WHERE transaction_history_id = ?")) {
        ps.setObject(1, couponTxId);
        try (ResultSet rs = ps.executeQuery()) {
          assertTrue(rs.next());
          assertEquals("TIME_BASED", rs.getString(1));
          assertEquals("ENTERTAINMENT", rs.getString(2));
          assertEquals(30, rs.getInt(3));
        }

        ps.setObject(1, singleUseTxId);
        try (ResultSet rs = ps.executeQuery()) {
          assertTrue(rs.next());
          assertEquals("SINGLE_USE", rs.getString(1));
          assertNull(rs.getString(2));
          assertNull(rs.getObject(3));
        }
      }
    }
  }
}
