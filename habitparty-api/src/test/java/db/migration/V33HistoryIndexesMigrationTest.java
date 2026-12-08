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

class V33HistoryIndexesMigrationTest {

  @Test
  @DisplayName("Flyway deve descobrir a migration V33 em classpath:db/migration")
  void flywayShouldDiscoverV33Migration() {
    String url = "jdbc:h2:mem:v33_discovery_" + UUID.randomUUID().toString().replace("-", "")
        + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    Flyway flyway = Flyway.configure()
        .dataSource(url, "sa", "")
        .locations("classpath:db/migration")
        .load();

    MigrationInfo v33 = Arrays.stream(flyway.info().all())
        .filter(info -> info.getVersion() != null && "33".equals(info.getVersion().getVersion()))
        .findFirst()
        .orElse(null);

    assertNotNull(v33);
    assertNotNull(v33.getChecksum());
  }

  @Test
  @DisplayName("Script V33 deve criar índices parciais de ordenação por ouro e índices GIN pg_trgm seguros")
  void v33SqlShouldCreateGoldSortAndSafeTrgmIndexes() throws Exception {
    Path migrationPath = Path.of(
        "src/main/resources/db/migration/V33__history_gold_sort_and_trgm_search_indexes.sql");
    String sql = Files.readString(migrationPath, StandardCharsets.UTF_8);

    assertTrue(sql.contains("idx_tx_history_user_visible_gold_desc"));
    assertTrue(sql.contains("idx_tx_history_user_visible_gold_asc"));
    assertTrue(sql.contains("CREATE EXTENSION IF NOT EXISTS pg_trgm"));
    assertTrue(sql.contains("idx_tx_history_name_trgm"));
    assertTrue(sql.contains("idx_tx_history_column_trgm"));
    assertTrue(sql.contains("idx_tx_history_desc_trgm"));
  }
}
