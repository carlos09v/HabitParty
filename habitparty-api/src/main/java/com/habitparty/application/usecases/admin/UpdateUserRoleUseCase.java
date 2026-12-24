package com.habitparty.application.usecases.admin;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.habitparty.application.ports.AdminAuditLogRepository;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.UserAuthStatePort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;
import com.habitparty.core.exceptions.UnauthorizedException;

@Service
@Transactional
public class UpdateUserRoleUseCase {
  // Advisory lock fixo para serializar rebaixamentos de ADMIN em PostgreSQL e impedir race condition de 0 admins.
  private static final long ADMIN_ROLE_LOCK_KEY = 4_815_162_342L;

  private final UserRepository userPort;
  private final RefreshTokenRepository refreshTokenRepository;
  private final AdminAuditLogRepository adminAuditLogRepository;
  private final UserAuthStatePort userAuthStatePort;
  private final JdbcTemplate jdbcTemplate;
  private final Clock clock;
  private GetAdminOverviewUseCase getAdminOverviewUseCase;
  private volatile Boolean postgresDatabase;

  @Autowired(required = false)
  public void setGetAdminOverviewUseCase(@Nullable GetAdminOverviewUseCase getAdminOverviewUseCase) {
    this.getAdminOverviewUseCase = getAdminOverviewUseCase;
  }

  public UpdateUserRoleUseCase(UserRepository userPort) {
    this(userPort, null, null, null, null, Clock.systemUTC());
  }

  public UpdateUserRoleUseCase(
      UserRepository userPort,
      @Nullable RefreshTokenRepository refreshTokenRepository) {
    this(userPort, refreshTokenRepository, null, null, null, Clock.systemUTC());
  }

  @Autowired
  public UpdateUserRoleUseCase(
      UserRepository userPort,
      @Nullable RefreshTokenRepository refreshTokenRepository,
      @Nullable AdminAuditLogRepository adminAuditLogRepository,
      @Nullable UserAuthStatePort userAuthStatePort,
      @Nullable JdbcTemplate jdbcTemplate,
      @Nullable Clock clock) {
    this.userPort = userPort;
    this.refreshTokenRepository = refreshTokenRepository;
    this.adminAuditLogRepository = adminAuditLogRepository;
    this.userAuthStatePort = userAuthStatePort;
    this.jdbcTemplate = jdbcTemplate;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public User execute(UUID targetUserId, UUID currentAdminId, UserRole newRole) {
    if (targetUserId == null) {
      throw new DomainValidationException("O usuário alvo deve ser informado.");
    }
    if (newRole == null) {
      throw new DomainValidationException("A role deve ser informada.");
    }

    if (targetUserId.equals(currentAdminId) && newRole != UserRole.ADMIN) {
      throw new DomainValidationException("Você não pode remover o seu próprio privilégio de Administrador.");
    }

    // Advisory lock antes dos row locks para manter ordem global consistente e impedir race condition de 0 admins.
    acquireAdminAdvisoryLockIfPostgres();

    User targetUser = null;
    // Lock ordenado por UUID para evitar deadlock entre dois admins alterando um ao outro simultaneamente.
    if (currentAdminId != null && !currentAdminId.equals(targetUserId)) {
      List<UUID> orderedIds = currentAdminId.compareTo(targetUserId) < 0
          ? List.of(currentAdminId, targetUserId)
          : List.of(targetUserId, currentAdminId);
      List<User> lockedUsers = userPort.findAllByIdsForUpdate(orderedIds);
      if (lockedUsers != null && !lockedUsers.isEmpty()) {
        User actor = null;
        for (User locked : lockedUsers) {
          if (currentAdminId.equals(locked.getId())) {
            actor = locked;
          } else if (targetUserId.equals(locked.getId())) {
            targetUser = locked;
          }
        }
        if (actor == null || actor.getRole() != UserRole.ADMIN) {
          throw new UnauthorizedException("Apenas administradores podem alterar permissões de usuários.");
        }
      }
    }

    if (targetUser == null) {
      targetUser = userPort.findByIdForUpdate(targetUserId)
          .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
    }
    if (currentAdminId != null && currentAdminId.equals(targetUserId) && targetUser.getRole() != UserRole.ADMIN) {
      throw new UnauthorizedException("Apenas administradores podem alterar permissões de usuários.");
    }

    UserRole previousRole = targetUser.getRole();
    if (previousRole == UserRole.ADMIN && newRole != UserRole.ADMIN) {
      long adminCount = userPort.countByRole(UserRole.ADMIN);
      if (adminCount <= 1) {
        throw new DomainValidationException("Não é possível remover o privilégio do último Administrador do sistema.");
      }
    }

    targetUser.setRole(newRole);
    if (previousRole != newRole) {
      targetUser.incrementTokenVersion();
    }
    User saved = userPort.save(targetUser);

    if (previousRole != newRole) {
      if (refreshTokenRepository != null) {
        refreshTokenRepository.revokeAllByUserId(targetUserId);
      }
      if (adminAuditLogRepository != null && currentAdminId != null) {
        adminAuditLogRepository.record(
            currentAdminId,
            targetUserId,
            "ROLE_CHANGED",
            previousRole != null ? previousRole.name() : null,
            newRole.name(),
            Instant.now(clock));
      }
      runAfterCommit(() -> {
        if (userAuthStatePort != null) {
          userAuthStatePort.evict(targetUserId);
        }
        if (getAdminOverviewUseCase != null) {
          getAdminOverviewUseCase.invalidateOverviewCache();
        }
      });
    }

    return saved;
  }

  private void runAfterCommit(Runnable action) {
    if (TransactionSynchronizationManager.isActualTransactionActive()
        && TransactionSynchronizationManager.isSynchronizationActive()) {
      TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
        @Override
        public void afterCommit() {
          action.run();
        }
      });
    } else {
      action.run();
    }
  }

  private void acquireAdminAdvisoryLockIfPostgres() {
    if (jdbcTemplate == null) {
      return;
    }
    Boolean cached = postgresDatabase;
    if (cached == null) {
      try {
        cached = Boolean.TRUE.equals(jdbcTemplate.execute((ConnectionCallback<Boolean>) conn -> {
          String productName = conn.getMetaData().getDatabaseProductName();
          return productName != null
              && productName.toLowerCase(java.util.Locale.ROOT).contains("postgresql");
        }));
        postgresDatabase = cached;
      } catch (Exception ignored) {
        // Fallback seguro caso a inspeção de metadata não esteja disponível (ex.: mocks ou H2).
        return;
      }
    }
    if (Boolean.TRUE.equals(cached)) {
      jdbcTemplate.execute("SELECT pg_advisory_xact_lock(" + ADMIN_ROLE_LOCK_KEY + ")");
    }
  }
}
