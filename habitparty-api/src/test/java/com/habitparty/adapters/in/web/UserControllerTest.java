package com.habitparty.adapters.in.web;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.ResponseEntity;

import com.habitparty.adapters.in.web.dtos.request.UpdateUserDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateUserUiStyleDTO;
import com.habitparty.adapters.in.web.dtos.response.UserResponseDTO;
import com.habitparty.application.usecases.social.RegenerateFriendCodeUseCase;
import com.habitparty.application.usecases.social.UpdatePrivacySettingsUseCase;
import com.habitparty.application.usecases.user.CreateUserUseCase;
import com.habitparty.application.usecases.user.DeleteUserUseCase;
import com.habitparty.application.usecases.user.EffectiveStreakResolver;
import com.habitparty.application.usecases.user.EffectiveStreakResolver.UserWithEffectiveStreak;
import com.habitparty.application.usecases.user.FindAllUsersUseCase;
import com.habitparty.application.usecases.user.FindUserByIdUseCase;
import com.habitparty.application.usecases.user.GetUserLayoutSummaryUseCase;
import com.habitparty.application.usecases.user.RecoverGlobalStreakUseCase;
import com.habitparty.application.usecases.user.ResetUserAccountUseCase;
import com.habitparty.application.usecases.user.UpdateProfilePhotoUseCase;
import com.habitparty.application.usecases.user.UpdateUserPasswordUseCase;
import com.habitparty.application.usecases.user.UpdateUserProfileCommand;
import com.habitparty.application.usecases.user.UpdateUserProfileUseCase;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.domain.enums.UserUiStyle;

class UserControllerTest {

  private UpdateUserProfileUseCase updateUserProfileUseCase;
  private UserController controller;
  private UUID userId;

  @BeforeEach
  void setUp() {
    updateUserProfileUseCase = mock(UpdateUserProfileUseCase.class);
    controller = new UserController(
        mock(CreateUserUseCase.class),
        mock(FindUserByIdUseCase.class),
        mock(FindAllUsersUseCase.class),
        mock(DeleteUserUseCase.class),
        mock(UpdateProfilePhotoUseCase.class),
        mock(UpdateUserPasswordUseCase.class),
        updateUserProfileUseCase,
        mock(RegenerateFriendCodeUseCase.class),
        mock(UpdatePrivacySettingsUseCase.class),
        mock(ResetUserAccountUseCase.class),
        mock(EffectiveStreakResolver.class),
        mock(GetUserLayoutSummaryUseCase.class),
        mock(RecoverGlobalStreakUseCase.class));

    userId = UUID.randomUUID();
  }

  private User createUser(UserUiStyle uiStyle) {
    User user = new User(
        userId,
        UserRole.USER,
        false,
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
        LocalDateTime.of(2026, 1, 1, 12, 0));
    user.setUiStyle(uiStyle);
    return user;
  }

  @Test
  @DisplayName("PATCH /users/ui-style deve atualizar o estilo visual e retornar UserResponseDTO")
  void updateUiStyleShouldReturnUpdatedUserDto() {
    User updated = createUser(UserUiStyle.COLORFUL);
    when(updateUserProfileUseCase.updateUiStyleWithEffectiveStreak(userId, UserUiStyle.COLORFUL))
        .thenReturn(new UserWithEffectiveStreak(updated, 0, null));

    ResponseEntity<UserResponseDTO> response = controller.updateUiStyle(
        new UpdateUserUiStyleDTO(UserUiStyle.COLORFUL),
        userId);

    assertEquals(200, response.getStatusCode().value());
    assertNotNull(response.getBody());
    assertEquals(UserUiStyle.COLORFUL, response.getBody().uiStyle());
    verify(updateUserProfileUseCase).updateUiStyleWithEffectiveStreak(userId, UserUiStyle.COLORFUL);
  }

  @Test
  @DisplayName("PUT /users deve encaminhar uiStyle opcional para UpdateUserProfileCommand")
  void updateProfileShouldForwardUiStyle() {
    User updated = createUser(UserUiStyle.COLORFUL);
    when(updateUserProfileUseCase.executeWithEffectiveStreak(eq(userId), any(UpdateUserProfileCommand.class)))
        .thenReturn(new UserWithEffectiveStreak(updated, 0, null));

    UpdateUserDTO dto = new UpdateUserDTO(
        null, null, null, null, null, null, null, null, null, null, null, null, null,
        UserUiStyle.COLORFUL);

    ResponseEntity<UserResponseDTO> response = controller.update(dto, userId);

    ArgumentCaptor<UpdateUserProfileCommand> commandCaptor =
        ArgumentCaptor.forClass(UpdateUserProfileCommand.class);
    verify(updateUserProfileUseCase).executeWithEffectiveStreak(eq(userId), commandCaptor.capture());
    assertEquals(UserUiStyle.COLORFUL, commandCaptor.getValue().uiStyle());
    assertEquals(200, response.getStatusCode().value());
    assertNotNull(response.getBody());
    assertEquals(UserUiStyle.COLORFUL, response.getBody().uiStyle());
  }
}
