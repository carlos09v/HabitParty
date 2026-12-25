package com.habitparty.application.usecases.auth;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.PasswordHasherPort;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.exceptions.DomainValidationException;

@Service
public class SignInUseCase {
  private final UserRepository userRepository;
  private final PasswordHasherPort passwordHasher;
  private final TokenPort tokenPort;
  private final RefreshTokenRepository refreshTokenRepository;
  private TransactionOperations transactionOperations;

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  public SignInUseCase(UserRepository userRepository, PasswordHasherPort passwordHasher, TokenPort tokenPort,
      RefreshTokenRepository refreshTokenRepository) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.tokenPort = tokenPort;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  public AuthTokens execute(String email, String rawPassword) {
    String normalizedEmail = email != null ? email.trim().toLowerCase() : "";
    User user = userRepository.findByEmail(normalizedEmail)
        .orElseThrow(() -> new DomainValidationException("E-mail ou senha incorretos."));

    // Valida BCrypt fora da transação para não prender conexão HikariCP durante CPU-bound hashing.
    if (!passwordHasher.matches(rawPassword, user.getPassword())) {
      throw new DomainValidationException("E-mail ou senha incorretos.");
    }

    return executeInTransaction(() -> {
      User lockedUser = user.getId() != null
          ? userRepository.findByIdForUpdate(user.getId()).orElse(user)
          : user;
      return AuthSessionIssuer.issueSession(lockedUser, tokenPort, refreshTokenRepository);
    });
  }

  private AuthTokens executeInTransaction(java.util.function.Supplier<AuthTokens> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
  }
}
