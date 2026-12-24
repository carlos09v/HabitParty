package com.habitparty.adapters.out.persistence;

import java.time.Instant;
import java.util.UUID;

import org.springframework.stereotype.Component;

import com.habitparty.adapters.out.persistence.entities.AdminAuditLogJpaEntity;
import com.habitparty.adapters.out.persistence.repository.AdminAuditLogJpaRepository;
import com.habitparty.application.ports.AdminAuditLogRepository;

@Component
public class AdminAuditLogAdapter implements AdminAuditLogRepository {
  private final AdminAuditLogJpaRepository repository;

  public AdminAuditLogAdapter(AdminAuditLogJpaRepository repository) {
    this.repository = repository;
  }

  @Override
  public void record(
      UUID actorUserId,
      UUID targetUserId,
      String action,
      String previousValue,
      String newValue,
      Instant createdAt) {
    repository.save(AdminAuditLogJpaEntity.builder()
        .id(UUID.randomUUID())
        .actorUserId(actorUserId)
        .targetUserId(targetUserId)
        .action(action)
        .previousValue(previousValue)
        .newValue(newValue)
        .createdAt(createdAt != null ? createdAt : Instant.now())
        .build());
  }
}
