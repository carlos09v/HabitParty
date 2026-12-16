package com.habitparty.application.usecases.reward;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.UserGender;
import com.habitparty.core.domain.enums.UserRole;
import com.habitparty.core.exceptions.DomainValidationException;

@ExtendWith(MockitoExtension.class)
class SetRewardGoalUseCaseTest {

  @Mock
  private RewardRepository rewardRepository;

  @Mock
  private UserRepository userRepository;

  @InjectMocks
  private SetRewardGoalUseCase useCase;

  private UUID userId;
  private UUID rewardId;
  private User user;

  @BeforeEach
  void setUp() {
    userId = UUID.randomUUID();
    rewardId = UUID.randomUUID();
    user = new User(
        userId,
        UserRole.USER,
        false,
        "Hero Test",
        "herotest",
        "hero@habitparty.com",
        "hashed_pwd",
        new BigDecimal("100.00"),
        new BigDecimal("100.00"),
        LocalDate.of(1995, 1, 1),
        null,
        UserGender.MALE,
        0,
        0,
        0,
        LocalDateTime.now());
  }

  @Test
  @DisplayName("Deve limpar meta anterior antes de salvar a nova meta do usuário")
  void shouldClearPreviousGoalBeforeSavingNewGoal() {
    Reward reward = new Reward(
        rewardId,
        userId,
        "Anime (Épico)",
        new BigDecimal("48.00"),
        List.of(),
        RewardType.TIME_BASED,
        0,
        "tv",
        null,
        RewardCategory.ENTERTAINMENT,
        180,
        RewardPackageLevel.EPIC);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(reward));
    when(rewardRepository.save(any(Reward.class))).thenAnswer(inv -> inv.getArgument(0));

    Reward saved = useCase.setGoal(rewardId, userId);

    assertTrue(saved.isGoal());
    InOrder order = inOrder(userRepository, rewardRepository);
    order.verify(userRepository).findByIdForUpdate(userId);
    order.verify(rewardRepository).findById(rewardId);
    order.verify(rewardRepository).clearGoalByUserId(userId);
    order.verify(rewardRepository).save(reward);
  }

  @Test
  @DisplayName("Deve rejeitar dívida como meta sem limpar a meta atual")
  void shouldRejectDebtAsGoalWithoutClearingExistingGoal() {
    Reward debt = new Reward(
        rewardId,
        userId,
        "Dívida teste",
        new BigDecimal("12.00"),
        List.of(),
        RewardType.SINGLE_USE,
        0,
        "receipt",
        null,
        RewardCategory.DEBT,
        null,
        RewardPackageLevel.NONE);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(debt));

    assertThrows(DomainValidationException.class, () -> useCase.setGoal(rewardId, userId));
    assertFalse(debt.isGoal());
    verify(rewardRepository, never()).clearGoalByUserId(any());
    verify(rewardRepository, never()).save(any());
  }

  @Test
  @DisplayName("Deve remover meta ativa do usuário sob lock")
  void shouldClearGoalUnderUserLock() {
    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));

    useCase.clearGoal(userId);

    verify(userRepository).findByIdForUpdate(userId);
    verify(rewardRepository).clearGoalByUserId(userId);
  }

  @Test
  @DisplayName("Não deve executar UPDATEs quando a recompensa já é a meta ativa")
  void shouldReturnImmediatelyWhenRewardIsAlreadyGoal() {
    Reward reward = new Reward(
        rewardId,
        userId,
        "Anime (Épico)",
        new BigDecimal("48.00"),
        List.of(),
        RewardType.TIME_BASED,
        0,
        "tv",
        null,
        RewardCategory.ENTERTAINMENT,
        180,
        RewardPackageLevel.EPIC,
        null, null, null, null, null, null, false, null, null, null, null, true);

    when(userRepository.findByIdForUpdate(userId)).thenReturn(Optional.of(user));
    when(rewardRepository.findById(rewardId)).thenReturn(Optional.of(reward));

    Reward saved = useCase.setGoal(rewardId, userId);

    assertTrue(saved.isGoal());
    verify(rewardRepository, never()).clearGoalByUserId(any());
    verify(rewardRepository, never()).save(any());
  }
}
