package com.habitparty.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserAuthStatePort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.SubscriptionStatus;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;

import jakarta.servlet.Filter;

@SpringBootTest
class SwaggerSecurityIntegrationTest {

  @Autowired
  private WebApplicationContext webApplicationContext;

  @Autowired
  private TokenPort tokenPort;

  @Autowired
  private UserRepository userRepository;

  @Autowired
  private UserAuthStatePort userAuthStatePort;

  private final List<UUID> createdUserIds = new ArrayList<>();
  private MockMvc mockMvc;

  @BeforeEach
  void setUp() {
    Filter springSecurityFilterChain =
        webApplicationContext.getBean("springSecurityFilterChain", Filter.class);
    mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext)
        .addFilters(springSecurityFilterChain)
        .build();
  }

  @AfterEach
  void tearDown() {
    for (UUID id : createdUserIds) {
      userAuthStatePort.evict(id);
      userRepository.deleteById(id);
    }
    createdUserIds.clear();
  }

  private User createAndSaveUser(UserRole role) {
    User user = new User(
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
    user.initializeTimezone(User.DEFAULT_TIMEZONE, Clock.systemUTC());
    User saved = userRepository.save(user);
    createdUserIds.add(saved.getId());
    return saved;
  }

  @Test
  @DisplayName("Quando SPRINGDOC_PUBLIC=false, /v3/api-docs, /v3/api-docs.yaml e Swagger UI exigem ROLE_ADMIN")
  void shouldRestrictAllSwaggerAndOpenApiEndpointsToAdmin() throws Exception {
    String userToken = tokenPort.generateToken(createAndSaveUser(UserRole.USER));
    String adminToken = tokenPort.generateToken(createAndSaveUser(UserRole.ADMIN));

    // Sem autenticação -> 401 (rotas não-Swagger recebem CSP estrita)
    mockMvc.perform(get("/users/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(header().string("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'"));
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

    // Administrador (ROLE_ADMIN) -> 200 sem CSP default-src 'none' nas rotas Swagger
    mockMvc.perform(get("/v3/api-docs").header("Authorization", "Bearer " + adminToken))
        .andExpect(status().isOk())
        .andExpect(header().doesNotExist("Content-Security-Policy"));
    mockMvc.perform(get("/v3/api-docs.yaml").header("Authorization", "Bearer " + adminToken))
        .andExpect(status().isOk())
        .andExpect(header().doesNotExist("Content-Security-Policy"));
  }
}
