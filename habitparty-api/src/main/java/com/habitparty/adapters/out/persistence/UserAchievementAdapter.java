package com.habitparty.adapters.out.persistence;

import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.adapters.out.persistence.mappers.UserAchievementMapper;
import com.habitparty.adapters.out.persistence.repository.UserAchievementJpaRepository;
import com.habitparty.application.ports.UserAchievementRepository;
import com.habitparty.core.domain.entities.achievement.UserAchievement;

import jakarta.persistence.EntityManager;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class UserAchievementAdapter implements UserAchievementRepository {
  private static final int BATCH_CHUNK_SIZE = 100;
  private static final String BATCH_INSERT_SQL = """
      INSERT INTO user_achievements (user_id, achievement_id, unlocked_at, is_seen)
      VALUES (?, ?, ?, ?)
      ON CONFLICT DO NOTHING
      """;

  private record UserAchievementKey(UUID userId, UUID achievementId) {}

  private final UserAchievementJpaRepository repository;
  private final UserAchievementMapper mapper;
  private JdbcTemplate jdbcTemplate;
  private EntityManager entityManager;
  private volatile Boolean isPostgres;

  public UserAchievementAdapter(UserAchievementJpaRepository repository, UserAchievementMapper mapper) {
    this.repository = repository;
    this.mapper = mapper;
  }

  @Autowired(required = false)
  public void setJdbcTemplate(@Nullable JdbcTemplate jdbcTemplate) {
    this.jdbcTemplate = jdbcTemplate;
  }

  @Autowired(required = false)
  public void setEntityManager(@Nullable EntityManager entityManager) {
    this.entityManager = entityManager;
  }

  @Override
  public List<UserAchievement> findAllByUserId(UUID userId) {
    return repository.findAllByUserIdOrderByUnlockedAtDesc(userId).stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public List<UserAchievement> findUnseenByUserId(UUID userId) {
    return repository.findAllByUserIdAndSeenFalseOrderByUnlockedAtDesc(userId).stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  @Transactional
  public UserAchievement save(UserAchievement userAchievement) {
    repository.insertIfAbsent(
        userAchievement.getUserId(),
        userAchievement.getAchievementId(),
        userAchievement.getUnlockedAt(),
        userAchievement.isSeen());
    return userAchievement;
  }

  @Override
  @Transactional
  public List<UserAchievement> saveAll(List<UserAchievement> userAchievements) {
    if (userAchievements == null || userAchievements.isEmpty()) {
      return List.of();
    }
    if (jdbcTemplate != null) {
      if (entityManager != null) {
        entityManager.flush();
      }
      if (jdbcTemplate.getDataSource() != null) {
        Boolean postgres = detectPostgreSql();
        if (Boolean.TRUE.equals(postgres)) {
          return batchInsertPostgresReturning(userAchievements);
        }
        if (postgres == null) {
          return insertIndividually(userAchievements);
        }
      }
      List<Object[]> batchArgs = new ArrayList<>(userAchievements.size());
      for (UserAchievement ua : userAchievements) {
        batchArgs.add(new Object[] {
            ua.getUserId(),
            ua.getAchievementId(),
            Timestamp.valueOf(ua.getUnlockedAt()),
            ua.isSeen()
        });
      }
      int[] counts = jdbcTemplate.batchUpdate(BATCH_INSERT_SQL, batchArgs);
      List<UserAchievement> inserted = new ArrayList<>(userAchievements.size());
      for (int i = 0; i < counts.length && i < userAchievements.size(); i++) {
        if (counts[i] > 0) {
          inserted.add(userAchievements.get(i));
        } else if (counts[i] == Statement.SUCCESS_NO_INFO) {
          log.warn("batchUpdate retornou Statement.SUCCESS_NO_INFO ao persistir conquista {}",
              userAchievements.get(i).getAchievementId());
        }
      }
      return inserted;
    }
    return insertIndividually(userAchievements);
  }

  private List<UserAchievement> batchInsertPostgresReturning(List<UserAchievement> userAchievements) {
    List<UserAchievement> inserted = new ArrayList<>(userAchievements.size());
    for (int offset = 0; offset < userAchievements.size(); offset += BATCH_CHUNK_SIZE) {
      int end = Math.min(offset + BATCH_CHUNK_SIZE, userAchievements.size());
      List<UserAchievement> chunk = userAchievements.subList(offset, end);
      StringBuilder sql = new StringBuilder(
          "INSERT INTO user_achievements (user_id, achievement_id, unlocked_at, is_seen) VALUES ");
      for (int i = 0; i < chunk.size(); i++) {
        if (i > 0) {
          sql.append(", ");
        }
        sql.append("(?, ?, ?, ?)");
      }
      sql.append(" ON CONFLICT DO NOTHING RETURNING user_id, achievement_id");

      List<UserAchievementKey> returnedKeys = jdbcTemplate.query(
          sql.toString(),
          ps -> {
            int idx = 1;
            for (UserAchievement ua : chunk) {
              ps.setObject(idx++, ua.getUserId());
              ps.setObject(idx++, ua.getAchievementId());
              ps.setTimestamp(idx++, Timestamp.valueOf(ua.getUnlockedAt()));
              ps.setBoolean(idx++, ua.isSeen());
            }
          },
          (rs, rowNum) -> new UserAchievementKey(
              rs.getObject(1, UUID.class),
              rs.getObject(2, UUID.class)));

      Set<UserAchievementKey> insertedKeys = new HashSet<>(returnedKeys);
      for (UserAchievement ua : chunk) {
        if (insertedKeys.remove(new UserAchievementKey(ua.getUserId(), ua.getAchievementId()))) {
          inserted.add(ua);
        }
      }
    }
    return inserted;
  }

  private List<UserAchievement> insertIndividually(List<UserAchievement> userAchievements) {
    List<UserAchievement> inserted = new ArrayList<>(userAchievements.size());
    for (UserAchievement ua : userAchievements) {
      int rows = repository.insertIfAbsent(
          ua.getUserId(),
          ua.getAchievementId(),
          ua.getUnlockedAt(),
          ua.isSeen());
      if (rows > 0) {
        inserted.add(ua);
      }
    }
    return inserted;
  }

  @Nullable
  private Boolean detectPostgreSql() {
    Boolean cached = this.isPostgres;
    if (cached != null) {
      return cached;
    }
    try {
      Boolean detected = jdbcTemplate.execute((ConnectionCallback<Boolean>) conn -> {
        String product = conn.getMetaData().getDatabaseProductName();
        return product != null && product.toLowerCase(Locale.ROOT).contains("postgresql");
      });
      if (detected != null) {
        this.isPostgres = detected;
      }
      return detected;
    } catch (RuntimeException ex) {
      log.warn("Falha transitória ao detectar dialeto JDBC para UserAchievementAdapter; usando insertIfAbsent.", ex);
      return null;
    }
  }

  @Override
  @Transactional
  public void markAllSeenByUserId(UUID userId) {
    repository.markAllSeenByUserId(userId);
  }

  @Override
  @Transactional
  public void deleteAllByUserId(UUID userId) {
    repository.deleteAllByUserId(userId);
  }
}
