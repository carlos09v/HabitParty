package com.habitparty.application.ports;

import java.time.Instant;
import java.util.UUID;

public interface AdminAuditLogRepository {
  void record(
      UUID actorUserId,
      UUID targetUserId,
      String action,
      String previousValue,
      String newValue,
      Instant createdAt);
}
