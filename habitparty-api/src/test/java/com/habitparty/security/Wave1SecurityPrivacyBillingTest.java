package com.habitparty.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import com.habitparty.adapters.in.web.WebhookController;
import com.habitparty.adapters.in.web.dtos.request.CreateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.MysteryBoxLootItemRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardGroupDTO;
import com.habitparty.adapters.out.persistence.RefreshTokenAdapter;
import com.habitparty.adapters.out.persistence.UserTokenAdapter;
import com.habitparty.adapters.out.persistence.mappers.RefreshTokenMapper;
import com.habitparty.adapters.out.persistence.mappers.UserTokenMapper;
import com.habitparty.adapters.out.persistence.repository.RefreshTokenJpaRepository;
import com.habitparty.adapters.out.persistence.repository.UserTokenJpaRepository;
import com.habitparty.application.ports.AdminAuditLogRepository;
import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.FriendshipRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.OAuthIdentityProviderPort;
import com.habitparty.application.ports.PasswordHasherPort;
import com.habitparty.application.ports.PaymentEventRepository;
import com.habitparty.application.ports.PaymentGatewayPort;
import com.habitparty.application.ports.PaymentWebhookEvent;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.StoragePort;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserAuthStatePort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.UserTokenRepository;
import com.habitparty.application.ports.WorkspaceRepository;
import com.habitparty.application.usecases.achievement.GetPublicUserShowcaseUseCase;
import com.habitparty.application.usecases.achievement.GetUserShowcaseUseCase;
import com.habitparty.application.usecases.admin.GetAdminOverviewUseCase;
import com.habitparty.application.usecases.admin.UpdateUserRoleUseCase;
import com.habitparty.application.usecases.auth.GoogleSignInUseCase;
import com.habitparty.application.usecases.auth.RefreshTokenUseCase;
import com.habitparty.application.usecases.auth.ResetPasswordUseCase;
import com.habitparty.application.usecases.auth.VerifyEmailUseCase;
import com.habitparty.application.usecases.payment.ProcessStripeWebhookUseCase;
import com.habitparty.application.usecases.social.SocialRelationshipStatus;
import com.habitparty.application.usecases.social.SocialUserSummary;
import com.habitparty.application.usecases.user.DeleteUserUseCase;
import com.habitparty.application.usecases.user.EffectiveStreakResolver;
import com.habitparty.application.usecases.user.UpdateUserPasswordUseCase;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserSubscription;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.domain.entities.achievement.Achievement;
import com.habitparty.core.domain.entities.auth.OAuthUserProfile;
import com.habitparty.core.domain.entities.reward.MysteryBoxArtifactDropTable;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.AchievementCategory;
import com.habitparty.core.domain.enums.AchievementRarity;
import com.habitparty.core.domain.enums.PrivacyLevel;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.UserTokenType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.InvalidWebhookSignatureException;
import com.habitparty.core.exceptions.PaymentProcessingException;
import com.habitparty.core.exceptions.UnauthenticatedException;
import com.habitparty.core.exceptions.UnauthorizedException;
import com.habitparty.infrastructure.AsyncConfig;
import com.habitparty.infrastructure.SecurityFilter;
import com.habitparty.infrastructure.security.BotProtectionFilter;
import com.habitparty.infrastructure.security.TurnstileVerifier;
import com.habitparty.support.TestClock;
import com.habitparty.support.UserTestBuilder;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

class Wave1SecurityPrivacyBillingTest {

  private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

  @AfterEach
  void clearSecurity() {
    SecurityContextHolder.clearContext();
  }

  @Test
  @DisplayName("Onda 1: RefreshTokenAdapter e UserTokenAdapter não fazem fallback plaintext para hash SHA-256")
  void tokenAdaptersShouldNeverFallbackToPlaintextHash() {
    RefreshTokenJpaRepository refreshJpa = mock(RefreshTokenJpaRepository.class);
    when(refreshJpa.findByToken(anyString())).thenReturn(Optional.empty());
    when(refreshJpa.findByTokenForUpdate(anyString())).thenReturn(Optional.empty());

    RefreshTokenAdapter refreshAdapter = new RefreshTokenAdapter(refreshJpa, mock(RefreshTokenMapper.class));
    String leakedHash = UserToken.hashToken("raw-refresh-token");
    assertTrue(refreshAdapter.findByToken(leakedHash).isEmpty());
    assertTrue(refreshAdapter.findByTokenForUpdate(leakedHash).isEmpty());
    verify(refreshJpa, never()).findByToken(leakedHash);
    verify(refreshJpa, never()).findByTokenForUpdate(leakedHash);

    UserTokenJpaRepository userTokenJpa = mock(UserTokenJpaRepository.class);
    when(userTokenJpa.findByTokenAndTokenType(anyString(), any())).thenReturn(Optional.empty());
    UserTokenAdapter userTokenAdapter = new UserTokenAdapter(userTokenJpa, mock(UserTokenMapper.class));
    assertTrue(userTokenAdapter.findByTokenAndType(leakedHash, UserTokenType.EMAIL_VERIFICATION).isEmpty());
    verify(userTokenJpa, never()).findByTokenAndTokenType(leakedHash, UserTokenType.EMAIL_VERIFICATION);
  }

  @Test
  @DisplayName("Onda 1: RefreshTokenUseCase usa grace window curta (10s) e não revoga irmãos em replay")
  void refreshGraceWindowShouldNotRevokeActiveSiblings() {
    Instant base = TestClock.DEFAULT_INSTANT;
    RefreshTokenRepository tokenRepo = mock(RefreshTokenRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    TokenPort tokenPort = mock(TokenPort.class);

    User user = UserTestBuilder.aUser().build();
    UUID familyId = UUID.randomUUID();
    RefreshToken rotated = new RefreshToken(
        UUID.randomUUID(),
        user.getId(),
        familyId,
        UserToken.hashToken("old-raw"),
        base.plusSeconds(3600),
        base.plusSeconds(7200),
        true,
        base.minusSeconds(5));

    when(tokenRepo.findByTokenForUpdate("old-raw")).thenReturn(Optional.of(rotated));
    when(tokenRepo.countActiveByFamilyId(familyId)).thenReturn(1);
    when(userRepo.findById(user.getId())).thenReturn(Optional.of(user));
    when(tokenPort.generateToken(user)).thenReturn("new-jwt");

    RefreshTokenUseCase useCase = new RefreshTokenUseCase(tokenRepo, userRepo, tokenPort, TestClock.fixedUtc(base));
    var tokens = useCase.execute("old-raw");

    assertEquals("new-jwt", tokens.accessToken());
    verify(tokenRepo, never()).revokeStaleActiveSiblingsByFamilyId(any(), any(), any());
    assertEquals(10L, RefreshTokenUseCase.ROTATION_GRACE_WINDOW_SECONDS);
    assertEquals(2, RefreshTokenUseCase.MAX_ACTIVE_TOKENS_PER_FAMILY);
  }

  @Test
  @DisplayName("Onda 1: AsyncConfig não deve vazar parâmetros (tokens/URLs) em logs de erro")
  void asyncExceptionHandlerShouldNotLogParams() throws Exception {
    Logger logger = (Logger) LoggerFactory.getLogger(AsyncConfig.class);
    ListAppender<ILoggingEvent> appender = new ListAppender<>();
    appender.start();
    logger.addAppender(appender);
    try {
      AsyncConfig config = new AsyncConfig(2);
      var method = Wave1SecurityPrivacyBillingTest.class.getDeclaredMethod("dummyAsyncMethod", String.class);
      config.getAsyncUncaughtExceptionHandler()
          .handleUncaughtException(new RuntimeException("boom"), method, "secret-reset-token-12345");

      assertFalse(appender.list.isEmpty());
      String rendered = appender.list.get(0).getFormattedMessage();
      assertFalse(rendered.contains("secret-reset-token-12345"));
    } finally {
      logger.detachAppender(appender);
    }
  }

  @SuppressWarnings("unused")
  private void dummyAsyncMethod(String secret) {}

  @Test
  @DisplayName("Onda 1: VerifyEmailUseCase deve rejeitar token já usado")
  void verifyEmailShouldRejectUsedToken() {
    UserTokenRepository tokenRepo = mock(UserTokenRepository.class);
    UserRepository userRepo = mock(UserRepository.class);
    UserToken usedToken = new UserToken(
        UUID.randomUUID(),
        UUID.randomUUID(),
        UserTokenType.EMAIL_VERIFICATION,
        UserToken.hashToken("used-token"),
        Instant.now().plusSeconds(3600),
        true,
        Instant.now().minusSeconds(60),
        LocalDateTime.now(ZoneOffset.UTC));
    when(tokenRepo.findByTokenAndTypeForUpdate("used-token", UserTokenType.EMAIL_VERIFICATION))
        .thenReturn(Optional.of(usedToken));

    VerifyEmailUseCase useCase = new VerifyEmailUseCase(tokenRepo, userRepo);
    assertThrows(DomainValidationException.class, () -> useCase.execute("used-token"));
    verify(userRepo, never()).save(any());
  }

  @Test
  @DisplayName("Onda 1: Vitrine pública mascara currentValue/progressPercent/seen quando statsVisibility=PRIVATE e omite dados internos em perfil privado")
  void publicShowcaseShouldMaskStatsAndPrivateMetadata() {
    User target = UserTestBuilder.aUser().withUsername("sigiloso").withFullName("Nome Privado").build();
    target.setEmailVerified(true);
    target.setProfileVisibility(PrivacyLevel.PUBLIC);
    target.setStatsVisibility(PrivacyLevel.PRIVATE);
    target.setAchievementsVisibility(PrivacyLevel.PUBLIC);

    Achievement ach = new Achievement(
        UUID.randomUUID(), "GOLD_1000", "Tesouro", "Desc", "gem", 50,
        AchievementCategory.ECONOMY, AchievementRarity.RARE, 1000, 1, false);
    var rawItem = new GetUserShowcaseUseCase.AchievementProgressItem(ach, false, null, true, 750, 75, null);
    var showcase = new GetUserShowcaseUseCase.UserShowcaseResult(
        target, 12, List.of(), List.of(rawItem), 0, 1, 0, 50);

    UserRepository userRepo = mock(UserRepository.class);
    FriendshipRepository friendshipRepo = mock(FriendshipRepository.class);
    GetUserShowcaseUseCase showcaseUseCase = mock(GetUserShowcaseUseCase.class);
    when(userRepo.findByUsernameIgnoreCase("sigiloso")).thenReturn(Optional.of(target));
    when(friendshipRepo.findBetweenUsers(any(), eq(target.getId()))).thenReturn(Optional.empty());
    when(showcaseUseCase.executeReadOnly(target, false)).thenReturn(showcase);

    GetPublicUserShowcaseUseCase useCase = new GetPublicUserShowcaseUseCase(
        userRepo, friendshipRepo, mock(EffectiveStreakResolver.class), showcaseUseCase);
    var result = useCase.execute(UUID.randomUUID(), "sigiloso");

    assertNull(result.fullShowcase());
    assertFalse(result.user().emailVerified());
    assertEquals(1, result.achievements().size());
    assertEquals(0, result.achievements().get(0).currentValue());
    assertEquals(0, result.achievements().get(0).progressPercent());
    assertFalse(result.achievements().get(0).seen());

    target.setProfileVisibility(PrivacyLevel.PRIVATE);
    SocialUserSummary hidden = SocialUserSummary.fromUserForViewer(target, 12, SocialRelationshipStatus.NONE);
    assertNull(hidden.fullName());
    assertFalse(hidden.emailVerified());
    assertNull(hidden.statsVisibility());
    assertNull(hidden.achievementsVisibility());
    assertNull(hidden.friendRequestPolicy());
  }

  @Test
  @DisplayName("Onda 1: BotProtectionFilter ignora spoofing de CF-Connecting-IP e X-Forwarded-For[0]")
  void botProtectionShouldIgnoreSpoofedProxyHeaders() throws Exception {
    BotProtectionFilter filter = new BotProtectionFilter(
        new TurnstileVerifier(""), true, true, TestClock.fixedUtc());

    // Mesmo mudando CF-Connecting-IP e X-Forwarded-For[0], o IP público real mais à direita é 203.0.113.9
    for (int i = 1; i <= 3; i++) {
      MockHttpServletRequest req = new MockHttpServletRequest("POST", "/auth/forgot-password");
      req.setRemoteAddr("10.0.0.2");
      req.addHeader("CF-Connecting-IP", "198.51.100." + i);
      req.addHeader("X-Forwarded-For", "198.51.100." + (i + 10) + ", 203.0.113.9, 10.0.0.1");
      MockHttpServletResponse res = new MockHttpServletResponse();
      filter.doFilter(req, res, new MockFilterChain());
      assertEquals(200, res.getStatus());
    }

    MockHttpServletRequest fourth = new MockHttpServletRequest("POST", "/auth/forgot-password");
    fourth.setRemoteAddr("10.0.0.2");
    fourth.addHeader("CF-Connecting-IP", "198.51.100.99");
    fourth.addHeader("X-Forwarded-For", "198.51.100.88, 203.0.113.9, 10.0.0.1");
    MockHttpServletResponse fourthRes = new MockHttpServletResponse();
    filter.doFilter(fourth, fourthRes, new MockFilterChain());
    assertEquals(429, fourthRes.getStatus());
  }

  @Test
  @DisplayName("Onda 1: WebhookController limita payload em 1MB (413) e separa assinatura inválida (400) de erro interno (500)")
  void webhookControllerShouldEnforceLimitAndSeparateErrorStatuses() {
    ProcessStripeWebhookUseCase useCase = mock(ProcessStripeWebhookUseCase.class);
    WebhookController controller = new WebhookController(useCase);

    MockHttpServletRequest hugeReq = new MockHttpServletRequest("POST", "/api/v1/webhooks/stripe");
    hugeReq.setContent(new byte[WebhookController.MAX_WEBHOOK_PAYLOAD_BYTES + 1]);
    assertEquals(413, controller.handleStripeWebhook(hugeReq, "sig").getStatusCode().value());

    MockHttpServletRequest badSigReq = new MockHttpServletRequest("POST", "/api/v1/webhooks/stripe");
    badSigReq.setContent("{}".getBytes(StandardCharsets.UTF_8));
    doThrow(new InvalidWebhookSignatureException("bad sig"))
        .when(useCase).execute("{}", "bad");
    assertEquals(400, controller.handleStripeWebhook(badSigReq, "bad").getStatusCode().value());

    MockHttpServletRequest serverErrReq = new MockHttpServletRequest("POST", "/api/v1/webhooks/stripe");
    serverErrReq.setContent("{}".getBytes(StandardCharsets.UTF_8));
    doThrow(new PaymentProcessingException("missing secret"))
        .when(useCase).execute("{}", "srv");
    assertEquals(500, controller.handleStripeWebhook(serverErrReq, "srv").getStatusCode().value());
  }

  @Test
  @DisplayName("Onda 1: Validação de Reward rejeita 0.001, loot inválido, UpdateRewardGroup sem variants/tags demais e aplica preço mínimo de artefatos")
  void rewardValidationAndArtifactMinimumPrices() {
    assertThrows(DomainValidationException.class, () -> Reward.validatePrice(new BigDecimal("0.001")));
    assertThrows(DomainValidationException.class, () -> Reward.validatePrice(BigDecimal.ZERO));
    Reward.validatePrice(new BigDecimal("0.01"));

    CreateRewardDTO subCent = new CreateRewardDTO(
        "Box", "gift", null, new BigDecimal("0.001"), RewardCategory.NONE,
        List.of(), RewardType.MISTERY_BOX, RewardPackageLevel.BASIC, null,
        List.of(new MysteryBoxLootItemRequestDTO("", "gift", 0, null, null)));
    assertTrue(validator.validate(subCent).size() >= 3);

    UpdateRewardGroupDTO badGroup = new UpdateRewardGroupDTO(
        List.of(UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID()),
        "Card", "gift", null, RewardCategory.ENTERTAINMENT,
        List.of("1", "2", "3", "4", "5", "6"), null, false);
    assertTrue(validator.validate(badGroup).size() >= 3);

    assertFalse(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.BASIC, new BigDecimal("4.99")));
    assertTrue(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.BASIC, new BigDecimal("5.00")));
    assertFalse(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.PREMIUM, new BigDecimal("14.99")));
    assertTrue(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.PREMIUM, new BigDecimal("15.00")));
    assertFalse(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.EPIC, new BigDecimal("34.99")));
    assertTrue(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.EPIC, new BigDecimal("35.00")));
    assertFalse(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.LEGENDARY, new BigDecimal("79.99")));
    assertTrue(MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(RewardPackageLevel.LEGENDARY, new BigDecimal("80.00")));
  }

  @Test
  @DisplayName("Onda 1: UserSubscription.extendSubscriptionDays preserva cancelAtPeriodEnd e não transforma ciclo Stripe em saldo pré-pago irrevogável")
  void extendSubscriptionDaysShouldPreserveCancelAtPeriodEndWithoutConvertingStripeCycle() {
    LocalDateTime cycleEnd = LocalDateTime.now().plusDays(20);
    UserSubscription sub = new UserSubscription(
        UUID.randomUUID(), true, false, "cus_1", "sub_1",
        SubscriptionStatus.ACTIVE, cycleEnd, null, true, LocalDateTime.now());

    sub.extendSubscriptionDays(7);

    assertTrue(sub.isCancelAtPeriodEnd(), "cancelAtPeriodEnd deve ser preservado enquanto houver assinatura Stripe ativa");
    assertTrue(sub.getPrepaidEndsAt().isBefore(LocalDateTime.now().plusDays(9)));
    assertTrue(sub.getSubscriptionEndsAt().isAfter(cycleEnd.plusDays(6)));
  }

  @Test
  @DisplayName("Onda 1: Stripe webhook não concede Fundador em status incomplete, ignora evento fora de ordem e revoga em charge.refunded")
  void stripeWebhookShouldGuardFounderOrderingAndRefund() {
    User user = UserTestBuilder.aUser().build();
    user.setStripeCustomerId("cus_wave1");
    UserRepository userRepo = mock(UserRepository.class);
    PaymentEventRepository eventRepo = mock(PaymentEventRepository.class);
    PaymentGatewayPort gateway = mock(PaymentGatewayPort.class);

    when(eventRepo.claimEvent(anyString(), anyString(), any())).thenReturn(true);
    when(userRepo.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
    when(userRepo.findByStripeCustomerId("cus_wave1")).thenReturn(Optional.of(user));

    ProcessStripeWebhookUseCase useCase = new ProcessStripeWebhookUseCase(userRepo, eventRepo, gateway);

    // 1. incomplete NÃO concede fundador nem premium
    Instant t1 = Instant.parse("2026-06-15T12:00:00Z");
    useCase.execute(new PaymentWebhookEvent.SubscriptionUpdated(
        "evt_1", "sub_inc", "cus_wave1", user.getId(),
        LocalDateTime.ofInstant(t1.plusSeconds(86400 * 365L), ZoneOffset.UTC),
        "incomplete", Map.of("plan", "FOUNDER_ANNUAL", "isFounder", "true"), false, t1));
    assertFalse(user.isFounder());
    assertFalse(user.isPremium());
    assertNull(user.getStripeSubscriptionId());

    // 2. active mais recente ativa e concede fundador
    Instant t2 = Instant.parse("2026-06-15T12:05:00Z");
    useCase.execute(new PaymentWebhookEvent.SubscriptionUpdated(
        "evt_2", "sub_ok", "cus_wave1", user.getId(),
        LocalDateTime.ofInstant(t2.plusSeconds(86400 * 365L), ZoneOffset.UTC),
        "active", Map.of("plan", "FOUNDER_ANNUAL", "isFounder", "true"), false, t2));
    assertTrue(user.isFounder());
    assertTrue(user.isPremium());

    // 3. charge.refunded revoga acesso imediatamente
    Instant t3 = Instant.parse("2026-06-15T12:10:00Z");
    useCase.execute(new PaymentWebhookEvent.ChargeRefundedOrDisputed(
        "evt_3", "charge.refunded", "cus_wave1", "pi_123", t3, Map.of()));
    assertFalse(user.isPremium());
    assertEquals(SubscriptionStatus.CANCELED, user.getSubscriptionStatus());

    // 4. evento atrasado (t2 < t3) NÃO ressuscita assinatura
    useCase.execute(new PaymentWebhookEvent.SubscriptionUpdated(
        "evt_4", "sub_ok", "cus_wave1", user.getId(),
        LocalDateTime.ofInstant(t3.plusSeconds(86400 * 365L), ZoneOffset.UTC),
        "active", Map.of(), false, t2));
    assertFalse(user.isPremium());
    assertEquals(SubscriptionStatus.CANCELED, user.getSubscriptionStatus());
  }

  @Test
  @DisplayName("Onda 1: UpdateUserRoleUseCase incrementa tokenVersion, audita mudança e SecurityFilter revoga JWT antigo")
  void roleChangeShouldAuditAndRevokePreviousJwt() throws Exception {
    User admin = UserTestBuilder.aUser().withRole(UserRole.ADMIN).build();
    User targetAdmin = UserTestBuilder.aUser().withRole(UserRole.ADMIN).build();
    UserRepository userRepo = mock(UserRepository.class);
    RefreshTokenRepository refreshRepo = mock(RefreshTokenRepository.class);
    AdminAuditLogRepository auditRepo = mock(AdminAuditLogRepository.class);
    UserAuthStatePort authStatePort = mock(UserAuthStatePort.class);

    when(userRepo.findAllByIdsForUpdate(anyCollection())).thenReturn(List.of(admin, targetAdmin));
    when(userRepo.countByRole(UserRole.ADMIN)).thenReturn(2L);
    when(userRepo.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    GetAdminOverviewUseCase overviewUseCase = mock(GetAdminOverviewUseCase.class);
    UpdateUserRoleUseCase useCase = new UpdateUserRoleUseCase(
        userRepo, refreshRepo, auditRepo, authStatePort, null, TestClock.fixedUtc());
    useCase.setGetAdminOverviewUseCase(overviewUseCase);
    User updated = useCase.execute(targetAdmin.getId(), admin.getId(), UserRole.USER);

    assertEquals(UserRole.USER, updated.getRole());
    assertEquals(1, updated.getTokenVersion());
    verify(refreshRepo).revokeAllByUserId(targetAdmin.getId());
    verify(authStatePort).evict(targetAdmin.getId());
    verify(overviewUseCase).invalidateOverviewCache();
    verify(auditRepo).record(
        eq(admin.getId()), eq(targetAdmin.getId()), eq("ROLE_CHANGED"),
        eq("ADMIN"), eq("USER"), eq(TestClock.DEFAULT_INSTANT));

    // SecurityFilter rejeita token com tokenVersion=0 quando estado atual é tokenVersion=1
    TokenPort tokenPort = mock(TokenPort.class);
    when(tokenPort.validateToken("old.admin.jwt"))
        .thenReturn(Optional.of(new TokenPort.TokenPayload(targetAdmin.getId(), "ADMIN", 0)));
    when(authStatePort.findAuthState(targetAdmin.getId()))
        .thenReturn(Optional.of(new UserAuthStatePort.UserAuthState("USER", 1)));

    SecurityFilter filter = new SecurityFilter(tokenPort, authStatePort);
    MockHttpServletRequest req = new MockHttpServletRequest("GET", "/api/v1/admin/overview");
    req.addHeader("Authorization", "Bearer old.admin.jwt");
    filter.doFilter(req, new MockHttpServletResponse(), new MockFilterChain());

    assertNull(SecurityContextHolder.getContext().getAuthentication());
  }

  @Test
  @DisplayName("Onda 1+: UpdateUserRoleUseCase bloqueia ator rebaixado lido sob lock")
  void roleChangeShouldRejectDemotedActor() {
    User demotedActor = UserTestBuilder.aUser().withRole(UserRole.USER).build();
    User target = UserTestBuilder.aUser().withRole(UserRole.USER).build();
    UserRepository userRepo = mock(UserRepository.class);
    when(userRepo.findAllByIdsForUpdate(anyCollection())).thenReturn(List.of(demotedActor, target));

    UpdateUserRoleUseCase useCase = new UpdateUserRoleUseCase(userRepo);
    assertThrows(
        UnauthorizedException.class,
        () -> useCase.execute(target.getId(), demotedActor.getId(), UserRole.ADMIN));
    verify(userRepo, never()).save(any());
  }

  @Test
  @DisplayName("Onda 1+: Troca/reset de senha, Google pre-hijacking e exclusão de conta incrementam tokenVersion e invalidam auth state")
  void sessionRevokingFlowsShouldIncrementTokenVersionAndEvictAuthState() {
    // 1. UpdateUserPasswordUseCase
    User pwdUser = UserTestBuilder.aUser().build();
    pwdUser.setEmailVerified(true);
    pwdUser.setHasPassword(true);
    pwdUser.updatePassword("old-hash");
    UserRepository userRepo1 = mock(UserRepository.class);
    PasswordHasherPort hasher = mock(PasswordHasherPort.class);
    RefreshTokenRepository refreshRepo1 = mock(RefreshTokenRepository.class);
    TokenPort tokenPort = mock(TokenPort.class);
    UserAuthStatePort authState1 = mock(UserAuthStatePort.class);
    when(userRepo1.findById(pwdUser.getId())).thenReturn(Optional.of(pwdUser));
    when(hasher.matches("Old@1234", "old-hash")).thenReturn(true);
    when(hasher.encode("New@1234")).thenReturn("new-hash");
    when(userRepo1.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    when(tokenPort.generateToken(any(User.class))).thenReturn("fresh-jwt");

    UpdateUserPasswordUseCase updatePwd = new UpdateUserPasswordUseCase(userRepo1, hasher, refreshRepo1, tokenPort);
    updatePwd.setUserAuthStatePort(authState1);
    updatePwd.executeAndRotateSession(pwdUser.getId(), "Old@1234", "New@1234");
    assertEquals(1, pwdUser.getTokenVersion());
    verify(authState1).evict(pwdUser.getId());

    // 2. ResetPasswordUseCase (usa findByTokenAndTypeForUpdate + findByIdForUpdate)
    User resetUser = UserTestBuilder.aUser().build();
    UserTokenRepository tokenRepo = mock(UserTokenRepository.class);
    UserRepository userRepo2 = mock(UserRepository.class);
    RefreshTokenRepository refreshRepo2 = mock(RefreshTokenRepository.class);
    UserAuthStatePort authState2 = mock(UserAuthStatePort.class);
    UserToken resetToken = new UserToken(
        UUID.randomUUID(), resetUser.getId(), UserTokenType.PASSWORD_RESET, "h",
        Instant.now().plusSeconds(600), false);
    when(tokenRepo.findByTokenAndTypeForUpdate("raw-tok", UserTokenType.PASSWORD_RESET))
        .thenReturn(Optional.of(resetToken));
    when(userRepo2.findByIdForUpdate(resetUser.getId())).thenReturn(Optional.of(resetUser));
    when(hasher.encode("Strong@123")).thenReturn("reset-hash");

    ResetPasswordUseCase resetPwd = new ResetPasswordUseCase(tokenRepo, userRepo2, hasher, refreshRepo2);
    resetPwd.setUserAuthStatePort(authState2);
    resetPwd.execute("raw-tok", "Strong@123");
    assertEquals(1, resetUser.getTokenVersion());
    verify(authState2).evict(resetUser.getId());

    // 3. GoogleSignInUseCase (anti-pre-hijacking)
    User unverified = UserTestBuilder.aUser().build();
    unverified.setEmailVerified(false);
    unverified.setHasPassword(true);
    UserRepository userRepo3 = mock(UserRepository.class);
    RefreshTokenRepository refreshRepo3 = mock(RefreshTokenRepository.class);
    OAuthIdentityProviderPort oauthPort = mock(OAuthIdentityProviderPort.class);
    UserAuthStatePort authState3 = mock(UserAuthStatePort.class);
    when(oauthPort.fetchUserProfile("code"))
        .thenReturn(new OAuthUserProfile(unverified.getEmail(), "Hero", null));
    when(userRepo3.findByEmail(unverified.getEmail())).thenReturn(Optional.of(unverified));
    when(hasher.encode(anyString())).thenReturn("rand-hash");
    when(userRepo3.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));
    when(tokenPort.generateToken(any(User.class))).thenReturn("google-jwt");

    GoogleSignInUseCase googleSignIn = new GoogleSignInUseCase(userRepo3, hasher, tokenPort, refreshRepo3, oauthPort);
    googleSignIn.setUserAuthStatePort(authState3);
    googleSignIn.execute("code");
    assertEquals(1, unverified.getTokenVersion());
    verify(authState3).evict(unverified.getId());

    // 4. DeleteUserUseCase evicts after deletion
    User deleted = UserTestBuilder.aUser().build();
    UserRepository userRepo4 = mock(UserRepository.class);
    UserAuthStatePort authState4 = mock(UserAuthStatePort.class);
    when(userRepo4.findById(deleted.getId())).thenReturn(Optional.of(deleted));
    DeleteUserUseCase deleteUseCase = new DeleteUserUseCase(
        userRepo4,
        mock(StoragePort.class),
        mock(TaskRepository.class),
        mock(BoardColumnRepository.class),
        mock(WorkspaceRepository.class),
        mock(RewardRepository.class),
        mock(InventoryItemRepository.class),
        mock(FocusRecordRepository.class),
        mock(FocusActivityRepository.class),
        mock(TransactionHistoryRepository.class),
        mock(RefreshTokenRepository.class),
        mock(UserTokenRepository.class),
        mock(EmailDispatchLogRepository.class));
    deleteUseCase.setUserAuthStatePort(authState4);
    deleteUseCase.execute(deleted.getId());
    var order = org.mockito.Mockito.inOrder(userRepo4, authState4);
    order.verify(userRepo4).deleteById(deleted.getId());
    order.verify(authState4).evict(deleted.getId());
  }

  @Test
  @DisplayName("Onda 1+: DTOs de recompensa/grupo rejeitam elementos null em listas validadas")
  void rewardDtosShouldRejectNullListElements() {
    CreateRewardDTO createWithNullLoot = new CreateRewardDTO(
        "Box", "gift", null, new BigDecimal("10.00"), RewardCategory.NONE,
        List.of(), RewardType.MISTERY_BOX, RewardPackageLevel.BASIC, null,
        Collections.singletonList(null));
    assertFalse(validator.validate(createWithNullLoot).isEmpty());

    UpdateRewardDTO updateWithNullLoot = new UpdateRewardDTO(
        "Box", "gift", null, new BigDecimal("10.00"), RewardCategory.NONE,
        List.of(), RewardType.MISTERY_BOX, RewardPackageLevel.BASIC, null,
        Collections.singletonList(null));
    assertFalse(validator.validate(updateWithNullLoot).isEmpty());

    UpdateRewardGroupDTO groupWithNullVariant = new UpdateRewardGroupDTO(
        List.of(UUID.randomUUID()), "Card", "gift", null, RewardCategory.ENTERTAINMENT,
        List.of(), Collections.singletonList(null), false);
    assertFalse(validator.validate(groupWithNullVariant).isEmpty());
  }
}
