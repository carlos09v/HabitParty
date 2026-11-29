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

class V27RefreshTokensMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V27 em classpath:db/migration")
  void flywayShouldDiscoverV27Migration() {
    String url = "jdbc:h2:mem:v27_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v27 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "27".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v27);
  }

  @Test
  @DisplayName("Script V27 deve adicionar family_id, rotated_at, absolute_expiration_date, backfill e índices")
  void v27SqlShouldAddFamilyGraceWindowAndAbsoluteExpiration() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V27__enhance_refresh_tokens_family_and_grace_window.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE refresh_tokens"));
    assertTrue(sql.contains("family_id UUID"));
    assertTrue(sql.contains("rotated_at TIMESTAMPTZ NULL"));
    assertTrue(sql.contains("absolute_expiration_date TIMESTAMPTZ"));
    assertTrue(sql.contains("idx_refresh_tokens_family_id"));
    assertTrue(sql.contains("idx_refresh_tokens_family_active"));
    assertTrue(sql.contains("ALTER TABLE user_stats"));
    assertTrue(sql.contains("recoverable_streak INTEGER NOT NULL DEFAULT 0"));
    assertTrue(sql.contains("recoverable_streak_missed_date DATE"));
    assertTrue(sql.contains("recoverable_streak_expires_on DATE"));
    assertTrue(sql.contains("last_streak_recovery_date DATE"));
    assertTrue(sql.contains("last_recovered_missed_date DATE"));
    assertTrue(sql.contains("'STREAK_RECOVERED'"));
    assertTrue(sql.contains("ALTER TABLE rewards"));
    assertTrue(sql.contains("debt_interest_started_on DATE"));
    assertTrue(sql.contains("debt_interest_daily_rate NUMERIC(5, 4)"));
    assertTrue(sql.contains("debt_interest_cap_rate NUMERIC(5, 4)"));
    assertTrue(sql.contains("debt_grace_days INTEGER"));
    assertTrue(sql.contains("is_hardcore_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE"));
    assertTrue(sql.contains("debt_original_principal NUMERIC(10, 2)"));
    assertTrue(sql.contains("debt_accrued_interest_carry NUMERIC(10, 2) NOT NULL DEFAULT 0.00"));
    assertTrue(sql.contains("debt_interest_paid_total NUMERIC(10, 2) NOT NULL DEFAULT 0.00"));
    assertTrue(sql.contains("chk_rewards_debt_partial_amounts"));
    assertTrue(sql.contains("CASE WHEN debt_reference_profile = 'CONSTRUCTIVE' THEN 0.0250 ELSE 0.0500 END"));
    assertTrue(sql.contains("idx_rewards_user_hardcore_debt"));
    assertTrue(sql.contains("debt_principal_snapshot NUMERIC(10, 2)"));
    assertTrue(sql.contains("debt_interest_snapshot NUMERIC(10, 2)"));
    assertTrue(sql.contains("debt_remaining_snapshot NUMERIC(10, 2)"));
  }
}
