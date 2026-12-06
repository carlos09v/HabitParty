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

class V30FocusEffortIntegrityAndIndexesMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V30 em classpath:db/migration")
  void flywayShouldDiscoverV30Migration() {
    String url = "jdbc:h2:mem:v30_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v30 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "30".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v30);
  }

  @Test
  @DisplayName("Script V30 deve adicionar task_link_locked em focus_records e criar os índices parciais de desempenho")
  void v30SqlShouldAddTaskLinkLockedAndPerformanceIndexes() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V30__focus_effort_integrity_and_indexes.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE focus_records"));
    assertTrue(sql.contains("ADD COLUMN IF NOT EXISTS task_link_locked BOOLEAN NOT NULL DEFAULT FALSE"));
    assertTrue(sql.contains("idx_focus_records_inventory_item_start"));
    assertTrue(sql.contains("idx_focus_records_task_end_start"));
    assertTrue(sql.contains("DROP INDEX IF EXISTS idx_focus_records_task_id"));
    assertTrue(sql.contains("idx_focus_records_user_end_productive_task"));
    assertTrue(sql.contains("idx_tx_history_user_type_ref_created"));
  }
}
