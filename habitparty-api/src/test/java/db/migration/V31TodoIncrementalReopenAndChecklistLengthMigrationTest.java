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

class V31TodoIncrementalReopenAndChecklistLengthMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V31 em classpath:db/migration")
  void flywayShouldDiscoverV31Migration() {
    String url = "jdbc:h2:mem:v31_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v31 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "31".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v31);
    assertNotNull(v31.getChecksum());
  }

  @Test
  @DisplayName("Script V31 deve adicionar colunas de piso pago na tabela todo, garantir limite de 40 caracteres em checklist_item.name e adicionar focus_preferences em users")
  void v31SqlShouldAddTodoClaimedColumnsAndEnsureChecklistLength40() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V31__todo_incremental_reopen_and_checklist_length.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("claimed_xp INTEGER NOT NULL DEFAULT 0"));
    assertTrue(sql.contains("claimed_coins NUMERIC(19, 2) NOT NULL DEFAULT 0.00"));
    assertTrue(sql.contains("claimed_effort_units INTEGER NOT NULL DEFAULT 0"));
    assertTrue(sql.contains("claimed_difficulty VARCHAR(30) NULL"));
    assertTrue(sql.contains("last_completion_rewarded BOOLEAN NOT NULL DEFAULT FALSE"));
    assertTrue(sql.contains("WHERE th.user_id = t.user_id"));
    assertTrue(sql.contains("AND th.reference_id = t.task_id"));
    assertTrue(sql.contains("ALTER TABLE checklist_item"));
    assertTrue(sql.contains("TYPE VARCHAR(40)"));
    assertTrue(sql.contains("ADD COLUMN IF NOT EXISTS focus_preferences JSONB"));
  }
}
