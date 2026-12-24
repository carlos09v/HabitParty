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

import com.habitparty.adapters.out.persistence.mappers.UserArtifactMapper;
import com.habitparty.adapters.out.persistence.repository.UserArtifactJpaRepository;
import com.habitparty.application.ports.UserArtifactRepository;
import com.habitparty.core.domain.entities.achievement.UserArtifact;

import jakarta.persistence.EntityManager;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Component
public class UserArtifactAdapter implements UserArtifactRepository {
  private static final int BATCH_CHUNK_SIZE = 100;
  private static final String BATCH_INSERT_SQL = """
      INSERT INTO user_artifacts (user_id, artifact_id, obtained_source, unlocked_at, is_seen)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT DO NOTHING
      """;

  private record UserArtifactKey(UUID userId, UUID artifactId) {}

  private final UserArtifactJpaRepository repository;
  private final UserArtifactMapper mapper;
  private JdbcTemplate jdbcTemplate;
  private EntityManager entityManager;
  private volatile Boolean isPostgres;

  public UserArtifactAdapter(UserArtifactJpaRepository repository, UserArtifactMapper mapper) {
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
  public List<UserArtifact> findAllByUserId(UUID userId) {
    return repository.findAllByUserIdOrderByUnlockedAtDesc(userId).stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public List<UserArtifact> findUnseenByUserId(UUID userId) {
    return repository.findAllByUserIdAndSeenFalseOrderByUnlockedAtDesc(userId).stream()
        .map(mapper::toDomain)
        .toList();
  }

  @Override
  public long countByUserId(UUID userId) {
    return repository.countByUserId(userId);
  }

  @Override
  @Transactional
  public UserArtifact save(UserArtifact userArtifact) {
    repository.insertIfAbsent(
        userArtifact.getUserId(),
        userArtifact.getArtifactId(),
        userArtifact.getObtainedSource(),
        userArtifact.getUnlockedAt(),
        userArtifact.isSeen());
    return userArtifact;
  }

  @Override
  @Transactional
  public List<UserArtifact> saveAll(List<UserArtifact> userArtifacts) {
    if (userArtifacts == null || userArtifacts.isEmpty()) {
      return List.of();
    }
    if (jdbcTemplate != null) {
      if (entityManager != null) {
        entityManager.flush();
      }
      if (jdbcTemplate.getDataSource() != null) {
        Boolean postgres = detectPostgreSql();
        if (Boolean.TRUE.equals(postgres)) {
          return batchInsertPostgresReturning(userArtifacts);
        }
        if (postgres == null) {
          return insertIndividually(userArtifacts);
        }
      }
      List<Object[]> batchArgs = new ArrayList<>(userArtifacts.size());
      for (UserArtifact ua : userArtifacts) {
        batchArgs.add(new Object[] {
            ua.getUserId(),
            ua.getArtifactId(),
            ua.getObtainedSource(),
            Timestamp.valueOf(ua.getUnlockedAt()),
            ua.isSeen()
        });
      }
      int[] counts = jdbcTemplate.batchUpdate(BATCH_INSERT_SQL, batchArgs);
      List<UserArtifact> inserted = new ArrayList<>(userArtifacts.size());
      for (int i = 0; i < counts.length && i < userArtifacts.size(); i++) {
        if (counts[i] > 0) {
          inserted.add(userArtifacts.get(i));
        } else if (counts[i] == Statement.SUCCESS_NO_INFO) {
          log.warn("batchUpdate retornou Statement.SUCCESS_NO_INFO ao persistir artefato {}",
              userArtifacts.get(i).getArtifactId());
        }
      }
      return inserted;
    }
    return insertIndividually(userArtifacts);
  }

  private List<UserArtifact> batchInsertPostgresReturning(List<UserArtifact> userArtifacts) {
    List<UserArtifact> inserted = new ArrayList<>(userArtifacts.size());
    for (int offset = 0; offset < userArtifacts.size(); offset += BATCH_CHUNK_SIZE) {
      int end = Math.min(offset + BATCH_CHUNK_SIZE, userArtifacts.size());
      List<UserArtifact> chunk = userArtifacts.subList(offset, end);
      StringBuilder sql = new StringBuilder(
          "INSERT INTO user_artifacts (user_id, artifact_id, obtained_source, unlocked_at, is_seen) VALUES ");
      for (int i = 0; i < chunk.size(); i++) {
        if (i > 0) {
          sql.append(", ");
        }
        sql.append("(?, ?, ?, ?, ?)");
      }
      sql.append(" ON CONFLICT DO NOTHING RETURNING user_id, artifact_id");

      List<UserArtifactKey> returnedKeys = jdbcTemplate.query(
          sql.toString(),
          ps -> {
            int idx = 1;
            for (UserArtifact ua : chunk) {
              ps.setObject(idx++, ua.getUserId());
              ps.setObject(idx++, ua.getArtifactId());
              ps.setString(idx++, ua.getObtainedSource());
              ps.setTimestamp(idx++, Timestamp.valueOf(ua.getUnlockedAt()));
              ps.setBoolean(idx++, ua.isSeen());
            }
          },
          (rs, rowNum) -> new UserArtifactKey(
              rs.getObject(1, UUID.class),
              rs.getObject(2, UUID.class)));

      Set<UserArtifactKey> insertedKeys = new HashSet<>(returnedKeys);
      for (UserArtifact ua : chunk) {
        if (insertedKeys.remove(new UserArtifactKey(ua.getUserId(), ua.getArtifactId()))) {
          inserted.add(ua);
        }
      }
    }
    return inserted;
  }

  private List<UserArtifact> insertIndividually(List<UserArtifact> userArtifacts) {
    List<UserArtifact> inserted = new ArrayList<>(userArtifacts.size());
    for (UserArtifact ua : userArtifacts) {
      int rows = repository.insertIfAbsent(
          ua.getUserId(),
          ua.getArtifactId(),
          ua.getObtainedSource(),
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
      log.warn("Falha transitória ao detectar dialeto JDBC para UserArtifactAdapter; usando insertIfAbsent.", ex);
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

  @Override
  @Transactional
  public void deleteAchievementArtifactsByUserId(UUID userId) {
    repository.deleteAchievementArtifactsByUserId(userId);
  }
}
