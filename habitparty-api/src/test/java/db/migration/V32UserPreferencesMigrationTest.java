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

class V32UserPreferencesMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V32 em classpath:db/migration")
  void flywayShouldDiscoverV32Migration() {
    String url = "jdbc:h2:mem:v32_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v32 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "32".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v32);
    assertNotNull(v32.getChecksum());
  }

  @Test
  @DisplayName("Script V32 deve criar tabela user_preferences 1:1, migrar colunas de users e remover colunas antigas")
  void v32SqlShouldCreateUserPreferencesAndMigrateLegacyColumns() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V32__create_user_preferences_and_onboarding_guide.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("CREATE TABLE IF NOT EXISTS user_preferences"));
    assertTrue(sql.contains("user_id                  UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE"));
    assertTrue(sql.contains("onboarding_guide         JSONB NOT NULL"));
    assertTrue(sql.contains("hidden_welcome_cards     JSONB NOT NULL"));
    assertTrue(sql.contains("INSERT INTO user_preferences"));
    assertTrue(sql.contains("ON CONFLICT (user_id) DO NOTHING"));
    assertTrue(sql.contains("{\"dismissed\":true,\"collapsed\":false,\"completedSteps\":[],\"completedAt\":null}"));
    assertTrue(sql.contains("DROP COLUMN IF EXISTS theme"));
    assertTrue(sql.contains("DROP COLUMN IF EXISTS experience_mode"));
    assertTrue(sql.contains("DROP COLUMN IF EXISTS focus_preferences"));
  }
}
