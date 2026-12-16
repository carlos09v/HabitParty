package com.habitparty.application.usecases.reward;

import java.time.Clock;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.RewardQueueItemRepository;
import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardGrouping;
import com.habitparty.core.domain.entities.reward.RewardQueueItem;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional
public class UpdateRewardUseCase {
  private final RewardRepository port;
  private final UserRepository userPort;
  private final Clock clock;
  private RewardQueueItemRepository queuePort;
  private InventoryItemRepository inventoryItemPort;

  @Autowired
  public UpdateRewardUseCase(RewardRepository port, UserRepository userPort, Clock clock) {
    this.port = port;
    this.userPort = userPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  @Autowired(required = false)
  public void setQueuePort(RewardQueueItemRepository queuePort) {
    this.queuePort = queuePort;
  }

  @Autowired(required = false)
  public void setInventoryItemPort(InventoryItemRepository inventoryItemPort) {
    this.inventoryItemPort = inventoryItemPort;
  }

  public UpdateRewardUseCase(RewardRepository port, UserRepository userPort) {
    this(port, userPort, Clock.systemUTC());
  }

  public Reward execute(UUID rewardId, UpdateRewardCommand command, UUID userIdLogado) {
    // Lock canônico User -> Reward serializa edições com SetRewardGoalUseCase/RedeemRewardUseCase
    // evitando violação de uq_rewards_user_goal ou lost update em is_goal.
    User user = userPort.findByIdForUpdate(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));

    List<Reward> userRewards = port.findAllByUserId(userIdLogado);
    Reward reward = userRewards.stream()
        .filter(r -> r.getId().equals(rewardId))
        .findFirst()
        .orElseGet(() -> {
          Reward other = port.findById(rewardId)
              .orElseThrow(() -> new ResourceNotFoundException("Recompensa não encontrada!"));
          other.validateOwnership(userIdLogado);
          return other;
        });

    int previousGroupCount = RewardGrouping.countRegularDistinctGroups(userRewards);
    int previousDebtCount = RewardGrouping.countActiveDebts(userRewards);
    String previousGroupKey = RewardGrouping.groupKey(reward);
    boolean previouslySupportedQueue = RewardQueueItem.supportsQueue(reward);
    RewardPackageLevel previousPackageLevel = reward.getPackageLevel().orElse(RewardPackageLevel.NONE);

    reward.updateDetails(
        command.name(), command.description(), command.price(), command.icon(),
        command.category(), command.tags(), command.type(),
        command.packageLevel(), command.baseDurationMinutes(),
        command.lootItems(), command.debtReferenceProfile(),
        command.hardcoreModeEnabled(), user.resolveLocalDate(clock));

    int newGroupCount = RewardGrouping.countRegularDistinctGroups(userRewards);
    int newDebtCount = RewardGrouping.countActiveDebts(userRewards);
    RewardLimitValidator.assertNewDebtWithinLimit(previousDebtCount, newDebtCount);
    RewardLimitValidator.assertRewardCardQuotaForUpdate(user.isPremium(), previousGroupCount, newGroupCount);

    String newGroupKey = RewardGrouping.groupKey(reward);
    RewardCategory updatedCategory = reward.getCategory().orElse(RewardCategory.NONE);
    RewardPackageLevel updatedPackageLevel = reward.getPackageLevel().orElse(RewardPackageLevel.NONE);
    if (RewardGrouping.isGroupable(reward.getType(), updatedCategory)) {
      if (!newGroupKey.equals(previousGroupKey)) {
        RewardLimitValidator.assertGroupVariantLimit(RewardGrouping.countGroupVariants(userRewards, newGroupKey));
      }
      if (!newGroupKey.equals(previousGroupKey) || updatedPackageLevel != previousPackageLevel) {
        RewardLimitValidator.assertNoConflictingPackageTier(
            userRewards,
            newGroupKey,
            updatedPackageLevel,
            reward.getId(),
            "Este card já possui um pacote de nível %s. Escolha outro nível.");
      }
    }

    Reward saved = port.save(reward);

    if (queuePort != null && previouslySupportedQueue) {
      boolean nowSupportsQueue = RewardQueueItem.supportsQueue(saved);
      boolean groupChanged = !Objects.equals(previousGroupKey, newGroupKey);
      if (!nowSupportsQueue || groupChanged) {
        Reward survivingOldSibling = userRewards.stream()
            .filter(r -> !Objects.equals(r.getId(), saved.getId())
                && RewardQueueItem.supportsQueue(r)
                && Objects.equals(RewardGrouping.groupKey(r), previousGroupKey))
            .findFirst()
            .orElse(null);
        if (survivingOldSibling != null) {
          queuePort.reassignRewardIds(userIdLogado, List.of(saved.getId()), survivingOldSibling.getId());
        } else if (!nowSupportsQueue) {
          int deletedQueueCount = queuePort.deleteAllAndCountByUserIdAndRewardIds(
              userIdLogado, List.of(saved.getId()));
          if (deletedQueueCount > 0 && inventoryItemPort != null) {
            inventoryItemPort.clearQueueItemForActiveItemsByRewardIds(
                userIdLogado, List.of(saved.getId()));
          }
        } else if (!RewardQueueItem.supportsTrackTime(saved)) {
          queuePort.disableTrackTimeByUserIdAndRewardIds(userIdLogado, List.of(saved.getId()));
        }
      } else if (!RewardQueueItem.supportsTrackTime(saved)) {
        queuePort.disableTrackTimeByUserIdAndRewardIds(userIdLogado, List.of(saved.getId()));
      }
    }

    return saved;
  }
}
