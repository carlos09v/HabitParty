package db.migration;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class V36HistorySearchAndPartialIndexesMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V36 em classpath:db/migration")
  void flywayShouldDiscoverV36Migration() {
    String url = "jdbc:h2:mem:v36_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v36 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "36".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v36);
    assertNotNull(v36.getChecksum());
  }

  @Test
  @DisplayName("Script V36 deve criar search_text, tags_search, trigger, índice GIN único e índices parciais")
  void v36SqlShouldCreateSearchColumnsTriggerAndPartialIndexes() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V36__history_search_text_and_partial_indexes.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("search_text TEXT"));
    assertTrue(sql.contains("tags_search TEXT"));
    assertTrue(sql.contains("hidden_at TIMESTAMP"));
    assertTrue(sql.contains("hp_sync_tx_history_search_columns"));
    assertTrue(sql.contains("trg_tx_history_sync_search"));
    assertTrue(sql.contains("DROP INDEX IF EXISTS idx_tx_history_name_trgm"));
    assertTrue(sql.contains("idx_tx_history_search_trgm"));
    assertTrue(sql.contains("idx_tx_history_tags_search_trgm"));
    assertTrue(sql.contains("idx_tx_history_user_visible_created"));
    assertTrue(sql.contains("idx_tx_history_user_visible_type_created"));
    assertTrue(sql.contains("idx_tx_history_user_hidden_created"));
    assertTrue(sql.contains("idx_tx_history_hidden_at"));
    assertTrue(sql.contains("idx_tx_history_reversal_snapshot_candidates"));
    assertTrue(sql.contains("WHERE hidden_from_history = FALSE"));
    assertTrue(sql.contains("WHERE hidden_from_history = TRUE"));
    assertTrue(sql.contains("duration_minutes_snapshot = CASE"));
    assertTrue(sql.contains("transaction_type = 'FOCUS_COMPLETED'"));
    assertTrue(sql.contains("v_clean := btrim(v_tag)"));
  }
}
