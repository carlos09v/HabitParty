package com.habitparty.infrastructure;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.annotation.Annotation;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.annotation.AuthenticationPrincipal;

import com.auth0.jwt.JWT;
import com.habitparty.adapters.in.web.api.AdminApi;
import com.habitparty.adapters.in.web.api.AuthApi;
import com.habitparty.adapters.in.web.api.BoardColumnApi;
import com.habitparty.adapters.in.web.api.ChecklistItemApi;
import com.habitparty.adapters.in.web.api.FocusActivityApi;
import com.habitparty.adapters.in.web.api.FocusRecordApi;
import com.habitparty.adapters.in.web.api.FriendshipApi;
import com.habitparty.adapters.in.web.api.InventoryItemApi;
import com.habitparty.adapters.in.web.api.PaymentApi;
import com.habitparty.adapters.in.web.api.RewardApi;
import com.habitparty.adapters.in.web.api.ShowcaseApi;
import com.habitparty.adapters.in.web.api.TaskApi;
import com.habitparty.adapters.in.web.api.TransactionHistoryApi;
import com.habitparty.adapters.in.web.api.UserApi;
import com.habitparty.adapters.in.web.api.WebhookApi;
import com.habitparty.adapters.in.web.api.WorkspaceApi;
import com.habitparty.adapters.out.security.JwtAdapter;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.infrastructure.security.CurrentUserId;

import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;

@DisplayName("Wave 4 — Observabilidade, Contratos OpenAPI, @CurrentUserId, JWT 15m e V11 TIMESTAMPTZ")
class Wave4ObservabilityContractsAndDocsTest {

  private static final List<Class<?>> ALL_APIS = List.of(
      AdminApi.class,
      AuthApi.class,
      BoardColumnApi.class,
      ChecklistItemApi.class,
      FocusActivityApi.class,
      FocusRecordApi.class,
      FriendshipApi.class,
      InventoryItemApi.class,
      PaymentApi.class,
      RewardApi.class,
      ShowcaseApi.class,
      TaskApi.class,
      TransactionHistoryApi.class,
      UserApi.class,
      WebhookApi.class,
      WorkspaceApi.class
  );

  @Test
  @DisplayName("Nenhuma interface *Api deve usar @AuthenticationPrincipal; todas devem usar @CurrentUserId UUID")
  void allApisMigratedToCurrentUserId() {
    int currentUserIdCount = 0;
    for (Class<?> api : ALL_APIS) {
      for (Method method : api.getDeclaredMethods()) {
        for (int i = 0; i < method.getParameterCount(); i++) {
          for (Annotation ann : method.getParameterAnnotations()[i]) {
            assertFalse(
                ann.annotationType().equals(AuthenticationPrincipal.class),
                () -> api.getSimpleName() + "." + method.getName() + " ainda usa @AuthenticationPrincipal");
            if (ann.annotationType().equals(CurrentUserId.class)) {
              assertEquals(
                  UUID.class,
                  method.getParameterTypes()[i],
                  () -> api.getSimpleName() + "." + method.getName() + " deve declarar UUID com @CurrentUserId");
              currentUserIdCount++;
            }
          }
        }
      }
    }
    assertTrue(currentUserIdCount >= 100, "Esperava >= 100 parâmetros @CurrentUserId, encontrado: " + currentUserIdCount);
  }

  @Test
  @DisplayName("As 9 rotas públicas devem declarar @SecurityRequirements vazio (sem cadeado bearerAuth)")
  void publicRoutesHaveEmptySecurityRequirements() throws Exception {
    List<Method> publicMethods = List.of(
        AuthApi.class.getMethod("signIn", com.habitparty.adapters.in.web.dtos.request.SignInRequestDTO.class),
        AuthApi.class.getMethod("refresh", com.habitparty.adapters.in.web.dtos.request.RefreshTokenRequestDTO.class),
        AuthApi.class.getMethod("forgotPassword", com.habitparty.adapters.in.web.dtos.request.ForgotPasswordRequestDTO.class),
        AuthApi.class.getMethod("resetPassword", com.habitparty.adapters.in.web.dtos.request.ResetPasswordRequestDTO.class),
        AuthApi.class.getMethod("verifyEmail", com.habitparty.adapters.in.web.dtos.request.VerifyEmailRequestDTO.class),
        AuthApi.class.getMethod("googleSignIn", com.habitparty.adapters.in.web.dtos.request.GoogleSignInRequestDTO.class),
        UserApi.class.getMethod("createUser", com.habitparty.adapters.in.web.dtos.request.CreateUserDTO.class),
        PaymentApi.class.getMethod("getFoundersQuota"),
        WebhookApi.class.getMethod(
            "handleStripeWebhook", jakarta.servlet.http.HttpServletRequest.class, String.class)
    );

    for (Method method : publicMethods) {
      SecurityRequirements req = method.getAnnotation(SecurityRequirements.class);
      assertNotNull(req, () -> method.getDeclaringClass().getSimpleName() + "." + method.getName() + " sem @SecurityRequirements");
      assertEquals(0, req.value().length, () -> method.getName() + " deve ter @SecurityRequirements vazio");
    }
  }

  @Test
  @DisplayName("PATCH /users/password deve documentar respostas 200 e 204 no OpenAPI")
  void updatePasswordDocuments200And204() throws Exception {
    Method method = UserApi.class.getMethod(
        "updatePassword", UUID.class, com.habitparty.adapters.in.web.dtos.request.UpdateUserPasswordDTO.class);
    ApiResponses apiResponses = method.getAnnotation(ApiResponses.class);
    assertNotNull(apiResponses);
    List<String> codes = java.util.Arrays.stream(apiResponses.value())
        .map(ApiResponse::responseCode)
        .toList();
    assertTrue(codes.contains("200"), "Deve documentar HTTP 200");
    assertTrue(codes.contains("204"), "Deve documentar HTTP 204");
  }

  @Test
  @DisplayName("FlywayV6RepairConfig obsoleto deve ter sido removido do classpath")
  void flywayV6RepairConfigRemoved() {
    assertThrows(
        ClassNotFoundException.class,
        () -> Class.forName("com.habitparty.infrastructure.FlywayV6RepairConfig"));
  }

  @Test
  @DisplayName("JwtAdapter deve usar TTL padrão de 15 minutos")
  void jwtAdapterDefaultsTo15Minutes() {
    assertEquals(15L, JwtAdapter.DEFAULT_ACCESS_TOKEN_TTL_MINUTES);
    Instant fixedNow = Instant.parse("2026-12-24T12:00:00Z");
    JwtAdapter adapter = new JwtAdapter(
        "super-secret-jwt-key-with-more-than-32-bytes-for-testing",
        Clock.fixed(fixedNow, ZoneOffset.UTC));
    User user = org.mockito.Mockito.mock(User.class);
    org.mockito.Mockito.when(user.getId()).thenReturn(UUID.randomUUID());
    org.mockito.Mockito.when(user.getRole()).thenReturn(UserRole.USER);
    org.mockito.Mockito.when(user.getTokenVersion()).thenReturn(1);

    String token = adapter.generateToken(user);
    assertEquals(fixedNow.plusSeconds(15 * 60), JWT.decode(token).getExpiresAtAsInstant());
  }

  @Test
  @DisplayName("application.yml, Dockerfile, entrypoint.sh e V39 devem conter as configurações de Onda 4")
  void wave4ConfigsAndMigrationPresent() throws Exception {
    String appYml = Files.readString(Path.of("src/main/resources/application.yml"), StandardCharsets.UTF_8);
    assertTrue(appYml.contains("leak-detection-threshold"));
    assertTrue(appYml.contains("statement_timeout"));
    assertTrue(appYml.contains("readinessstate"));
    assertTrue(appYml.contains("livenessstate"));
    assertTrue(appYml.contains("JWT_ACCESS_TTL_MINUTES:15"));

    String envExample = Files.readString(Path.of(".env.example"), StandardCharsets.UTF_8);
    assertTrue(envExample.contains("JWT_ACCESS_TTL_MINUTES=15"),
        ".env.example deve estar alinhado ao TTL padrão de 15 minutos.");

    String dockerfile = Files.readString(Path.of("Dockerfile"), StandardCharsets.UTF_8);
    assertTrue(dockerfile.contains("--start-period=45s"));
    assertTrue(dockerfile.contains("/actuator/health/readiness"));

    String entrypoint = Files.readString(Path.of("entrypoint.sh"), StandardCharsets.UTF_8);
    assertTrue(entrypoint.contains("id -u"));

    String v39 = Files.readString(
        Path.of("src/main/resources/db/migration/V39__wave1_security_billing_audit.sql"),
        StandardCharsets.UTF_8);
    assertTrue(v39.contains("ALTER COLUMN created_at TYPE TIMESTAMPTZ"));
    assertTrue(v39.contains("ALTER COLUMN responded_at TYPE TIMESTAMPTZ"));
    String v40 = Files.readString(
        Path.of("src/main/resources/db/migration/V40__hardcore_bonus_and_eligibility.sql"),
        StandardCharsets.UTF_8);
    assertTrue(v40.contains("hardcore_bonus_eligible_from"));
    assertTrue(v40.contains("hardcore_bonus_xp"));
    assertTrue(v40.contains("hardcore_bonus_coins"));
  }
}
