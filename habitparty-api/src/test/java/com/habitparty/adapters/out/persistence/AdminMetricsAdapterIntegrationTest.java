package com.habitparty.adapters.out.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.adapters.in.web.dtos.response.admin.UserStorageBreakdownDTO;
import com.habitparty.application.ports.AdminMetricsRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.projections.UserStorageBreakdownProjection;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.task.TaskDifficulty;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class AdminMetricsAdapterIntegrationTest {

  @Autowired
  private AdminMetricsRepository adminMetricsRepository;

  @Autowired
  private UserRepository userRepository;

  @Autowired
  private TransactionHistoryRepository transactionHistoryRepository;

  @Autowired
  private JdbcTemplate jdbcTemplate;

  @BeforeEach
  void ensureTablesInH2() {
    jdbcTemplate.execute("""
        CREATE TABLE IF NOT EXISTS tasks (
          task_id UUID PRIMARY KEY,
          board_column_id UUID NOT NULL,
          user_id UUID NOT NULL,
          name VARCHAR(255) NOT NULL,
          description VARCHAR(2000),
          order_index INTEGER NOT NULL,
          priority VARCHAR(50),
          tags VARCHAR ARRAY,
          difficulty VARCHAR(50) NOT NULL,
          status VARCHAR(50) NOT NULL,
          task_type VARCHAR(50) NOT NULL,
          is_hardcore_mode_enabled BOOLEAN NOT NULL,
          due_date DATE,
          total_focus_minutes INTEGER NOT NULL DEFAULT 0,
          focus_cycles_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL,
          version BIGINT NOT NULL DEFAULT 0
        )
        """);

    jdbcTemplate.execute("""
        CREATE TABLE IF NOT EXISTS transaction_history (
          transaction_history_id UUID PRIMARY KEY,
          user_id UUID NOT NULL,
          transaction_type VARCHAR(50) NOT NULL,
          reference_id UUID,
          name_snapshot VARCHAR(255) NOT NULL,
          gold_amount NUMERIC(38, 2),
          xp_amount INTEGER,
          price_snapshot NUMERIC(38, 2),
          icon_snapshot VARCHAR(255),
          difficulty_snapshot VARCHAR(50),
          package_level_snapshot VARCHAR(50),
          tags_snapshot VARCHAR ARRAY,
          column_name_snapshot VARCHAR(255),
          description_snapshot VARCHAR(500),
          checklist_completed_snapshot BOOLEAN,
          effort_units_snapshot INTEGER,
          reward_type_snapshot VARCHAR(30),
          reward_category_snapshot VARCHAR(30),
          duration_minutes_snapshot INTEGER,
          debt_principal_snapshot NUMERIC(10, 2),
          debt_interest_snapshot NUMERIC(10, 2),
          debt_remaining_snapshot NUMERIC(10, 2),
          reversal_snapshot TEXT,
          reversed_at TIMESTAMP,
          search_text TEXT,
          tags_search TEXT,
          hidden_from_history BOOLEAN NOT NULL DEFAULT FALSE,
          hidden_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL
        )
        """);
  }

  @Test
  @DisplayName("calculateUserStorageBreakdown contabiliza total de registros e quantidade oculta no histórico")
  void shouldCountTotalAndHiddenHistoryRecordsInStorageBreakdown() {
    UUID userId = UUID.randomUUID();
    String suffix = userId.toString().substring(0, 8);
    User user = new User(
        userId,
        UserRole.USER,
        false,
        false,
        null,
        null,
        SubscriptionStatus.FREE,
        null,
        "Admin Metrics User",
        "metrics_" + suffix,
        "metrics_" + suffix + "@habitparty.test",
        "hashed",
        true,
        LocalDateTime.now(),
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.PREFER_NOT_TO_SAY,
        0,
        0,
        0,
        LocalDateTime.now());
    userRepository.save(user);

    UUID txVisible1 = UUID.randomUUID();
    UUID txVisible2 = UUID.randomUUID();
    UUID txHidden = UUID.randomUUID();
    LocalDateTime now = LocalDateTime.of(2026, 12, 14, 10, 0);

    transactionHistoryRepository.save(new TransactionHistory(
        txVisible1, userId, UUID.randomUUID(), new BigDecimal("5.00"), 10, null,
        TransactionType.HABIT_COMPLETED, "Hábito 1", null, null, TaskDifficulty.EASY,
        List.of(), null, null, now));
    transactionHistoryRepository.save(new TransactionHistory(
        txVisible2, userId, UUID.randomUUID(), new BigDecimal("5.00"), 10, null,
        TransactionType.HABIT_COMPLETED, "Hábito 2", null, null, TaskDifficulty.EASY,
        List.of(), null, null, now.plusMinutes(5)));
    transactionHistoryRepository.save(new TransactionHistory(
        txHidden, userId, UUID.randomUUID(), new BigDecimal("5.00"), 10, null,
        TransactionType.HABIT_COMPLETED, "Hábito Oculto", null, null, TaskDifficulty.EASY,
        List.of(), null, null, now.plusMinutes(10)));

    transactionHistoryRepository.hideByIdAndUserId(txHidden, userId);

    UserStorageBreakdownProjection breakdown = adminMetricsRepository.calculateUserStorageBreakdown(userId);
    assertEquals(3L, breakdown.historyCount());
    assertEquals(1L, breakdown.hiddenHistoryCount());
    assertTrue(breakdown.historyBytes() > 0L);

    UserStorageBreakdownDTO dto = UserStorageBreakdownDTO.fromProjection(breakdown);
    assertEquals(3L, dto.historyCount());
    assertEquals(1L, dto.hiddenHistoryCount());
  }
}
