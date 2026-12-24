package com.habitparty.application.usecases.user;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.adapters.in.web.dtos.response.UserResponseDTO;
import com.habitparty.adapters.out.persistence.entities.UserJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.UserMapper;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.UserUiStyle;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@ExtendWith(MockitoExtension.class)
class UpdateUserProfileUseCaseTest {

  @Mock
  private UserRepository userRepository;

  private UpdateUserProfileUseCase useCase;

  @BeforeEach
  void setUp() {
    Clock fixedClock = Clock.fixed(Instant.parse("2026-11-13T18:00:00Z"), ZoneId.of("America/Sao_Paulo"));
    useCase = new UpdateUserProfileUseCase(userRepository, new EffectiveStreakResolver(null), fixedClock);
  }

  private User createUser(UUID id, boolean isPremium) {
    return new User(
        id,
        UserRole.USER,
        isPremium,
        "Aventureiro",
        "aventureiro",
        "aventureiro@habitparty.com",
        "pwd",
        BigDecimal.ZERO,
        BigDecimal.ZERO,
        LocalDate.of(1998, 5, 20),
        null,
        UserGender.PREFER_NOT_TO_SAY,
        0,
        0,
        0,
        LocalDateTime.of(2026, 1, 1, 12, 0)
    );
  }

  @Test
  @DisplayName("Deve atualizar tema VIP via execute (PUT /users) para usuário Premium")
  void shouldUpdateVipThemeViaProfileUpdateForPremiumUser() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, true);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    UpdateUserProfileCommand command = new UpdateUserProfileCommand(
        null, null, null, null, null, "forest-ranger");

    User updated = useCase.execute(userId, command);

    assertEquals("forest-ranger", updated.getTheme());
    assertEquals("forest-ranger", UserResponseDTO.fromDomain(updated).theme());
    verify(userRepository).save(user);
  }

  @Test
  @DisplayName("Deve preservar tema atual quando theme é omitido no comando")
  void shouldKeepExistingThemeWhenOmittedInProfileUpdate() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, true);
    user.updateTheme("dark-knight");
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    UpdateUserProfileCommand command = new UpdateUserProfileCommand(
        "Novo Nome", null, null, null);

    User updated = useCase.execute(userId, command);

    assertEquals("Novo Nome", updated.getFullName());
    assertEquals("dark-knight", updated.getTheme());
  }

  @Test
  @DisplayName("Deve atualizar tema diretamente via updateThemeWithEffectiveStreak (PATCH /users/theme)")
  void shouldUpdateThemeDirectlyAndReturnEffectiveStreakWrapper() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, true);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.updateThemeWithEffectiveStreak(userId, "cyberpunk-neon");

    assertEquals("cyberpunk-neon", result.user().getTheme());
    assertEquals("cyberpunk-neon", UserResponseDTO.fromDomain(result.user(), result.effectiveStreak()).theme());
  }

  @Test
  @DisplayName("Deve bloquear atualização para tema VIP quando usuário não possui Premium")
  void shouldBlockVipThemeUpdateForFreeUser() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    assertThrows(DomainValidationException.class, () -> useCase.updateTheme(userId, "royal-gold"));
    verify(userRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve permitir atualização para temas gratuitos dark-knight e solar-parchment")
  void shouldAllowFreeAlternateThemesWithoutPremium() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    var lightResult = useCase.updateThemeWithEffectiveStreak(userId, "solar-parchment");
    assertEquals("solar-parchment", lightResult.user().getTheme());

    var darkResult = useCase.updateThemeWithEffectiveStreak(userId, "dark-knight");
    assertEquals("dark-knight", darkResult.user().getTheme());
  }

  @Test
  @DisplayName("Deve permitir atualização para tema VIP claro royal-gold quando usuário possui Premium")
  void shouldAllowRoyalGoldThemeForPremiumUser() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, true);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    var result = useCase.updateThemeWithEffectiveStreak(userId, "royal-gold");
    assertEquals("royal-gold", result.user().getTheme());
    assertEquals("royal-gold", UserResponseDTO.fromDomain(result.user(), result.effectiveStreak()).theme());
  }

  @Test
  @DisplayName("Deve lançar ResourceNotFoundException quando usuário não existir")
  void shouldThrowWhenUserNotFound() {
    UUID userId = UUID.randomUUID();
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.empty());

    assertThrows(ResourceNotFoundException.class, () -> useCase.updateTheme(userId, "light"));
  }

  @Test
  @DisplayName("UserMapper deve persistir e restaurar o campo theme entre domínio e JPA")
  void userMapperShouldRoundtripThemeField() {
    UserMapper mapper = new UserMapper();
    User domain = createUser(UUID.randomUUID(), true);
    domain.updateTheme("dark-knight");

    UserJpaEntity entity = mapper.toEntity(domain);
    assertNotNull(entity.getPreferences());
    assertEquals("dark-knight", entity.getPreferences().getTheme());

    User restored = mapper.toDomain(entity);
    assertEquals("dark-knight", restored.getTheme());
    assertEquals("dark-knight", restored.getEffectiveTheme());
  }

  @Test
  @DisplayName("Deve persistir preferências de onboarding via execute e realizar roundtrip no UserMapper")
  void shouldUpdateAndRoundtripOnboardingPreferences() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    UpdateUserProfileCommand command = new UpdateUserProfileCommand(
        null,
        null,
        null,
        com.habitparty.core.domain.enums.UserExperienceMode.GAMIFIED,
        null,
        "dark-knight",
        "STUDIES",
        java.util.List.of("focus", "habits", "focus"),
        "procrastination",
        90,
        "MORNING",
        "STRICT"
    );

    User updated = useCase.execute(userId, command);

    assertEquals("studies", updated.getUsageMode());
    assertEquals(java.util.List.of("focus", "habits"), updated.getPrimaryGoals());
    assertEquals("procrastination", updated.getMainObstacle());
    assertEquals(90, updated.getDailyFocusGoalMinutes());
    assertEquals("morning", updated.getPeakPeriod());
    assertEquals("strict", updated.getDisciplineStyle());

    UserMapper mapper = new UserMapper();
    UserJpaEntity entity = mapper.toEntity(updated);
    User restored = mapper.toDomain(entity);
    assertEquals("studies", restored.getUsageMode());
    assertEquals(java.util.List.of("focus", "habits"), restored.getPrimaryGoals());
    assertEquals(90, restored.getDailyFocusGoalMinutes());

    UserResponseDTO response = UserResponseDTO.fromDomain(restored);
    assertEquals("studies", response.usageMode());
    assertEquals("strict", response.disciplineStyle());
  }

  @Test
  @DisplayName("Deve validar valores inválidos nas preferências de onboarding")
  void shouldValidateInvalidOnboardingPreferences() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    UpdateUserProfileCommand invalidGoal = new UpdateUserProfileCommand(
        null, null, null, null, null, null, "studies", null, null, 5, null, null);

    assertThrows(DomainValidationException.class, () -> useCase.execute(userId, invalidGoal));
    verify(userRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve limpar meta diária de foco quando clearDailyFocusGoal=true")
  void shouldClearDailyFocusGoalWhenRequested() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    user.setDailyFocusGoalMinutes(120);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    UpdateUserProfileCommand clearCmd = new UpdateUserProfileCommand(
        null, null, null, null, null, null, null, null, null, null, true, null, null);

    User updated = useCase.execute(userId, clearCmd);
    assertNull(updated.getDailyFocusGoalMinutes());
    assertNull(UserResponseDTO.fromDomain(updated).dailyFocusGoalMinutes());
  }

  @Test
  @DisplayName("Deve atualizar, sanear e fazer roundtrip de UserFocusPreferences")
  void shouldUpdateAndRoundtripFocusPreferences() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, true);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    var patch = new com.habitparty.core.domain.entities.user.UserFocusPreferences(
        10, 20, 3, true, true, false, false, true, 0.65, "harp", true, "rain", 0.4);
    var wrapped = useCase.updateFocusPreferencesWithEffectiveStreak(userId, patch);

    User saved = wrapped.user();
    assertNotNull(saved.getFocusPreferences());
    assertEquals(10, saved.getFocusPreferences().shortBreakMinutes());
    assertEquals("harp", saved.getFocusPreferences().timerSoundType());
    assertEquals("rain", saved.getFocusPreferences().ambientSoundType());

    UserMapper mapper = new UserMapper();
    User restored = mapper.toDomain(mapper.toEntity(saved));
    assertEquals(saved.getFocusPreferences(), restored.getFocusPreferences());

    UserResponseDTO dto = UserResponseDTO.fromDomain(wrapped);
    assertNotNull(dto.focusPreferences());
    assertEquals(10, dto.focusPreferences().shortBreakMinutes());
    assertEquals("harp", dto.focusPreferences().timerSoundType());
  }

  @Test
  @DisplayName("Deve atualizar progresso do guia inicial, auto-concluir ao atingir 4/4, permitir reset e roundtrip em user_preferences")
  void shouldUpdateAutoCompleteResetAndRoundtripOnboardingGuide() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    useCase.updateOnboardingGuide(userId, "COMPLETE_FIRST_TASK", true, null, null);
    useCase.updateOnboardingGuide(userId, "COMPLETE_FIRST_TASK", null, null, null); // idempotente
    useCase.updateOnboardingGuide(userId, "COMPLETE_FIRST_FOCUS", false, null, null);
    useCase.updateOnboardingGuide(userId, "CREATE_FIRST_REWARD", null, null, null);
    assertNull(user.getOnboardingGuide().completedAt());
    assertEquals(3, user.getOnboardingGuide().completedSteps().size());

    User completed = useCase.updateOnboardingGuide(userId, "EXPLORE_KANBAN", null, null, null);
    assertNotNull(completed.getOnboardingGuide().completedAt());
    assertEquals(4, completed.getOnboardingGuide().completedSteps().size());
    assertFalse(completed.getOnboardingGuide().collapsed());

    UserMapper mapper = new UserMapper();
    User restored = mapper.toDomain(mapper.toEntity(completed));
    assertEquals(completed.getOnboardingGuide(), restored.getOnboardingGuide());

    UserResponseDTO dto = UserResponseDTO.fromDomain(restored);
    assertNotNull(dto.onboardingGuide());
    assertNotNull(dto.onboardingGuide().completedAt());
    assertEquals(4, dto.onboardingGuide().completedSteps().size());

    User reset = useCase.updateOnboardingGuide(userId, null, null, null, true);
    assertFalse(reset.getOnboardingGuide().dismissed());
    assertFalse(reset.getOnboardingGuide().collapsed());
    assertTrue(reset.getOnboardingGuide().completedSteps().isEmpty());
    assertNull(reset.getOnboardingGuide().completedAt());
    assertNotNull(reset.getOnboardingGuide().resetAt());
    assertNotNull(UserResponseDTO.fromDomain(reset).onboardingGuide().resetAt());
  }

  @Test
  @DisplayName("Deve evitar port.save em atualizações idempotentes (no-op) do guia e dos WelcomeCards")
  void shouldSkipSaveOnNoOpOnboardingGuideAndWelcomeCardsUpdates() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    useCase.updateOnboardingGuide(userId, "EXPLORE_KANBAN", null, null, null);
    useCase.updateOnboardingGuide(userId, "EXPLORE_KANBAN", null, null, null);
    useCase.updateHiddenWelcomeCards(userId, java.util.List.of("tasks"));
    useCase.updateHiddenWelcomeCards(userId, java.util.List.of(" TASKS "));

    // Apenas 1 save para o guia + 1 save para welcome cards (os no-ops não gravam)
    org.mockito.Mockito.verify(userRepository, org.mockito.Mockito.times(2)).save(any(User.class));
  }

  @Test
  @DisplayName("UserMapper não deve alterar updatedAt de user_preferences quando nenhuma preferência mudou")
  void shouldNotDirtyUserPreferencesWhenUnchangedInMapper() {
    UserMapper mapper = new UserMapper();
    User domain = createUser(UUID.randomUUID(), false);
    UserJpaEntity entity = mapper.toEntity(domain);
    java.time.LocalDateTime fixedUpdatedAt = java.time.LocalDateTime.of(2026, 1, 1, 12, 0);
    entity.getPreferences().setUpdatedAt(fixedUpdatedAt);

    // Altera apenas campo fora de user_preferences (bio)
    domain.setBio("Nova bio sem tocar em preferências");
    mapper.updateEntityFromDomain(entity, domain);
    assertEquals(fixedUpdatedAt, entity.getPreferences().getUpdatedAt());

    // Altera preferência real -> deve atualizar updatedAt
    domain.updateTheme("dark-knight");
    mapper.updateEntityFromDomain(entity, domain);
    assertEquals("dark-knight", entity.getPreferences().getTheme());
    assertFalse(fixedUpdatedAt.equals(entity.getPreferences().getUpdatedAt()));
  }

  @Test
  @DisplayName("Deve sanear e fazer roundtrip de hiddenWelcomeCards em user_preferences")
  void shouldSanitizeAndRoundtripHiddenWelcomeCards() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    User updated = useCase.updateHiddenWelcomeCards(
        userId, java.util.List.of(" Tasks ", "rewards", "tasks", "invalid card!", ""));

    assertEquals(java.util.List.of("tasks", "rewards"), updated.getHiddenWelcomeCards());

    UserMapper mapper = new UserMapper();
    User restored = mapper.toDomain(mapper.toEntity(updated));
    assertEquals(java.util.List.of("tasks", "rewards"), restored.getHiddenWelcomeCards());
    assertEquals(java.util.List.of("tasks", "rewards"), UserResponseDTO.fromDomain(restored).hiddenWelcomeCards());
  }

  @Test
  @DisplayName("Deve atualizar uiStyle, evitar save no-op e fazer roundtrip no UserMapper e UserResponseDTO")
  void shouldUpdateAndRoundtripUiStyle() {
    UUID userId = UUID.randomUUID();
    User user = createUser(userId, false);
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

    // No-op quando já está em CLEAN não deve gravar
    var noOp = useCase.updateUiStyleWithEffectiveStreak(userId, UserUiStyle.CLEAN);
    assertEquals(UserUiStyle.CLEAN, noOp.user().getUiStyle());
    verify(userRepository, never()).save(any());

    // Troca real para COLORFUL deve persistir e refletir no DTO/mapper
    var updated = useCase.updateUiStyleWithEffectiveStreak(userId, UserUiStyle.COLORFUL);
    assertEquals(UserUiStyle.COLORFUL, updated.user().getUiStyle());
    assertEquals(UserUiStyle.COLORFUL, UserResponseDTO.fromDomain(updated).uiStyle());
    verify(userRepository, times(1)).save(user);

    UserMapper mapper = new UserMapper();
    UserJpaEntity entity = mapper.toEntity(updated.user());
    assertEquals(UserUiStyle.COLORFUL, entity.getPreferences().getUiStyle());

    User restored = mapper.toDomain(entity);
    assertEquals(UserUiStyle.COLORFUL, restored.getUiStyle());
    assertEquals(UserUiStyle.COLORFUL, UserResponseDTO.fromDomain(restored).uiStyle());
  }
}
