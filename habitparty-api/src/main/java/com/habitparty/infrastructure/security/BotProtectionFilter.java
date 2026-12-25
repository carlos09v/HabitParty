package com.habitparty.infrastructure.security;

import java.io.IOException;
import java.net.InetAddress;
import java.time.Clock;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.TimeUnit;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.habitparty.adapters.in.web.dtos.response.ErrorResponseDTO;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

/**
 * Filtro de proteção contra Bots, Força Bruta e abuso de disparo de e-mails (Rate Limiting por IP + Turnstile + Honeypot).
 */
@Component
public class BotProtectionFilter extends OncePerRequestFilter {

  private static final int MAX_BUCKETS = 10_000;

  // Limites por janela de tempo
  private static final int SIGNUP_MAX_REQUESTS = 5;
  private static final long SIGNUP_WINDOW_SECONDS = 15 * 60; // 15 min

  private static final int LOGIN_MAX_REQUESTS = 10;
  private static final long LOGIN_WINDOW_SECONDS = 5 * 60; // 5 min

  private static final int EMAIL_ACTION_MAX_REQUESTS = 3;
  private static final long EMAIL_ACTION_WINDOW_SECONDS = 15 * 60; // 15 min

  private static final int PASSWORD_RESET_MAX_REQUESTS = 5;
  private static final long PASSWORD_RESET_WINDOW_SECONDS = 15 * 60; // 15 min

  private static final int VERIFY_EMAIL_MAX_REQUESTS = 10;
  private static final long VERIFY_EMAIL_WINDOW_SECONDS = 15 * 60; // 15 min

  private static final int REFRESH_MAX_REQUESTS = 30;
  private static final long REFRESH_WINDOW_SECONDS = 5 * 60; // 5 min

  // Cache W-TinyLFU limitado no Caffeine com expiração automática e lock granular por bucket:
  // evita gargalo global em Virtual Threads, resiste a flood de IPs frios e elimina burst 2x via janela deslizante.
  private final Cache<String, RateBucket> buckets = Caffeine.newBuilder()
      .maximumSize(MAX_BUCKETS)
      .expireAfterAccess(15, TimeUnit.MINUTES)
      .build();
  private final TurnstileVerifier turnstileVerifier;
  private final boolean enforceTurnstile;
  private final boolean trustProxyHeaders;
  private final boolean trustCloudflareHeader;
  private final Clock clock;
  private final JsonMapper jsonMapper = JsonMapper.builder().build();

  public BotProtectionFilter(TurnstileVerifier turnstileVerifier) {
    this(turnstileVerifier, true, false, false, Clock.systemUTC());
  }

  public BotProtectionFilter(TurnstileVerifier turnstileVerifier, Clock clock) {
    this(turnstileVerifier, true, false, false, clock);
  }

  public BotProtectionFilter(
      TurnstileVerifier turnstileVerifier,
      boolean enforceTurnstile,
      boolean trustProxyHeaders) {
    this(turnstileVerifier, enforceTurnstile, trustProxyHeaders, false, Clock.systemUTC());
  }

  @Autowired
  public BotProtectionFilter(
      TurnstileVerifier turnstileVerifier,
      @Value("${turnstile.enforce-required:${TURNSTILE_ENFORCE_REQUIRED:true}}") boolean enforceTurnstile,
      @Value("${app.security.trust-proxy-headers:${TRUST_PROXY_HEADERS:false}}") boolean trustProxyHeaders,
      @Value("${app.security.trust-cloudflare-header:${TRUST_CLOUDFLARE_HEADER:false}}") boolean trustCloudflareHeader) {
    this(turnstileVerifier, enforceTurnstile, trustProxyHeaders, trustCloudflareHeader, Clock.systemUTC());
  }

  public BotProtectionFilter(
      TurnstileVerifier turnstileVerifier,
      boolean enforceTurnstile,
      boolean trustProxyHeaders,
      Clock clock) {
    this(turnstileVerifier, enforceTurnstile, trustProxyHeaders, false, clock);
  }

  public BotProtectionFilter(
      TurnstileVerifier turnstileVerifier,
      boolean enforceTurnstile,
      boolean trustProxyHeaders,
      boolean trustCloudflareHeader,
      Clock clock) {
    this.turnstileVerifier = turnstileVerifier;
    this.enforceTurnstile = enforceTurnstile;
    this.trustProxyHeaders = trustProxyHeaders;
    this.trustCloudflareHeader = trustCloudflareHeader;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request,
      HttpServletResponse response,
      FilterChain filterChain) throws ServletException, IOException {

    if (!"POST".equalsIgnoreCase(request.getMethod())) {
      filterChain.doFilter(request, response);
      return;
    }

    String path = request.getRequestURI();
    RatePolicy policy = resolvePolicy(path);
    if (policy == null) {
      filterChain.doFilter(request, response);
      return;
    }

    String clientIp = extractClientIp(request);

    // 1. Verifica cabeçalho Honeypot (se preenchido por um bot automatizado, bloqueia imediatamente)
    String honeypot = request.getHeader("X-HP-Trap");
    if (honeypot != null && !honeypot.isBlank()) {
      writeErrorResponse(response, 403, "Acesso Bloqueado", "Atividade automatizada suspeita detectada.");
      return;
    }

    // 2. Verifica Rate Limiting na janela deslizante da rota
    String bucketKey = policy.keyPrefix() + ":" + clientIp;
    long retryAfterSeconds = tryConsume(bucketKey, policy.maxRequests(), policy.windowSeconds());
    if (retryAfterSeconds > 0L) {
      response.setHeader("Retry-After", String.valueOf(retryAfterSeconds));
      writeErrorResponse(
          response,
          429,
          "Muitas Tentativas",
          "Muitas requisições em sequência. Aguarde alguns minutos antes de tentar novamente."
      );
      return;
    }

    // 3. Verifica token do Cloudflare Turnstile quando habilitado em produção ou enviado pelo cliente
    String turnstileToken = request.getHeader("X-Turnstile-Token");
    boolean shouldVerifyTurnstile = turnstileVerifier != null
        && turnstileVerifier.isEnabled()
        && (policy.requiresTurnstile() || (turnstileToken != null && !turnstileToken.isBlank()));
    if (shouldVerifyTurnstile) {
      if (!turnstileVerifier.verify(turnstileToken, clientIp)) {
        writeErrorResponse(
            response,
            403,
            "Verificação Anti-Bot Falhou",
            "Não foi possível validar a verificação de segurança contra bots. Atualize a página e tente novamente."
        );
        return;
      }
    }

    filterChain.doFilter(request, response);
  }

  private RatePolicy resolvePolicy(String path) {
    if (path == null) {
      return null;
    }
    return switch (path) {
      case "/users" -> new RatePolicy("signup", SIGNUP_MAX_REQUESTS, SIGNUP_WINDOW_SECONDS, enforceTurnstile);
      case "/auth/login" -> new RatePolicy("login", LOGIN_MAX_REQUESTS, LOGIN_WINDOW_SECONDS, enforceTurnstile);
      case "/auth/google" -> new RatePolicy("google-login", LOGIN_MAX_REQUESTS, LOGIN_WINDOW_SECONDS, false);
      case "/auth/forgot-password" -> new RatePolicy("forgot-pwd", EMAIL_ACTION_MAX_REQUESTS, EMAIL_ACTION_WINDOW_SECONDS, enforceTurnstile);
      case "/auth/resend-verification" -> new RatePolicy("resend-verif", EMAIL_ACTION_MAX_REQUESTS, EMAIL_ACTION_WINDOW_SECONDS, false);
      case "/auth/reset-password" -> new RatePolicy("reset-pwd", PASSWORD_RESET_MAX_REQUESTS, PASSWORD_RESET_WINDOW_SECONDS, false);
      case "/auth/verify-email" -> new RatePolicy("verify-email", VERIFY_EMAIL_MAX_REQUESTS, VERIFY_EMAIL_WINDOW_SECONDS, false);
      case "/auth/refresh" -> new RatePolicy("refresh", REFRESH_MAX_REQUESTS, REFRESH_WINDOW_SECONDS, false);
      case "/auth/logout" -> new RatePolicy("logout", REFRESH_MAX_REQUESTS, REFRESH_WINDOW_SECONDS, false);
      default -> null;
    };
  }

  private long tryConsume(String key, int maxRequests, long windowSeconds) {
    long nowEpochSec = clock.instant().getEpochSecond();
    long cutoffEpochSec = nowEpochSec - windowSeconds;
    RateBucket bucket = buckets.get(key, ignored -> new RateBucket());

    synchronized (bucket) {
      while (!bucket.timestamps.isEmpty() && bucket.timestamps.peekFirst() <= cutoffEpochSec) {
        bucket.timestamps.pollFirst();
      }
      if (bucket.timestamps.size() >= maxRequests) {
        long oldestEpochSec = bucket.timestamps.peekFirst();
        return Math.max(1L, (oldestEpochSec + windowSeconds) - nowEpochSec);
      }
      bucket.timestamps.addLast(nowEpochSec);
      return 0L;
    }
  }

  private String extractClientIp(HttpServletRequest request) {
    String remoteAddr = request.getRemoteAddr() != null ? request.getRemoteAddr().trim() : "unknown";
    if (!trustProxyHeaders || !isTrustedProxyAddress(remoteAddr)) {
      return remoteAddr;
    }
    if (trustCloudflareHeader) {
      String cfIp = request.getHeader("CF-Connecting-IP");
      if (cfIp != null) {
        String candidate = cfIp.trim();
        if (isValidIpLiteral(candidate)) {
          return candidate;
        }
      }
    }
    // Lê da direita para a esquerda o primeiro IP literal público fora da cadeia de proxies confiáveis
    // (evita spoofing via X-Forwarded-For[0] ou CF-Connecting-IP forjado pelo cliente).
    String xForwardedFor = request.getHeader("X-Forwarded-For");
    if (xForwardedFor != null && !xForwardedFor.isBlank()) {
      String[] hops = xForwardedFor.split(",");
      for (int i = hops.length - 1; i >= 0; i--) {
        String candidate = hops[i].trim();
        if (isValidIpLiteral(candidate) && !isTrustedProxyAddress(candidate)) {
          return candidate;
        }
      }
      String lastHop = hops[hops.length - 1].trim();
      if (isValidIpLiteral(lastHop)) {
        return lastHop;
      }
    }
    return remoteAddr;
  }

  private static boolean isValidIpLiteral(String ip) {
    if (ip == null || ip.isBlank()) {
      return false;
    }
    try {
      InetAddress.ofLiteral(ip);
      return true;
    } catch (IllegalArgumentException ignored) {
      return false;
    }
  }

  private static boolean isTrustedProxyAddress(String ip) {
    if (ip == null || ip.isBlank()) {
      return false;
    }
    try {
      InetAddress addr = InetAddress.ofLiteral(ip);
      return addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress();
    } catch (IllegalArgumentException ignored) {
      return false;
    }
  }

  private void writeErrorResponse(HttpServletResponse response, int status, String error, String message)
      throws IOException {
    response.setContentType("application/json;charset=UTF-8");
    response.setStatus(status);
    response.getWriter().write(jsonMapper.writeValueAsString(new ErrorResponseDTO(error, message)));
  }

  public void clearBuckets() {
    buckets.invalidateAll();
  }

  private record RatePolicy(String keyPrefix, int maxRequests, long windowSeconds, boolean requiresTurnstile) {
  }

  private static final class RateBucket {
    final Deque<Long> timestamps = new ArrayDeque<>();
  }
}
