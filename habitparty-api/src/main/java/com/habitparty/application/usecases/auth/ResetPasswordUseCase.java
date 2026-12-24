package com.habitparty.application.usecases.auth;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.habitparty.application.ports.PasswordHasherPort;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.UserAuthStatePort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.UserTokenRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.domain.enums.UserTokenType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class ResetPasswordUseCase {
  private final UserTokenRepository tokenRepository;
  private final UserRepository userRepository;
  private final PasswordHasherPort passwordHasher;
  private final RefreshTokenRepository refreshTokenRepository;
  private UserAuthStatePort userAuthStatePort;

  @Autowired(required = false)
  public void setUserAuthStatePort(@Nullable UserAuthStatePort userAuthStatePort) {
    this.userAuthStatePort = userAuthStatePort;
  }

  public ResetPasswordUseCase(
      UserTokenRepository tokenRepository,
      UserRepository userRepository,
      PasswordHasherPort passwordHasher) {
    this(tokenRepository, userRepository, passwordHasher, null);
  }

  @Autowired
  public ResetPasswordUseCase(
      UserTokenRepository tokenRepository,
      UserRepository userRepository,
      PasswordHasherPort passwordHasher,
      @Nullable RefreshTokenRepository refreshTokenRepository) {
    this.tokenRepository = tokenRepository;
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  @Transactional
  public void execute(String rawToken, String rawPassword) {
    if (rawToken == null || rawToken.isBlank()) {
      throw new DomainValidationException("Token de recuperação inválido ou expirado.");
    }

    UserToken token = tokenRepository.findByTokenAndTypeForUpdate(rawToken.trim(), UserTokenType.PASSWORD_RESET)
        .orElseThrow(() -> new DomainValidationException("Token de recuperação inválido ou expirado."));

    if (!token.isValid()) {
      throw new DomainValidationException("Token de recuperação inválido ou expirado.");
    }

    if (rawPassword == null || rawPassword.length() < 8 || !rawPassword.matches(".*[A-Z].*") || !rawPassword.matches(".*[@$!%*?&#].*")) {
      throw new DomainValidationException("A nova senha deve conter pelo menos uma letra maiúscula e um caractere especial (@$!%*?&#).");
    }

    User user = userRepository.findByIdForUpdate(token.getUserId())
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    String newHashedPassword = passwordHasher.encode(rawPassword);
    user.updatePassword(newHashedPassword);
    user.incrementTokenVersion();
    // Se o usuário redefiniu a senha clicando em um link enviado ao seu e-mail, confirma também a posse do e-mail
    user.verifyEmail();
    userRepository.save(user);

    token.markAsUsed();
    tokenRepository.save(token);

    // Revoga todas as sessões ativas para encerrar eventuais acessos comprometidos
    if (refreshTokenRepository != null) {
      refreshTokenRepository.revokeAllByUserId(user.getId());
    }
    evictAuthStateAfterCommit(user.getId());
  }

  private void evictAuthStateAfterCommit(UUID userId) {
    if (userAuthStatePort == null || userId == null) {
      return;
    }
    if (TransactionSynchronizationManager.isActualTransactionActive()
        && TransactionSynchronizationManager.isSynchronizationActive()) {
      TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
        @Override
        public void afterCommit() {
          userAuthStatePort.evict(userId);
        }
      });
    } else {
      userAuthStatePort.evict(userId);
    }
  }
}
