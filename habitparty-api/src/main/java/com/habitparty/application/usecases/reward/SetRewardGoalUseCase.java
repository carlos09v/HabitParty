package com.habitparty.application.usecases.reward;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class SetRewardGoalUseCase {
  private final RewardRepository rewardRepository;
  private final UserRepository userRepository;

  public SetRewardGoalUseCase(RewardRepository rewardRepository, UserRepository userRepository) {
    this.rewardRepository = rewardRepository;
    this.userRepository = userRepository;
  }

  @Transactional
  public Reward setGoal(UUID rewardId, UUID userIdLogado) {
    userRepository.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));

    Reward reward = rewardRepository.findById(rewardId)
        .orElseThrow(() -> new ResourceNotFoundException("Recompensa não encontrada."));
    reward.validateOwnership(userIdLogado);
    if (reward.isGoal()) {
      return reward;
    }
    reward.markAsGoal();

    rewardRepository.clearGoalByUserId(userIdLogado);
    return rewardRepository.save(reward);
  }

  @Transactional
  public void clearGoal(UUID userIdLogado) {
    userRepository.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado."));
    rewardRepository.clearGoalByUserId(userIdLogado);
  }
}
