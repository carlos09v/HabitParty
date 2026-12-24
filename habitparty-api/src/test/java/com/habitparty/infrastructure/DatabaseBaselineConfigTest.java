package com.habitparty.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.Configuration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.core.io.ClassPathResource;
import org.springframework.util.StreamUtils;

class DatabaseBaselineConfigTest {

  private final DatabaseBaselineConfig config = new DatabaseBaselineConfig();

  @Test
  @DisplayName("Não deve executar baseline quando o banco não for PostgreSQL (ex: H2)")
  void shouldSkipBaselineForNonPostgresDatabase() throws Exception {
    DataSource dataSource = mock(DataSource.class);
    Connection connection = mock(Connection.class);
    DatabaseMetaData metaData = mock(DatabaseMetaData.class);
    Flyway flyway = mock(Flyway.class);
    Configuration flywayConfig = mock(Configuration.class);

    when(flyway.getConfiguration()).thenReturn(flywayConfig);
    when(flywayConfig.getDataSource()).thenReturn(dataSource);
    when(dataSource.getConnection()).thenReturn(connection);
    when(connection.getMetaData()).thenReturn(metaData);
    when(metaData.getDatabaseProductName()).thenReturn("H2");

    FlywayMigrationStrategy strategy = config.habitPartyFlywayMigrationStrategy();
    strategy.migrate(flyway);

    verify(connection, never()).createStatement();
    verify(flyway).migrate();
  }

  @Test
  @DisplayName("Não deve executar baseline quando banco PostgreSQL já possui flyway_schema_history")
  void shouldSkipBaselineWhenFlywayHistoryExists() throws Exception {
    DataSource dataSource = mock(DataSource.class);
    Connection connection = mock(Connection.class);
    DatabaseMetaData metaData = mock(DatabaseMetaData.class);
    ResultSet historyRs = mock(ResultSet.class);
    ResultSet emptyRs = mock(ResultSet.class);
    Flyway flyway = mock(Flyway.class);
    Configuration flywayConfig = mock(Configuration.class);

    when(flyway.getConfiguration()).thenReturn(flywayConfig);
    when(flywayConfig.getDataSource()).thenReturn(dataSource);
    when(dataSource.getConnection()).thenReturn(connection);
    when(connection.getMetaData()).thenReturn(metaData);
    when(connection.getSchema()).thenReturn("public");
    when(metaData.getDatabaseProductName()).thenReturn("PostgreSQL");
    when(metaData.getTables(any(), eq("public"), eq("flyway_schema_history"), any())).thenReturn(historyRs);
    when(historyRs.next()).thenReturn(true);
    when(metaData.getTables(any(), eq("public"), eq("users"), any())).thenReturn(emptyRs);
    when(metaData.getTables(any(), eq("public"), eq("USERS"), any())).thenReturn(emptyRs);
    when(emptyRs.next()).thenReturn(false);

    FlywayMigrationStrategy strategy = config.habitPartyFlywayMigrationStrategy();
    strategy.migrate(flyway);

    verify(connection, never()).createStatement();
    verify(flyway).migrate();
  }

  @Test
  @DisplayName("Não deve executar baseline quando banco PostgreSQL legado já possui tabela users")
  void shouldSkipBaselineWhenUsersTableAlreadyExists() throws Exception {
    DataSource dataSource = mock(DataSource.class);
    Connection connection = mock(Connection.class);
    DatabaseMetaData metaData = mock(DatabaseMetaData.class);
    ResultSet emptyHistoryRs = mock(ResultSet.class);
    ResultSet usersRs = mock(ResultSet.class);
    Flyway flyway = mock(Flyway.class);
    Configuration flywayConfig = mock(Configuration.class);

    when(flyway.getConfiguration()).thenReturn(flywayConfig);
    when(flywayConfig.getDataSource()).thenReturn(dataSource);
    when(dataSource.getConnection()).thenReturn(connection);
    when(connection.getMetaData()).thenReturn(metaData);
    when(connection.getSchema()).thenReturn("public");
    when(metaData.getDatabaseProductName()).thenReturn("PostgreSQL");
    when(metaData.getTables(any(), eq("public"), eq("flyway_schema_history"), any())).thenReturn(emptyHistoryRs);
    when(metaData.getTables(any(), eq("public"), eq("FLYWAY_SCHEMA_HISTORY"), any())).thenReturn(emptyHistoryRs);
    when(emptyHistoryRs.next()).thenReturn(false);
    when(metaData.getTables(any(), eq("public"), eq("users"), any())).thenReturn(usersRs);
    when(usersRs.next()).thenReturn(true);

    FlywayMigrationStrategy strategy = config.habitPartyFlywayMigrationStrategy();
    strategy.migrate(flyway);

    verify(connection, never()).createStatement();
    verify(flyway).migrate();
  }

  @Test
  @DisplayName("Deve adquirir advisory lock, zerar statement_timeout, aplicar baseline uma vez e liberar lock no PostgreSQL vazio")
  void shouldBootstrapFreshPostgresWithAdvisoryLockAndNoStatementTimeout() throws Exception {
    DataSource dataSource = mock(DataSource.class);
    Connection connection = mock(Connection.class);
    DatabaseMetaData metaData = mock(DatabaseMetaData.class);
    ResultSet emptyRs = mock(ResultSet.class);
    Statement statement = mock(Statement.class);
    Flyway flyway = mock(Flyway.class);
    Configuration flywayConfig = mock(Configuration.class);
    DatabaseBaselineConfig spyConfig = spy(config);

    when(flyway.getConfiguration()).thenReturn(flywayConfig);
    when(flywayConfig.getDataSource()).thenReturn(dataSource);
    when(dataSource.getConnection()).thenReturn(connection);
    when(connection.getMetaData()).thenReturn(metaData);
    when(connection.getSchema()).thenReturn("public");
    when(connection.getAutoCommit()).thenReturn(true);
    when(connection.createStatement()).thenReturn(statement);
    when(metaData.getDatabaseProductName()).thenReturn("PostgreSQL");
    when(metaData.getTables(any(), eq("public"), any(), any())).thenReturn(emptyRs);
    when(emptyRs.next()).thenReturn(false);
    doNothing().when(spyConfig).recordBaselineHistory(flyway);

    FlywayMigrationStrategy strategy = spyConfig.habitPartyFlywayMigrationStrategy();
    strategy.migrate(flyway);

    InOrder order = inOrder(statement, connection, spyConfig, flyway);
    order.verify(statement).execute("SELECT pg_advisory_lock(" + DatabaseBaselineConfig.BASELINE_ADVISORY_LOCK_KEY + ")");
    order.verify(connection).setAutoCommit(false);
    order.verify(statement).execute("SET LOCAL statement_timeout = '0'");
    order.verify(statement).execute(contains("CREATE TABLE IF NOT EXISTS users"));
    order.verify(connection).commit();
    order.verify(connection).setAutoCommit(true);
    order.verify(spyConfig).recordBaselineHistory(flyway);
    order.verify(statement).execute("SELECT pg_advisory_unlock(" + DatabaseBaselineConfig.BASELINE_ADVISORY_LOCK_KEY + ")");
    order.verify(flyway).migrate();
    verify(statement, times(1)).execute(contains("CREATE TABLE IF NOT EXISTS users"));
  }

  @Test
  @DisplayName("Baseline consolidado schema_v38.sql deve existir no classpath com 29 tabelas, 63 conquistas e 20 artefatos")
  void baselineSqlShouldContainExpectedTablesAndSeeds() throws Exception {
    ClassPathResource resource = new ClassPathResource(DatabaseBaselineConfig.BASELINE_RESOURCE_PATH);
    assertTrue(resource.exists(), "schema_v38.sql deve estar disponível no classpath");

    String sql;
    try (var input = resource.getInputStream()) {
      sql = StreamUtils.copyToString(input, StandardCharsets.UTF_8);
    }

    assertEquals(29, countMatches(sql, "(?m)^CREATE TABLE IF NOT EXISTS\\s+"), "Baseline deve criar exatamente 29 tabelas");
    assertEquals(63, countMatches(sql, "'a1000000-0000-4000-8000-0000000000[0-9]{2}'"),
        "Baseline deve semear 63 conquistas");
    assertEquals(20, countMatches(sql, "'b1000000-0000-4000-8000-0000000000[0-9]{2}'"),
        "Baseline deve semear 20 artefatos");
    assertTrue(sql.contains("hp_sync_tx_history_search_columns"));
    assertTrue(sql.contains("pg_trgm"));
  }

  private int countMatches(String content, String regex) {
    Matcher matcher = Pattern.compile(regex).matcher(content);
    int count = 0;
    while (matcher.find()) {
      count++;
    }
    return count;
  }
}
