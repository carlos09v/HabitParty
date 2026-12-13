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

class V34MigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V34 em classpath:db/migration")
  void flywayShouldDiscoverV34Migration() {
    String url = "jdbc:h2:mem:v34_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v34 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "34".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v34);
    assertNotNull(v34.getChecksum());
  }

  @Test
  @DisplayName("Script V34 deve adicionar colunas de estorno, vínculo de fila no inventário e tabela reward_queue_items")
  void v34SqlShouldDeclareReversalAndQueueSchema() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V34__reward_queue_and_transaction_reversal.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("reversal_snapshot"));
    assertTrue(sql.contains("reversed_at"));
    assertTrue(sql.contains("idx_tx_history_user_debt_active"));
    assertTrue(sql.contains("selected_queue_item_id"));
    assertTrue(sql.contains("selected_queue_title"));
    assertTrue(sql.contains("selected_queue_url"));
    assertTrue(sql.contains("CREATE TABLE IF NOT EXISTS reward_queue_items"));
    assertTrue(sql.contains("idx_reward_queue_user_reward_order"));
    assertTrue(sql.contains("ALTER TABLE checklist_item"));
    assertTrue(sql.contains("DROP COLUMN IF EXISTS is_rewarded"));
    assertTrue(sql.contains("ALTER TABLE user_preferences"));
    assertTrue(sql.contains("ui_style"));
  }
}
