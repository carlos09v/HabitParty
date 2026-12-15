package db.migration;

import static org.junit.jupiter.api.Assertions.assertFalse;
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

class V35MigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V35 em classpath:db/migration")
  void flywayShouldDiscoverV35Migration() {
    String url = "jdbc:h2:mem:v35_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v35 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "35".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v35);
    assertNotNull(v35.getChecksum());
  }

  @Test
  @DisplayName("Script V35 deve declarar track_time, vínculo em focus_records e padrão 'light' em user_preferences sem alterar linhas existentes")
  void v35SqlShouldDeclareTrackTimeAndLightDefault() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V35__reward_queue_track_time_and_light_default_theme.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE reward_queue_items"));
    assertTrue(sql.contains("track_time"));
    assertTrue(sql.contains("ALTER TABLE focus_records"));
    assertTrue(sql.contains("reward_queue_item_id"));
    assertTrue(sql.contains("queue_item_title_snapshot"));
    assertTrue(sql.contains("ON DELETE SET NULL"));
    assertTrue(sql.contains("idx_focus_records_user_queue_item"));
    assertTrue(sql.contains("INCLUDE (start_time, end_time, duration_minutes)"));
    assertTrue(sql.contains("WHERE reward_queue_item_id IS NOT NULL"));
    assertTrue(sql.contains("ALTER TABLE user_preferences"));
    assertTrue(sql.contains("SET DEFAULT 'light'"));
    assertFalse(sql.toUpperCase().contains("UPDATE USER_PREFERENCES"));
  }
}
