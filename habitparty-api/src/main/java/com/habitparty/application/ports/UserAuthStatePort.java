package com.habitparty.application.ports;

import java.util.Optional;
import java.util.UUID;

public interface UserAuthStatePort {
  record UserAuthState(String role, int tokenVersion) {}

  Optional<UserAuthState> findAuthState(UUID userId);

  void evict(UUID userId);
}
