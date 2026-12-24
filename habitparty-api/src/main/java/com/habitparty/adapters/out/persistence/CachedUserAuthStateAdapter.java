package com.habitparty.adapters.out.persistence;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.springframework.stereotype.Component;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.habitparty.adapters.out.persistence.repository.UserJpaRepository;
import com.habitparty.application.ports.UserAuthStatePort;

/**
 * Cache local curto (single-replica) de {@code role} e {@code tokenVersion} para revogação
 * imediata de JWT em rebaixamento de admin ou invalidação de sessão sem query em cada request.
 */
@Component
public class CachedUserAuthStateAdapter implements UserAuthStatePort {
  private final UserJpaRepository userJpaRepository;
  private final Cache<UUID, UserAuthState> cache = Caffeine.newBuilder()
      .expireAfterWrite(30, TimeUnit.SECONDS)
      .maximumSize(10_000)
      .build();

  public CachedUserAuthStateAdapter(UserJpaRepository userJpaRepository) {
    this.userJpaRepository = userJpaRepository;
  }

  @Override
  public Optional<UserAuthState> findAuthState(UUID userId) {
    if (userId == null) {
      return Optional.empty();
    }
    UserAuthState cached = cache.getIfPresent(userId);
    if (cached != null) {
      return Optional.of(cached);
    }
    Optional<UserAuthState> loaded = userJpaRepository.findAuthStateById(userId)
        .map(p -> new UserAuthState(p.getRole() != null ? p.getRole().name() : "USER", p.getTokenVersion()));
    loaded.ifPresent(state -> cache.put(userId, state));
    return loaded;
  }

  @Override
  public void evict(UUID userId) {
    if (userId != null) {
      cache.invalidate(userId);
    }
  }
}
