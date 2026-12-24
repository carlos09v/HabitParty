package com.habitparty.application.usecases.auth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.habitparty.application.ports.RefreshTokenRepository;
import com.habitparty.application.ports.UserTokenRepository;

@DisplayName("CleanObsoleteTokensUseCase — Limpeza tolerante a falhas parciais")
class CleanObsoleteTokensUseCaseTest {

  private final RefreshTokenRepository refreshTokenRepo = mock(RefreshTokenRepository.class);
  private final UserTokenRepository userTokenRepo = mock(UserTokenRepository.class);
  private final Instant fixedNow = Instant.parse("2026-12-24T06:00:00Z");
  private final Clock clock = Clock.fixed(fixedNow, ZoneOffset.UTC);

  private final CleanObsoleteTokensUseCase useCase =
      new CleanObsoleteTokensUseCase(refreshTokenRepo, userTokenRepo, clock);

  @Test
  @DisplayName("Deve limpar ambos os repositórios com retenção de 1 mês e retornar true")
  void cleansBothRepositoriesWithOneMonthRetention() {
    boolean ok = useCase.execute();

    assertTrue(ok);
    verify(refreshTokenRepo).deleteObsoleteTokens(
        fixedNow, LocalDateTime.ofInstant(fixedNow, ZoneOffset.UTC).minusMonths(1));
    verify(userTokenRepo).deleteObsoleteTokens(fixedNow);
  }

  @Test
  @DisplayName("Falha em refresh tokens não deve impedir limpeza de user tokens e deve retornar false")
  void partialFailureStillRunsSecondCleanup() {
    doThrow(new RuntimeException("db glitch"))
        .when(refreshTokenRepo).deleteObsoleteTokens(any(), any());

    boolean ok = useCase.execute();

    assertFalse(ok);
    verify(userTokenRepo).deleteObsoleteTokens(fixedNow);
  }
}
