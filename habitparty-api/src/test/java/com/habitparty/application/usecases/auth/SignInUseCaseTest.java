package com.habitparty.application.usecases.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.inOrder;

import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.SimpleTransactionStatus;

import com.habitparty.application.ports.PasswordHasherPort;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.RefreshToken;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.support.UserTestBuilder;

@DisplayName("SignInUseCase — Autenticação por e-mail/senha")
class SignInUseCaseTest {

  private final UserRepository userRepository = mock(UserRepository.class);
  private final PasswordHasherPort passwordHasher = mock(PasswordHasherPort.class);
  private final TokenPort tokenPort = mock(TokenPort.class);
  private final RefreshTokenRepository refreshTokenRepository = mock(RefreshTokenRepository.class);

  private final SignInUseCase useCase = new SignInUseCase(
      userRepository, passwordHasher, tokenPort, refreshTokenRepository);

  @Test
  @DisplayName("Deve normalizar e-mail (trim + lowercase), validar senha e emitir tokens")
  void signInSuccessNormalizesEmailAndIssuesSession() {
    User user = UserTestBuilder.aUser().withId(UUID.randomUUID()).withEmail("hero@habitparty.com").build();
    when(userRepository.findByEmail("hero@habitparty.com")).thenReturn(Optional.of(user));
    when(passwordHasher.matches("Secret#123", user.getPassword())).thenReturn(true);
    when(tokenPort.generateToken(user)).thenReturn("jwt-access-token");
    when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

    AuthTokens tokens = useCase.execute("  HERO@HabitParty.com  ", "Secret#123");

    assertEquals("jwt-access-token", tokens.accessToken());
    assertNotNull(tokens.refreshToken());
    verify(refreshTokenRepository).save(any(RefreshToken.class));
  }

  @Test
  @DisplayName("Deve rejeitar usuário inexistente com mensagem genérica")
  void signInRejectsUnknownEmail() {
    when(userRepository.findByEmail("missing@habitparty.com")).thenReturn(Optional.empty());

    DomainValidationException ex = assertThrows(
        DomainValidationException.class,
        () -> useCase.execute("missing@habitparty.com", "any"));
    assertEquals("E-mail ou senha incorretos.", ex.getMessage());
    verify(passwordHasher, never()).matches(any(), any());
    verify(tokenPort, never()).generateToken(any());
  }

  @Test
  @DisplayName("Deve rejeitar senha incorreta com a mesma mensagem genérica")
  void signInRejectsWrongPassword() {
    User user = UserTestBuilder.aUser().withId(UUID.randomUUID()).withEmail("hero@habitparty.com").build();
    when(userRepository.findByEmail("hero@habitparty.com")).thenReturn(Optional.of(user));
    when(passwordHasher.matches("wrong", user.getPassword())).thenReturn(false);

    DomainValidationException ex = assertThrows(
        DomainValidationException.class,
        () -> useCase.execute("hero@habitparty.com", "wrong"));
    assertEquals("E-mail ou senha incorretos.", ex.getMessage());
    verify(tokenPort, never()).generateToken(any());
    verify(refreshTokenRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve validar senha fora da transação e emitir sessão em transação atômica com lock do usuário")
  void signInIssuesSessionInsideTransactionWithUserLock() {
    User user = UserTestBuilder.aUser().withId(UUID.randomUUID()).withEmail("hero@habitparty.com").build();
    PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
    SimpleTransactionStatus status = new SimpleTransactionStatus();
    when(txManager.getTransaction(any(TransactionDefinition.class))).thenReturn(status);
    when(userRepository.findByEmail("hero@habitparty.com")).thenReturn(Optional.of(user));
    when(userRepository.findByIdForUpdate(user.getId())).thenReturn(Optional.of(user));
    when(passwordHasher.matches("Secret#123", user.getPassword())).thenReturn(true);
    when(tokenPort.generateToken(user)).thenReturn("jwt-tx");
    when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(inv -> inv.getArgument(0));

    useCase.setTransactionManager(txManager);
    AuthTokens tokens = useCase.execute("hero@habitparty.com", "Secret#123");

    assertEquals("jwt-tx", tokens.accessToken());
    InOrder order = inOrder(passwordHasher, txManager, userRepository, refreshTokenRepository);
    order.verify(passwordHasher).matches("Secret#123", user.getPassword());
    order.verify(txManager).getTransaction(any(TransactionDefinition.class));
    order.verify(userRepository).findByIdForUpdate(user.getId());
    order.verify(refreshTokenRepository).save(any(RefreshToken.class));
    order.verify(txManager).commit(status);
  }
}
