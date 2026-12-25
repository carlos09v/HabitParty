package com.habitparty.infrastructure;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.time.Instant;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import com.habitparty.infrastructure.security.BotProtectionFilter;
import com.habitparty.infrastructure.security.TurnstileVerifier;
import com.habitparty.support.TestClock;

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
      verify(filterChain).doFilter(req, res);
    }

    // 4ª tentativa do mesmo IP dentro da janela de 15 minutos deve ser bloqueada com 429
    MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/auth/forgot-password");
    blockedReq.setRemoteAddr("10.0.0.99");
    MockHttpServletResponse blockedRes = new MockHttpServletResponse();

    filter.doFilter(blockedReq, blockedRes, filterChain);

    assertEquals(429, blockedRes.getStatus());
    assertNotNull(blockedRes.getHeader("Retry-After"));
    verify(filterChain, never()).doFilter(blockedReq, blockedRes);
  }

  @Test
  @DisplayName("Deve calcular Retry-After restante exato em janela deslizante e liberar após expiração da tentativa mais antiga")
  void shouldComputeAccurateRemainingRetryAfterInSlidingWindow() throws Exception {
    Instant baseInstant = Instant.parse("2026-11-29T12:00:00Z");
    TestClock.MutableClock mutableClock = TestClock.mutableUtc(baseInstant);

    BotProtectionFilter timedFilter = new BotProtectionFilter(new TurnstileVerifier(""), mutableClock);

    // 3 requisições válidas em t=0, t=30s e t=60s (limite de /auth/forgot-password = 3 em 900s)
    for (int step = 0; step < 3; step++) {
      mutableClock.set(baseInstant.plusSeconds(step * 30L));
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/forgot-password");
      req.setRemoteAddr("10.0.1.42");
      MockHttpServletResponse res = new MockHttpServletResponse();
      timedFilter.doFilter(req, res, filterChain);
      assertEquals(200, res.getStatus());
      verify(filterChain).doFilter(req, res);
    }

    // Em t=120s, faltam 780s (900 - 120) para a tentativa mais antiga (t=0) sair da janela deslizante
    mutableClock.set(baseInstant.plusSeconds(120));
    MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/auth/forgot-password");
    blockedReq.setRemoteAddr("10.0.1.42");
    MockHttpServletResponse blockedRes = new MockHttpServletResponse();
    timedFilter.doFilter(blockedReq, blockedRes, filterChain);

    assertEquals(429, blockedRes.getStatus());
    assertEquals("780", blockedRes.getHeader("Retry-After"));
    verify(filterChain, never()).doFilter(blockedReq, blockedRes);

    // Em t=900s, a tentativa de t=0 expira e 1 nova requisição é liberada (sem permitir burst de 3 novas)
    mutableClock.set(baseInstant.plusSeconds(900));
    MockHttpServletRequest allowedAfterWindow = new MockHttpServletRequest("POST", "/auth/forgot-password");
    allowedAfterWindow.setRemoteAddr("10.0.1.42");
    MockHttpServletResponse allowedRes = new MockHttpServletResponse();
    timedFilter.doFilter(allowedAfterWindow, allowedRes, filterChain);
    assertEquals(200, allowedRes.getStatus());
    verify(filterChain).doFilter(allowedAfterWindow, allowedRes);

    // Uma 2ª tentativa imediata em t=900s continua bloqueada (tentativas de t=30s e t=60s ainda estão ativas)
    MockHttpServletRequest secondAtBoundary = new MockHttpServletRequest("POST", "/auth/forgot-password");
    secondAtBoundary.setRemoteAddr("10.0.1.42");
    MockHttpServletResponse secondBlockedRes = new MockHttpServletResponse();
    timedFilter.doFilter(secondAtBoundary, secondBlockedRes, filterChain);
    assertEquals(429, secondBlockedRes.getStatus());
    assertEquals("30", secondBlockedRes.getHeader("Retry-After"));
    verify(filterChain, never()).doFilter(secondAtBoundary, secondBlockedRes);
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
    verify(filterChain, never()).doFilter(signupReq, signupRes);

    MockHttpServletRequest resendReq = new MockHttpServletRequest("POST", "/auth/resend-verification");
    resendReq.setRemoteAddr("10.0.2.10");
    MockHttpServletResponse resendRes = new MockHttpServletResponse();
    strictFilter.doFilter(resendReq, resendRes, filterChain);
    assertEquals(200, resendRes.getStatus());
    verify(filterChain, times(1)).doFilter(resendReq, resendRes);
  }

  @Test
  @DisplayName("Deve ignorar hostnames em X-Forwarded-For sem resolver DNS e respeitar trustCloudflareHeader quando habilitado")
  void shouldIgnoreHostnamesAndSupportOptionalCloudflareHeader() throws Exception {
    BotProtectionFilter proxyFilter = new BotProtectionFilter(
        new TurnstileVerifier(""), true, true, false, TestClock.fixedUtc());

    for (int i = 1; i <= 3; i++) {
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/forgot-password");
      req.setRemoteAddr("0:0:0:0:0:0:0:1");
      req.addHeader("X-Forwarded-For", "invalid-host-" + i + ".invalid");
      req.addHeader("CF-Connecting-IP", "198.51.100." + i);
      MockHttpServletResponse res = new MockHttpServletResponse();
      proxyFilter.doFilter(req, res, filterChain);
      assertEquals(200, res.getStatus());
    }

    MockHttpServletRequest fourth = new MockHttpServletRequest("POST", "/auth/forgot-password");
    fourth.setRemoteAddr("0:0:0:0:0:0:0:1");
    fourth.addHeader("X-Forwarded-For", "other-host.invalid");
    fourth.addHeader("CF-Connecting-IP", "198.51.100.99");
    MockHttpServletResponse fourthRes = new MockHttpServletResponse();
    proxyFilter.doFilter(fourth, fourthRes, filterChain);
    assertEquals(429, fourthRes.getStatus());

    BotProtectionFilter cfFilter = new BotProtectionFilter(
        new TurnstileVerifier(""), true, true, true, TestClock.fixedUtc());
    for (int i = 1; i <= 3; i++) {
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/forgot-password");
      req.setRemoteAddr("10.0.0.2");
      req.addHeader("CF-Connecting-IP", "203.0.113.55");
      req.addHeader("X-Forwarded-For", "198.51.100." + i);
      MockHttpServletResponse res = new MockHttpServletResponse();
      cfFilter.doFilter(req, res, filterChain);
      assertEquals(200, res.getStatus());
    }
    MockHttpServletRequest blockedCf = new MockHttpServletRequest("POST", "/auth/forgot-password");
    blockedCf.setRemoteAddr("10.0.0.2");
    blockedCf.addHeader("CF-Connecting-IP", "203.0.113.55");
    blockedCf.addHeader("X-Forwarded-For", "198.51.100.99");
    MockHttpServletResponse blockedCfRes = new MockHttpServletResponse();
    cfFilter.doFilter(blockedCf, blockedCfRes, filterChain);
    assertEquals(429, blockedCfRes.getStatus());
  }

  @Test
  @DisplayName("Deve aplicar Rate Limiting em /auth/logout (30 req / 5 min) sem exigir Turnstile")
  void shouldRateLimitLogoutWithoutTurnstile() throws Exception {
    TurnstileVerifier verifier = mock(TurnstileVerifier.class);
    when(verifier.isEnabled()).thenReturn(true);
    when(verifier.verify(isNull(), anyString())).thenReturn(false);

    BotProtectionFilter strictFilter = new BotProtectionFilter(verifier, true, false);
    for (int i = 1; i <= 30; i++) {
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/logout");
      req.setRemoteAddr("10.0.3.77");
      MockHttpServletResponse res = new MockHttpServletResponse();
      strictFilter.doFilter(req, res, filterChain);
      assertEquals(200, res.getStatus());
    }

    MockHttpServletRequest blockedReq = new MockHttpServletRequest("POST", "/auth/logout");
    blockedReq.setRemoteAddr("10.0.3.77");
    MockHttpServletResponse blockedRes = new MockHttpServletResponse();
    strictFilter.doFilter(blockedReq, blockedRes, filterChain);
    assertEquals(429, blockedRes.getStatus());
    assertNotNull(blockedRes.getHeader("Retry-After"));
  }
}
