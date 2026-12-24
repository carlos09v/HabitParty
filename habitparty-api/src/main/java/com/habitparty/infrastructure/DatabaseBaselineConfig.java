package com.habitparty.infrastructure;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Locale;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.io.ClassPathResource;
import org.springframework.util.StreamUtils;

import lombok.extern.slf4j.Slf4j;

/**
 * Flyway Community-safe bootstrap strategy for fresh PostgreSQL databases.
 *
 * <p>Because migrations V1..V38 assume core tables already existed before Flyway was introduced,
 * pointing the application at a brand-new empty PostgreSQL database would fail at V6. When neither
 * {@code flyway_schema_history} nor {@code users} exists on PostgreSQL, this strategy applies the
 * consolidated {@code db/baseline/schema_v38.sql} once, baselines Flyway at version 38, and then
 * executes {@code flyway.migrate()} so V39+ run normally.
 *
 * <p>Existing databases already migrated through V1..V38 are left completely untouched.
 */
@Slf4j
@Configuration
public class DatabaseBaselineConfig {

  static final String BASELINE_RESOURCE_PATH = "db/baseline/schema_v38.sql";
  static final String BASELINE_VERSION = "38";
  static final String BASELINE_DESCRIPTION = "Consolidated baseline schema through V38";
  static final long BASELINE_ADVISORY_LOCK_KEY = 7_381_038_038_001L;

  @Bean
  public FlywayMigrationStrategy habitPartyFlywayMigrationStrategy() {
    return flyway -> {
      DataSource dataSource = flyway.getConfiguration().getDataSource();
      if (dataSource != null) {
        bootstrapFreshPostgresIfNeeded(flyway, dataSource);
      }
      flyway.migrate();
    };
  }

  private void bootstrapFreshPostgresIfNeeded(Flyway flyway, DataSource dataSource) {
    try (Connection conn = dataSource.getConnection()) {
      String productName = conn.getMetaData().getDatabaseProductName();
      if (productName == null || !productName.toLowerCase(Locale.ROOT).contains("postgresql")) {
        return;
      }
      String schema = conn.getSchema();
      boolean hasFlywayHistory = tableExists(conn, schema, "flyway_schema_history");
      boolean hasUsersTable = tableExists(conn, schema, "users");
      if (hasFlywayHistory || hasUsersTable) {
        if (!hasFlywayHistory) {
          log.warn(
              "Tabela 'users' já existe sem 'flyway_schema_history'. Pulando baseline automático {}. "
                  + "Se um bootstrap anterior falhou antes do baseline, registre manualmente a versão {} ou recrie o banco vazio.",
              BASELINE_RESOURCE_PATH,
              BASELINE_VERSION);
        }
        return;
      }

      boolean locked = false;
      try {
        acquireAdvisoryLock(conn);
        locked = true;

        boolean lockedHasHistory = tableExists(conn, schema, "flyway_schema_history");
        boolean lockedHasUsers = tableExists(conn, schema, "users");
        if (!lockedHasHistory && !lockedHasUsers) {
          applyBaselineSql(conn);
          recordBaselineHistory(flyway);
        } else if (!lockedHasHistory) {
          log.warn(
              "Tabela 'users' criada durante a espera pelo advisory lock sem 'flyway_schema_history'. "
                  + "Pulando baseline automático {} — verifique o estado do bootstrap.",
              BASELINE_RESOURCE_PATH);
        }
      } finally {
        if (locked) {
          releaseAdvisoryLock(conn);
        }
      }
    } catch (SQLException e) {
      throw new IllegalStateException("Falha ao inspecionar ou inicializar o banco de dados PostgreSQL.", e);
    }
  }

  private void acquireAdvisoryLock(Connection conn) throws SQLException {
    try (Statement statement = conn.createStatement()) {
      statement.execute("SELECT pg_advisory_lock(" + BASELINE_ADVISORY_LOCK_KEY + ")");
    }
  }

  private void releaseAdvisoryLock(Connection conn) {
    try (Statement statement = conn.createStatement()) {
      statement.execute("SELECT pg_advisory_unlock(" + BASELINE_ADVISORY_LOCK_KEY + ")");
    } catch (SQLException e) {
      log.warn("Falha ao liberar pg_advisory_lock ({}) após bootstrap do baseline.", BASELINE_ADVISORY_LOCK_KEY, e);
    }
  }

  private void applyBaselineSql(Connection conn) throws SQLException {
    log.info("Banco PostgreSQL vazio detectado. Aplicando baseline consolidado {} (versão {})...",
        BASELINE_RESOURCE_PATH, BASELINE_VERSION);
    String baselineSql = loadBaselineSql();

    boolean previousAutoCommit = conn.getAutoCommit();
    conn.setAutoCommit(false);
    try (Statement statement = conn.createStatement()) {
      statement.execute("SET LOCAL statement_timeout = '0'");
      statement.execute(baselineSql);
      conn.commit();
    } catch (SQLException e) {
      conn.rollback();
      throw e;
    } finally {
      conn.setAutoCommit(previousAutoCommit);
    }
  }

  void recordBaselineHistory(Flyway flyway) {
    Flyway baselineFlyway = Flyway.configure()
        .configuration(flyway.getConfiguration())
        .baselineVersion(BASELINE_VERSION)
        .baselineDescription(BASELINE_DESCRIPTION)
        .load();
    baselineFlyway.baseline();
    log.info("Baseline Flyway registrado na versão {}. Executando migrações pendentes (V39+)...", BASELINE_VERSION);
  }

  private String loadBaselineSql() {
    ClassPathResource resource = new ClassPathResource(BASELINE_RESOURCE_PATH);
    try (var input = resource.getInputStream()) {
      return StreamUtils.copyToString(input, StandardCharsets.UTF_8);
    } catch (IOException e) {
      throw new UncheckedIOException("Não foi possível ler " + BASELINE_RESOURCE_PATH, e);
    }
  }

  private boolean tableExists(Connection conn, String schema, String tableName) throws SQLException {
    DatabaseMetaData metaData = conn.getMetaData();
    try (ResultSet rs = metaData.getTables(null, schema, tableName, new String[] {"TABLE"})) {
      if (rs.next()) {
        return true;
      }
    }
    try (ResultSet rs = metaData.getTables(null, schema, tableName.toUpperCase(Locale.ROOT), new String[] {"TABLE"})) {
      return rs.next();
    }
  }
}
