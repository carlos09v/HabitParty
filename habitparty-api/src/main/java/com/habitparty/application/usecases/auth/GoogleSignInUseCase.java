package com.habitparty.application.usecases.auth;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.habitparty.application.ports.OAuthIdentityProviderPort;
import com.habitparty.application.ports.PasswordHasherPort;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserAuthStatePort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.auth.OAuthUserProfile;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.exceptions.DomainValidationException;

@Service
public class GoogleSignInUseCase {
  private final UserRepository userRepository;
  private final PasswordHasherPort passwordHasher;
  private final TokenPort tokenPort;
  private final RefreshTokenRepository refreshTokenRepository;
  private final OAuthIdentityProviderPort oAuthIdentityProviderPort;
  private final Clock clock;
  private UserAuthStatePort userAuthStatePort;
  private TransactionOperations transactionOperations;

  @Autowired(required = false)
  public void setUserAuthStatePort(@Nullable UserAuthStatePort userAuthStatePort) {
    this.userAuthStatePort = userAuthStatePort;
  }

  @Autowired(required = false)
  public void setTransactionManager(@Nullable PlatformTransactionManager transactionManager) {
    this.transactionOperations = transactionManager != null
        ? new TransactionTemplate(transactionManager)
        : null;
  }

  public GoogleSignInUseCase(
      UserRepository userRepository,
      PasswordHasherPort passwordHasher,
      TokenPort tokenPort,
      RefreshTokenRepository refreshTokenRepository,
      OAuthIdentityProviderPort oAuthIdentityProviderPort) {
    this(
        userRepository,
        passwordHasher,
        tokenPort,
        refreshTokenRepository,
        oAuthIdentityProviderPort,
        Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE)));
  }

  @Autowired
  public GoogleSignInUseCase(
      UserRepository userRepository,
      PasswordHasherPort passwordHasher,
      TokenPort tokenPort,
      RefreshTokenRepository refreshTokenRepository,
      OAuthIdentityProviderPort oAuthIdentityProviderPort,
      Clock clock) {
    this.userRepository = userRepository;
    this.passwordHasher = passwordHasher;
    this.tokenPort = tokenPort;
    this.refreshTokenRepository = refreshTokenRepository;
    this.oAuthIdentityProviderPort = oAuthIdentityProviderPort;
    this.clock = clock != null ? clock : Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE));
  }

  public AuthTokens execute(String code) {
    return execute(code, null);
  }

  public AuthTokens execute(String code, String timezone) {
    // 1. Obtém as informações do perfil do usuário via porta de identidade OAuth
    OAuthUserProfile profile = oAuthIdentityProviderPort.fetchUserProfile(code);

    if (profile.email() == null || profile.email().isBlank()) {
      throw new DomainValidationException("Não foi possível obter o e-mail da sua conta Google.");
    }

    String emailNormalized = profile.email().trim().toLowerCase(Locale.ROOT);

    // 2 & 3. Operações de banco atômicas fora do I/O externo do Google OAuth
    return executeInTransaction(() -> {
      User user = userRepository.findByEmail(emailNormalized)
          .map(existing -> {
            User locked = existing.getId() != null
                ? userRepository.findByIdForUpdate(existing.getId()).orElse(existing)
                : existing;
            boolean needsSave = false;
            boolean revokedOldSessions = false;
            if (!locked.isEmailVerified()) {
              // Anti-pre-hijacking: uma conta previamente cadastrada sem verificação de e-mail pode ter sido
              // criada por um atacante com senha própria; ao autenticar via Google verificado, invalidamos
              // a senha local não verificada, incrementamos tokenVersion e revogamos eventuais sessões antigas.
              locked.verifyEmail();
              locked.updatePassword(passwordHasher.encode(UUID.randomUUID().toString()));
              locked.setHasPassword(false);
              locked.incrementTokenVersion();
              refreshTokenRepository.revokeAllByUserId(locked.getId());
              needsSave = true;
              revokedOldSessions = true;
            }
            // Limpa data de nascimento fictícia legada (2000-01-01) para permitir preenchimento pelo usuário
            if (LocalDate.of(2000, 1, 1).equals(locked.getBirthDate())) {
              locked.setBirthDate(null);
              needsSave = true;
            }
            User result = needsSave ? userRepository.save(locked) : locked;
            if (revokedOldSessions) {
              evictAuthStateAfterCommit(locked.getId());
            }
            return result;
          })
          .orElseGet(() -> createGoogleUser(profile, emailNormalized, timezone));

      return AuthSessionIssuer.issueSession(user, tokenPort, refreshTokenRepository);
    });
  }

  private AuthTokens executeInTransaction(java.util.function.Supplier<AuthTokens> action) {
    if (transactionOperations == null) {
      return action.get();
    }
    return transactionOperations.execute(status -> action.get());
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

  private User createGoogleUser(OAuthUserProfile profile, String emailNormalized, String timezone) {
    String baseUsername = emailNormalized.split("@")[0].replaceAll("[^a-z0-9_]", "");
    if (baseUsername.isBlank()) {
      baseUsername = "user";
    }
    if (baseUsername.length() > 20) {
      baseUsername = baseUsername.substring(0, 20);
    }

    String uniqueUsername = baseUsername;
    int counter = 1;
    while (userRepository.findByUsername(uniqueUsername).isPresent()) {
      uniqueUsername = baseUsername + "_" + counter++;
    }

    String fullName = (profile.name() != null && !profile.name().isBlank())
        ? profile.name().trim()
        : uniqueUsername;

    User newUser = User.createNew(
        fullName,
        uniqueUsername,
        emailNormalized,
        passwordHasher.encode(UUID.randomUUID().toString()),
        false,
        true, // Conta Google já tem e-mail verificado pelo provedor OAuth
        null,
        profile.picture(),
        UserGender.PREFER_NOT_TO_SAY,
        timezone,
        clock);

    return userRepository.save(newUser);
  }
}
