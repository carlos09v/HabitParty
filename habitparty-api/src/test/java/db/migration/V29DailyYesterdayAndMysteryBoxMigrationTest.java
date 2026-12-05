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

class V29DailyYesterdayAndMysteryBoxMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V29 em classpath:db/migration")
  void flywayShouldDiscoverV29Migration() {
    String url = "jdbc:h2:mem:v29_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v29 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "29".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v29);
  }

  @Test
  @DisplayName("Script V29 deve adicionar colunas de quebra de streak na daily e tipo MYSTERY_BOX_OPENED no histórico")
  void v29SqlShouldAddDailyStreakBreakColumnsAndMysteryBoxTransactionType() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V29__daily_yesterday_completion_and_mystery_box_opened.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("ALTER TABLE daily"));
    assertTrue(sql.contains("previous_streak_before_break INTEGER NOT NULL DEFAULT 0"));
    assertTrue(sql.contains("streak_broken_on_date DATE NULL"));
    assertTrue(sql.contains("transaction_history_transaction_type_check"));
    assertTrue(sql.contains("'MYSTERY_BOX_OPENED'"));
    assertTrue(sql.contains("SET transaction_type = 'MYSTERY_BOX_OPENED'"));
    assertTrue(sql.contains("idx_tx_history_user_financial_created"));
  }
}
