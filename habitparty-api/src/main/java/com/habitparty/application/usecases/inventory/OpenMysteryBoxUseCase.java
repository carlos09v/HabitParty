package com.habitparty.application.usecases.inventory;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.ArtifactRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.TransactionHistoryRepository;
import com.habitparty.application.ports.UserArtifactRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.application.usecases.achievement.EvaluateUserAchievementsUseCase;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.TransactionHistory;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.achievement.Artifact;
import com.habitparty.core.domain.entities.achievement.UserArtifact;
import com.habitparty.core.domain.entities.reward.MysteryBoxArtifactDropTable;
import com.habitparty.core.domain.entities.reward.MysteryBoxLootTable;
import com.habitparty.core.domain.entities.reward.MysteryBoxResult;
import com.habitparty.core.domain.enums.ArtifactSourceType;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.domain.enums.TransactionType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
public class OpenMysteryBoxUseCase {
  private final InventoryItemRepository port;
  private final TransactionHistoryRepository transactionHistoryRepositoryPort;
  private UserRepository userPort;
  private EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase;
  private ArtifactRepository artifactPort;
  private UserArtifactRepository userArtifactPort;
  private Clock clock = Clock.systemUTC();

  public record OpenMysteryBoxResult(
      InventoryItem item,
      Artifact droppedArtifact,
      UserArtifact droppedUserArtifact) {}

  public OpenMysteryBoxUseCase(InventoryItemRepository port,
      TransactionHistoryRepository transactionHistoryRepositoryPort) {
    this.port = port;
    this.transactionHistoryRepositoryPort = transactionHistoryRepositoryPort;
  }

  @Autowired(required = false)
  public void setUserPort(UserRepository userPort) {
    this.userPort = userPort;
  }

  @Autowired(required = false)
  public void setEvaluateUserAchievementsUseCase(EvaluateUserAchievementsUseCase evaluateUserAchievementsUseCase) {
    this.evaluateUserAchievementsUseCase = evaluateUserAchievementsUseCase;
  }

  @Autowired(required = false)
  public void setArtifactPort(ArtifactRepository artifactPort) {
    this.artifactPort = artifactPort;
  }

  @Autowired(required = false)
  public void setUserArtifactPort(UserArtifactRepository userArtifactPort) {
    this.userArtifactPort = userArtifactPort;
  }

  @Autowired(required = false)
  public void setClock(Clock clock) {
    if (clock != null) {
      this.clock = clock;
    }
  }

  @Transactional
  public InventoryItem execute(UUID itemId, UUID userIdLogado) {
    return executeWithDrop(itemId, userIdLogado).item();
  }

  @Transactional
  public OpenMysteryBoxResult executeWithDrop(UUID itemId, UUID userIdLogado) {
    // Adquire lock exclusivo na ordem User -> InventoryItem para evitar double-open e deadlocks
    User lockedUser = null;
    if (userPort != null) {
      lockedUser = userPort.findByIdForUpdate(userIdLogado).orElse(null);
    }

    InventoryItem item = port.findByIdForUpdate(itemId)
        .orElseThrow(() -> new ResourceNotFoundException("Item não encontrado"));
    item.validateOwnership(userIdLogado);

    if (item.getStatus() != InventoryItemStatus.AVAILABLE) {
      throw new DomainValidationException("Apenas caixas disponíveis podem ser abertas.");
    }

    if (item.getRewardTypeSnapshot() != RewardType.MISTERY_BOX) {
      throw new DomainValidationException("Este item não é uma caixa misteriosa.");
    }

    RewardPackageLevel level = item.getPackageLevelSnapshot().orElse(RewardPackageLevel.BASIC);
    MysteryBoxResult result = MysteryBoxLootTable.roll(level, item.getLootItemsSnapshot());

    item.setNameSnapshot(result.name());
    item.setIconSnapshot(result.icon());
    item.setPackageLevelSnapshot(level);
    item.setLootItemsSnapshot(null);
    item.markOpenedFromMysteryBox();

    if (result.minutes() != null && result.minutes() > 0) {
      int durationSeconds;
      try {
        durationSeconds = Math.multiplyExact(result.minutes(), 60);
      } catch (ArithmeticException ex) {
        throw new DomainValidationException("A duração sorteada excede o limite máximo permitido.");
      }
      item.setRewardTypeSnapshot(RewardType.TIME_BASED);
      item.setRemainingSeconds(durationSeconds);
      item.setOriginalDurationSeconds(durationSeconds);
    } else {
      item.setRewardTypeSnapshot(RewardType.SINGLE_USE);
      item.setRemainingSeconds(null);
      item.setOriginalDurationSeconds(null);
    }

    port.save(item);

    Artifact droppedArtifact = null;
    UserArtifact droppedUserArtifact = null;

    if (artifactPort != null && userArtifactPort != null
        && MysteryBoxArtifactDropTable.meetsMinimumPriceForArtifactDrop(level, item.getPriceSnapshot())) {
      List<Artifact> mysteryBoxArtifacts = artifactPort.findBySourceTypeOrdered(ArtifactSourceType.MYSTERY_BOX);
      if (!mysteryBoxArtifacts.isEmpty()) {
        Set<UUID> ownedArtifactIds = userArtifactPort.findAllByUserId(userIdLogado).stream()
            .map(UserArtifact::getArtifactId)
            .collect(Collectors.toSet());
        Optional<Artifact> rolled = MysteryBoxArtifactDropTable.rollBonusArtifact(
            level,
            mysteryBoxArtifacts,
            ownedArtifactIds);
        if (rolled.isPresent()) {
          droppedArtifact = rolled.get();
          String obtainedSource = "MYSTERY_BOX_" + level.name();
          droppedUserArtifact = userArtifactPort.save(
              UserArtifact.createNewlyUnlocked(userIdLogado, droppedArtifact.getId(), obtainedSource));
        }
      }
    }

    Integer rolledDurationMinutes = (result.minutes() != null && result.minutes() > 0)
        ? result.minutes()
        : null;
    String artifactDescription = droppedArtifact != null
        ? "ARTIFACT_DROP:" + droppedArtifact.getCode()
        : null;

    TransactionHistory transaction = TransactionHistory.builder()
        .userId(userIdLogado)
        .referenceId(item.getId())
        .goldAmount(BigDecimal.ZERO)
        .xpAmount(0)
        .priceSnapshot(item.getPriceSnapshot())
        .transactionType(TransactionType.MYSTERY_BOX_OPENED)
        .nameSnapshot("Caixa Aberta: " + result.name())
        .iconSnapshot(result.icon())
        .packageLevelSnapshot(level)
        .rewardTypeSnapshot(item.getRewardTypeSnapshot())
        .durationMinutesSnapshot(rolledDurationMinutes)
        .descriptionSnapshot(artifactDescription)
        .createdAt(LocalDateTime.now(clock))
        .build();

    transactionHistoryRepositoryPort.save(transaction);

    if (lockedUser != null) {
      if (lockedUser.getStats() != null) {
        lockedUser.getStats().recordMysteryBoxOpened();
      }
      userPort.save(lockedUser);
      if (evaluateUserAchievementsUseCase != null) {
        evaluateUserAchievementsUseCase.execute(lockedUser);
      }
    }

    return new OpenMysteryBoxResult(item, droppedArtifact, droppedUserArtifact);
  }
}
