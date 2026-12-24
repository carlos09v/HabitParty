package com.habitparty.application.usecases.auth;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.application.ports.EmailDispatchLogRepository;
import com.habitparty.application.ports.EmailSenderPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.UserTokenRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.support.UserTestBuilder;

@DisplayName("RequestPasswordResetUseCase — Recuperação de senha sem enumeração")
class RequestPasswordResetUseCaseTest {

  private final UserRepository userRepository = mock(UserRepository.class);
  private final UserTokenRepository tokenRepository = mock(UserTokenRepository.class);
  private final EmailSenderPort emailSender = mock(EmailSenderPort.class);
  private final EmailDispatchLogRepository emailLogPort = mock(EmailDispatchLogRepository.class);

  private final RequestPasswordResetUseCase useCase = new RequestPasswordResetUseCase(
      userRepository, tokenRepository, emailSender, emailLogPort, "https://app.habitparty.com/");

  @Test
  @DisplayName("Deve ignorar silenciosamente e-mail vazio ou inexistente")
  void ignoresBlankOrUnknownEmail() {
    when(userRepository.findByEmail("ghost@habitparty.com")).thenReturn(Optional.empty());

    useCase.execute("   ");
    useCase.execute(null);
    useCase.execute("ghost@habitparty.com");

    verify(tokenRepository, never()).save(any());
    verify(emailSender, never()).sendPasswordResetEmail(any(), any());
  }

  @Test
  @DisplayName("Deve emitir token com hash e enviar link com URL normalizada (sem barra dupla)")
  void issuesHashedTokenAndSendsNormalizedResetLink() {
    User user = UserTestBuilder.aUser().withId(UUID.randomUUID()).withEmail("hero@habitparty.com").build();
    when(userRepository.findByEmail("hero@habitparty.com")).thenReturn(Optional.of(user));
    when(tokenRepository.save(any(UserToken.class))).thenAnswer(inv -> inv.getArgument(0));

    useCase.execute("  HERO@habitparty.com ");

    verify(tokenRepository).save(any(UserToken.class));
    verify(emailSender).sendPasswordResetEmail(
        eq("hero@habitparty.com"),
        contains("https://app.habitparty.com/reset-password?token="));
  }
}
