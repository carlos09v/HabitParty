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

class V28BoardColumnFocusAndDailyHistoryMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V28 em classpath:db/migration")
  void flywayShouldDiscoverV28Migration() {
    String url = "jdbc:h2:mem:v28_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v28 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "28".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v28);
  }

  @Test
  @DisplayName("Script V28 deve adicionar include_in_focus, linked_focus_activity_id com FK ON DELETE SET NULL e índices")
  void v28SqlShouldAddColumnFocusFieldsAndDailyHistoryIndex() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V28__add_board_column_focus_link_and_daily_history_index.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE board_columns"));
    assertTrue(sql.contains("include_in_focus BOOLEAN NOT NULL DEFAULT TRUE"));
    assertTrue(sql.contains("linked_focus_activity_id UUID NULL"));
    assertTrue(sql.contains("fk_board_columns_linked_focus_activity"));
    assertTrue(sql.contains("REFERENCES public.focus_activity (focus_activity_id)"));
    assertTrue(sql.contains("ON DELETE SET NULL"));
    assertTrue(sql.contains("idx_board_columns_linked_focus_activity"));
    assertTrue(sql.contains("idx_tx_history_user_type_created"));
    assertTrue(sql.contains("ON transaction_history (user_id, transaction_type, created_at DESC)"));
  }
}
