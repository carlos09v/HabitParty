package com.habitparty.application.usecases.user;

import java.time.Clock;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;

import com.habitparty.application.ports.PasswordHasherPort;
import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.auth.AuthSessionIssuer;
import com.habitparty.application.usecases.auth.SendEmailVerificationUseCase;
import com.habitparty.core.domain.entities.AuthTokens;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.auth.DisposableEmailValidator;
import com.habitparty.core.exceptions.DomainValidationException;

@Service
public class CreateUserUseCase {
  private static final Logger log = LoggerFactory.getLogger(CreateUserUseCase.class);

  public record CreatedUserSession(User user, AuthTokens tokens) {}

  private final UserRepository port;
  private final PasswordHasherPort passwordHasher;
  private final SendEmailVerificationUseCase sendEmailVerificationUseCase;
  private final TokenPort tokenPort;
  private final RefreshTokenRepository refreshTokenRepository;
  private final Clock clock;

  public CreateUserUseCase(UserRepository port, PasswordHasherPort passwordHasher) {
    this(port, passwordHasher, null, null, null, Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE)));
  }

  public CreateUserUseCase(
      UserRepository port,
      PasswordHasherPort passwordHasher,
      SendEmailVerificationUseCase sendEmailVerificationUseCase) {
    this(port, passwordHasher, sendEmailVerificationUseCase, null, null, Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE)));
  }

  public CreateUserUseCase(
      UserRepository port,
      PasswordHasherPort passwordHasher,
      SendEmailVerificationUseCase sendEmailVerificationUseCase,
      Clock clock) {
    this(port, passwordHasher, sendEmailVerificationUseCase, null, null, clock);
  }

  @Autowired
  public CreateUserUseCase(
      UserRepository port,
      PasswordHasherPort passwordHasher,
      @Nullable SendEmailVerificationUseCase sendEmailVerificationUseCase,
      @Nullable TokenPort tokenPort,
      @Nullable RefreshTokenRepository refreshTokenRepository,
      @Nullable Clock clock) {
    this.port = port;
    this.passwordHasher = passwordHasher;
    this.sendEmailVerificationUseCase = sendEmailVerificationUseCase;
    this.tokenPort = tokenPort;
    this.refreshTokenRepository = refreshTokenRepository;
    this.clock = clock != null ? clock : Clock.system(ZoneId.of(User.DEFAULT_TIMEZONE));
  }

  public CreatedUserSession executeWithSession(CreateUserCommand command) {
    User savedUser = execute(command);
    AuthTokens tokens = null;
    if (tokenPort != null && refreshTokenRepository != null) {
      try {
        tokens = AuthSessionIssuer.issueSession(savedUser, tokenPort, refreshTokenRepository);
      } catch (Exception e) {
        log.warn("[CreateUserUseCase] Usuário {} criado, mas falhou ao emitir sessão inicial: {}",
            savedUser.getId(), e.getMessage());
      }
    }
    return new CreatedUserSession(savedUser, tokens);
  }

  public User execute(CreateUserCommand command) {
    ZoneId userZone = (command.timezone() != null && !command.timezone().isBlank())
        ? User.parseValidZoneId(command.timezone())
        : clock.getZone();
    LocalDate userToday = LocalDate.now(clock.withZone(userZone));

    if (command.birthDate() == null) {
      throw new DomainValidationException("A data de nascimento é obrigatória.");
    }
    if (command.birthDate().isAfter(userToday)) {
      throw new DomainValidationException("A data de nascimento deve estar no passado.");
    }
    int age = Period.between(command.birthDate(), userToday).getYears();
    if (age < 12) {
      throw new DomainValidationException("Você deve ter no mínimo 12 anos para criar uma conta.");
    }
    if (age > 120) {
      throw new DomainValidationException("Data de nascimento inválida.");
    }

    // Valida e bloqueia domínios de e-mails temporários/descartáveis (Anti-Bot)
    DisposableEmailValidator.validate(command.email());

    // 1. Gera o hash da senha
    String hashedPassword = passwordHasher.encode(command.password());

    // 2. Cria o usuário no cadastro comum com emailVerified = false
    User newUser = User.createNew(
        command.fullName(),
        command.username(),
        command.email(),
        hashedPassword,
        true,
        false, // emailVerified = false até confirmar no link enviado por e-mail
        command.birthDate(),
        null,
        command.gender(),
        userZone.getId(),
        clock);

    // 3. Salva no banco
    User savedUser = port.save(newUser);

    // 4. Dispara o e-mail de confirmação pós-cadastro
    if (sendEmailVerificationUseCase != null) {
      try {
        sendEmailVerificationUseCase.executeForUser(savedUser);
      } catch (Exception e) {
        log.error("[CreateUserUseCase] Falha ao enviar e-mail de verificação inicial para {}: {}",
            savedUser.getEmail(), e.getMessage());
      }
    }

    return savedUser;
  }
}
