package com.habitparty.adapters.out.persistence.entities;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

@Entity
@Table(name = "admin_audit_logs")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class AdminAuditLogJpaEntity extends BaseUuidJpaEntity {

  @Id
  @Column(name = "audit_log_id", nullable = false)
  private UUID id;

  @Column(name = "actor_user_id", nullable = false)
  private UUID actorUserId;

  @Column(name = "target_user_id")
  private UUID targetUserId;

  @Column(name = "action", nullable = false, length = 80)
  private String action;

  @Column(name = "previous_value", length = 255)
  private String previousValue;

  @Column(name = "new_value", length = 255)
  private String newValue;

  @Column(name = "created_at", nullable = false)
  private Instant createdAt;
}
