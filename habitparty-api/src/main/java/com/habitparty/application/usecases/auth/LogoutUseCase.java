package com.habitparty.application.usecases.auth;

import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.TokenPort;
import com.habitparty.core.exceptions.DomainValidationException;

@Service
@Transactional
public class LogoutUseCase {
  private final RefreshTokenRepository refreshTokenRepository;
  private final TokenPort tokenPort;

  public LogoutUseCase(RefreshTokenRepository refreshTokenRepository) {
    this(refreshTokenRepository, null);
  }

  @Autowired
  public LogoutUseCase(
      RefreshTokenRepository refreshTokenRepository,
      @Nullable TokenPort tokenPort) {
    this.refreshTokenRepository = refreshTokenRepository;
    this.tokenPort = tokenPort;
  }

  public void execute(String refreshToken, @Nullable UUID userIdLogado) {
    execute(refreshToken, userIdLogado, null);
  }

  /**
   * Revoga a família do refresh token. Quando o chamador também envia um JWT válido
   * ({@code userIdLogado != null}), valida a posse antes de revogar e adiciona o {@code jti}
   * do access token atual à denylist para revogação imediata da sessão sem derrubar outros dispositivos.
   */
  public void execute(
      String refreshToken,
      @Nullable UUID userIdLogado,
      @Nullable String accessToken) {
    refreshTokenRepository.findByToken(refreshToken).ifPresent(tokenDomain -> {
      if (userIdLogado != null && !tokenDomain.getUserId().equals(userIdLogado)) {
        throw new DomainValidationException("Você não tem permissão para revogar este token.");
      }
      if (tokenDomain.getFamilyId() != null) {
        refreshTokenRepository.revokeAllByFamilyId(tokenDomain.getFamilyId());
      } else {
        tokenDomain.revoke();
        refreshTokenRepository.save(tokenDomain);
      }
    });

    if (userIdLogado != null && tokenPort != null && accessToken != null && !accessToken.isBlank()) {
      tokenPort.revokeToken(accessToken);
    }
  }
}
