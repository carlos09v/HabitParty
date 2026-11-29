package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class DeleteRewardUseCaseTest {

  @Mock
  private RewardRepository rewardRepository;

  @Mock
  private TransactionHistoryRepository transactionHistoryRepository;

  private DeleteRewardUseCase useCase;
  private UUID userId;
  private UUID rewardId;

  @BeforeEach
  void setUp() {
    useCase = new DeleteRewardUseCase(rewardRepository, transactionHistoryRepository);
    userId = UUID.randomUUID();
    rewardId = UUID.randomUUID();
  }

  @Test
  @DisplayName("Compromisso rígido Hardcore: deve bloquear exclusão de dívida em Modo Hardcore")
  void shouldBlockDeletingHardcoreDebt() {
    Reward hardcoreDebt = new Reward(
        rewardId,
        userId,
        "Dívida Hardcore",
        new BigDecimal("15.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        null,
        RewardCategory.DEBT,
        30,
        RewardPackageLevel.NONE,
        null,
        DebtReferenceProfile.ENTERTAINMENT,
        LocalDate.of(2026, 11, 20),
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        true);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(hardcoreDebt));

    assertThrows(DomainValidationException.class, () -> useCase.execute(rewardId, userId, true));
    verify(rewardRepository, never()).deleteById(any());
    verify(transactionHistoryRepository, never()).deleteAllByReferenceIdAndUserId(any(), any());
  }

  @Test
  @DisplayName("Dívida comum (não Hardcore) deve continuar podendo ser excluída normalmente")
  void shouldAllowDeletingNonHardcoreDebt() {
    Reward regularDebt = new Reward(
        rewardId,
        userId,
        "Dívida Normal",
        new BigDecimal("15.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "tv",
        null,
        RewardCategory.DEBT,
        30,
        RewardPackageLevel.NONE,
        null,
        DebtReferenceProfile.ENTERTAINMENT,
        LocalDate.of(2026, 11, 20),
        new BigDecimal("0.0500"),
        new BigDecimal("0.5000"),
        1,
        false);

    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(regularDebt));

    useCase.execute(rewardId, userId, false);
    verify(rewardRepository).deleteById(rewardId);
  }
}
