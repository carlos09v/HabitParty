package com.habitparty.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.habitparty.application.ports.TokenPort;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;

import jakarta.servlet.Filter;

@SpringBootTest
@ActiveProfiles("test")
class SwaggerSecurityIntegrationTest {

  @Autowired
  private WebApplicationContext webApplicationContext;

  @Autowired
  private TokenPort tokenPort;

  private MockMvc mockMvc;

  @BeforeEach
  void setUp() {
    Filter springSecurityFilterChain =
        webApplicationContext.getBean("springSecurityFilterChain", Filter.class);
    mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
        .addFilters(springSecurityFilterChain)
        .build();
  }

  private User createUser(UserRole role) {
    return new User(
        UUID.randomUUID(),
        role,
        false,
        false,
        null,
        null,
        SubscriptionStatus.FREE,
        null,
        "Test User",
        "test_" + UUID.randomUUID().toString().substring(0, 8),
        "test_" + UUID.randomUUID().toString().substring(0, 8) + "@habitparty.test",
        "hashed",
        true,
        LocalDateTime.now(),
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.PREFER_NOT_TO_SAY,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  @Test
  @DisplayName("Quando SPRINGDOC_PUBLIC=false, /v3/api-docs, /v3/api-docs.yaml e Swagger UI exigem ROLE_ADMIN")
  void shouldRestrictAllSwaggerAndOpenApiEndpointsToAdmin() throws Exception {
    String userToken = tokenPort.generateToken(createUser(UserRole.USER));
    String adminToken = tokenPort.generateToken(createUser(UserRole.ADMIN));

    // Sem autenticação -> 401
    mockMvc.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized());
    mockMvc.perform(get("/v3/api-docs.yaml")).andExpect(status().isUnauthorized());
    mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isUnauthorized());

    // Usuário comum (ROLE_USER) -> 403
    mockMvc.perform(get("/v3/api-docs").header("Authorization", "Bearer " + userToken))
        .andExpect(status().isForbidden());
    mockMvc.perform(get("/v3/api-docs.yaml").header("Authorization", "Bearer " + userToken))
        .andExpect(status().isForbidden());
    mockMvc.perform(get("/swagger-ui/index.html").header("Authorization", "Bearer " + userToken))
        .andExpect(status().isForbidden());

    // Administrador (ROLE_ADMIN) -> 200
    mockMvc.perform(get("/v3/api-docs").header("Authorization", "Bearer " + adminToken))
        .andExpect(status().isOk());
    mockMvc.perform(get("/v3/api-docs.yaml").header("Authorization", "Bearer " + adminToken))
        .andExpect(status().isOk());
  }
}
