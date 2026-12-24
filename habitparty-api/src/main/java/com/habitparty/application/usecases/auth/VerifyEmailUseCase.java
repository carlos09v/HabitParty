package com.habitparty.application.usecases.auth;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.ports.UserTokenRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.UserToken;
import com.habitparty.core.domain.enums.UserTokenType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class VerifyEmailUseCase {
  private final UserTokenRepository tokenRepository;
  private final UserRepository userRepository;

  public VerifyEmailUseCase(
      UserTokenRepository tokenRepository,
      UserRepository userRepository) {
    this.tokenRepository = tokenRepository;
    this.userRepository = userRepository;
  }

  @Transactional
  public void execute(String rawToken) {
    if (rawToken == null || rawToken.isBlank()) {
      throw new DomainValidationException("Token de verificação ausente ou inválido.");
    }

    UserToken token = tokenRepository.findByTokenAndTypeForUpdate(rawToken.trim(), UserTokenType.EMAIL_VERIFICATION)
        .orElseThrow(() -> new DomainValidationException("Link de verificação inválido ou expirado."));

    if (token.isExpired() || token.isUsed()) {
      throw new DomainValidationException("Link de verificação inválido ou expirado.");
    }

    User user = userRepository.findByIdForUpdate(token.getUserId())
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    user.verifyEmail();
    userRepository.save(user);

    token.markAsUsed();
    tokenRepository.save(token);
  }
}
