package com.habitparty.infrastructure;

import java.util.List;
import java.util.concurrent.TimeUnit;

import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.cache.support.SimpleCacheManager;
import org.springframework.cache.transaction.TransactionAwareCacheManagerProxy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.github.benmanes.caffeine.cache.Caffeine;

/**
 * Configuração de cache em memória local (Caffeine) para catálogos estáticos (conquistas e artefatos)
 * e resolução de fuso horário de usuários.
 *
 * <p>Envolvido em {@link TransactionAwareCacheManagerProxy} para que operações de escrita/invalidação
 * executadas dentro de transações {@code @Transactional} só efetivem após o commit (evitando race
 * conditions de stale data e evictions em rollbacks).
 */
@Configuration
@EnableCaching
public class CacheConfig {

  public static final String ACHIEVEMENTS_CATALOG_CACHE = "achievementsCatalog";
  public static final String ARTIFACTS_CATALOG_CACHE = "artifactsCatalog";
  public static final String USER_TIMEZONES_CACHE = "userTimezones";

  @Bean
  public CacheManager cacheManager() {
    SimpleCacheManager delegate = new SimpleCacheManager();
    delegate.setCaches(List.of(
        new CaffeineCache(
            ACHIEVEMENTS_CATALOG_CACHE,
            Caffeine.newBuilder()
                .expireAfterWrite(6, TimeUnit.HOURS)
                .maximumSize(128)
                .build()),
        new CaffeineCache(
            ARTIFACTS_CATALOG_CACHE,
            Caffeine.newBuilder()
                .expireAfterWrite(6, TimeUnit.HOURS)
                .maximumSize(64)
                .build()),
        new CaffeineCache(
            USER_TIMEZONES_CACHE,
            Caffeine.newBuilder()
                .expireAfterWrite(10, TimeUnit.MINUTES)
                .maximumSize(50_000)
                .build())
    ));
    delegate.initializeCaches();
    return new TransactionAwareCacheManagerProxy(delegate);
  }
}
