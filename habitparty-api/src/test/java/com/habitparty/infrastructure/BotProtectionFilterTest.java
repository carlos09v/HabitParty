package com.habitparty.infrastructure;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import com.habitparty.infrastructure.security.BotProtectionFilter;
import com.habitparty.infrastructure.security.TurnstileVerifier;

import jakarta.servlet.FilterChain;

class BotProtectionFilterTest {

  private BotProtectionFilter filter;
  private FilterChain filterChain;

  @BeforeEach
  void setUp() {
    filter = new BotProtectionFilter(new TurnstileVerifier(""));
    filterChain = mock(FilterChain.class);
  }

  @Test
  @DisplayName("Deve bloquear requisição com cabeçalho Honeypot preenchido (403 Forbidden)")
  void shouldBlockHoneypotRequests() throws Exception {
    MockHttpServletRequest request = new MockHttpServletRequest("POST", "/users");
    request.setRemoteAddr("192.168.1.50");
    request.addHeader("X-HP-Trap", "bot-filled-value");
    MockHttpServletResponse response = new MockHttpServletResponse();

    filter.doFilter(request, response, filterChain);

    assertEquals(403, response.getStatus());
    verify(filterChain, never()).doFilter(any(), any());
  }

  @Test
  @DisplayName("Deve aplicar Rate Limiting (429 Too Many Requests) após exceder tentativas em /auth/forgot-password")
  void shouldRateLimitExcessiveForgotPasswordRequests() throws Exception {
    for (int i = 1; i <= 3; i++) {
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/forgot-password");
      req.setRemoteAddr("10.0.0.99");
      MockHttpServletResponse res = new MockHttpServletResponse();
      filter.doFilter(req, res, filterChain);
      assertEquals(200, res.getStatus());
    }

    // 4ª tentativa do mesmo IP dentro da janela de 15 minutos deve ser bloqueada com 429
    MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/auth/forgot-password");
    blockedReq.setRemoteAddr("10.0.0.99");
    MockHttpServletResponse blockedRes = new MockHttpServletResponse();

    filter.doFilter(blockedReq, blockedRes, filterChain);

    assertEquals(429, blockedRes.getStatus());
    assertNotNull(blockedRes.getHeader("Retry-After"));
  }

  @Test
  @DisplayName("Deve calcular Retry-After restante exato em janela deslizante e liberar após expiração da tentativa mais antiga")
  void shouldComputeAccurateRemainingRetryAfterInSlidingWindow() throws Exception {
    AtomicReference<Instant> currentInstant = new AtomicReference<>(Instant.parse("2026-11-29T12:00:00Z"));
    Clock mutableClock = new Clock() {
      @Override
      public ZoneId getZone() {
        return ZoneOffset.UTC;
      }

      @Override
      public Clock withZone(ZoneId zone) {
        return this;
      }

      @Override
      public Instant instant() {
        return currentInstant.get();
      }
    };

    BotProtectionFilter timedFilter = new BotProtectionFilter(new TurnstileVerifier(""), mutableClock);

    // 3 requisições válidas em t=0, t=30s e t=60s (limite de /auth/forgot-password = 3 em 900s)
    for (int step = 0; step < 3; step++) {
      currentInstant.set(Instant.parse("2026-11-29T12:00:00Z").plusSeconds(step * 30L));
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/forgot-password");
      req.setRemoteAddr("10.0.1.42");
      MockHttpServletResponse res = new MockHttpServletResponse();
      timedFilter.doFilter(req, res, filterChain);
      assertEquals(200, res.getStatus());
    }

    // Em t=120s, faltam 780s (900 - 120) para a tentativa mais antiga (t=0) sair da janela deslizante
    currentInstant.set(Instant.parse("2026-11-29T12:00:00Z").plusSeconds(120));
    MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/auth/forgot-password");
    blockedReq.setRemoteAddr("10.0.1.42");
    MockHttpServletResponse blockedRes = new MockHttpServletResponse();
    timedFilter.doFilter(blockedReq, blockedRes, filterChain);

    assertEquals(429, blockedRes.getStatus());
    assertEquals("780", blockedRes.getHeader("Retry-After"));

    // Em t=900s, a tentativa de t=0 expira e 1 nova requisição é liberada (sem permitir burst de 3 novas)
    currentInstant.set(Instant.parse("2026-11-29T12:00:00Z").plusSeconds(900));
    MockHttpServletRequest allowedAfterWindow = new MockHttpServletRequest("POST", "/auth/forgot-password");
    allowedAfterWindow.setRemoteAddr("10.0.1.42");
    MockHttpServletResponse allowedRes = new MockHttpServletResponse();
    timedFilter.doFilter(allowedAfterWindow, allowedRes, filterChain);
    assertEquals(200, allowedRes.getStatus());

    // Uma 2ª tentativa imediata em t=900s continua bloqueada (tentativas de t=30s e t=60s ainda estão ativas)
    MockHttpServletRequest secondAtBoundary = new MockHttpServletRequest("POST", "/auth/forgot-password");
    secondAtBoundary.setRemoteAddr("10.0.1.42");
    MockHttpServletResponse secondBlockedRes = new MockHttpServletResponse();
    timedFilter.doFilter(secondAtBoundary, secondBlockedRes, filterChain);
    assertEquals(429, secondBlockedRes.getStatus());
    assertEquals("30", secondBlockedRes.getHeader("Retry-After"));
  }

  @Test
  @DisplayName("Deve permitir /auth/resend-verification autenticado sem Turnstile mantendo rate limit, enquanto exige Turnstile em /users")
  void shouldAllowAuthenticatedResendWithoutTurnstileWhileEnforcingOnSignup() throws Exception {
    TurnstileVerifier verifier = mock(TurnstileVerifier.class);
    when(verifier.isEnabled()).thenReturn(true);
    when(verifier.verify(isNull(), anyString())).thenReturn(false);

    BotProtectionFilter strictFilter = new BotProtectionFilter(verifier, true, false);

    MockHttpServletRequest signupReq = new MockHttpServletRequest("POST", "/users");
    signupReq.setRemoteAddr("10.0.2.10");
    MockHttpServletResponse signupRes = new MockHttpServletResponse();
    strictFilter.doFilter(signupReq, signupRes, filterChain);
    assertEquals(403, signupRes.getStatus());

    MockHttpServletRequest resendReq = new MockHttpServletRequest("POST", "/auth/resend-verification");
    resendReq.setRemoteAddr("10.0.2.10");
    MockHttpServletResponse resendRes = new MockHttpServletResponse();
    strictFilter.doFilter(resendReq, resendRes, filterChain);
    assertEquals(200, resendRes.getStatus());
    verify(filterChain, times(1)).doFilter(resendReq, resendRes);
  }
}
