package db.migration;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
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
  void flywayShouldDiscoverV26MigrationInClasspath() throws Exception {
    String url = "jdbc:h2:mem:v26_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    try (Connection conn = DriverManager.getConnection(url, "sa", "");
         Statement st = conn.createStatement()) {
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
      st.execute("SHUTDOWN");
    }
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
  @DisplayName("DDL real da V26 deve criar as colunas esperadas sem erro e manter estrutura UPDATE ... FROM do PostgreSQL")
  void v26AlterTableDdlShouldCreateSnapshotColumnsAndPreservePostgresUpdateFrom() throws Exception {
    // Observação: a execução real do backfill UPDATE ... FROM exige PostgreSQL (coberto no harness Testcontainers).
    // Aqui validamos apenas o DDL ALTER TABLE executável da V26 sem reescrever a query como falso positivo.
    String url = "jdbc:h2:mem:v26_ddl_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE";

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
      int executedAlterCount = 0;
      for (String rawStatement : v26Sql.split(";")) {
        String stmt = rawStatement.strip();
        if (stmt.startsWith("ALTER TABLE") || (stmt.contains("ALTER TABLE") && !stmt.contains("UPDATE "))) {
          st.execute(stmt);
          executedAlterCount++;
        }
      }

      assertTrue(executedAlterCount >= 2, "V26 deve executar ALTER TABLE em rewards e transaction_history");
      assertEquals(
          Set.of("reward_id", "reward_type", "category", "base_duration_minutes", "debt_reference_profile"),
          readColumnNames(conn, "rewards"));
      assertTrue(readColumnNames(conn, "transaction_history").containsAll(
          Set.of("reward_type_snapshot", "reward_category_snapshot", "duration_minutes_snapshot")));
      assertTrue(v26Sql.contains("UPDATE transaction_history th")
          && v26Sql.contains("FROM rewards r")
          && v26Sql.contains("WHERE th.reference_id = r.reward_id"));
    }
  }

  private Set<String> readColumnNames(Connection conn, String tableName) throws Exception {
    Set<String> columns = new HashSet<>();
    DatabaseMetaData meta = conn.getMetaData();
    try (ResultSet rs = meta.getColumns(null, null, tableName, null)) {
      while (rs.next()) {
        columns.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));
      }
    }
    return columns;
  }
}
