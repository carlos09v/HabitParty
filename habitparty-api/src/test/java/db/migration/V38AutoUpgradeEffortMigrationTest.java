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

class V38AutoUpgradeEffortMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V38 em classpath:db/migration")
  void flywayShouldDiscoverV38Migration() {
    String url = "jdbc:h2:mem:v38_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v38 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "38".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v38);
    assertNotNull(v38.getChecksum());
  }

  @Test
  @DisplayName("Script V38 deve adicionar auto_upgrade_effort_on_complete com padrão TRUE em user_preferences")
  void v38SqlShouldAddAutoUpgradeEffortColumnWithTrueDefault() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V38__add_auto_upgrade_effort_on_complete.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE user_preferences"));
    assertTrue(sql.contains("ADD COLUMN IF NOT EXISTS auto_upgrade_effort_on_complete BOOLEAN NOT NULL DEFAULT TRUE"));
  }
}
