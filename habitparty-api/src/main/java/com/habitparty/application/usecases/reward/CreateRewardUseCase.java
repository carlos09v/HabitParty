package com.habitparty.application.usecases.reward;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.RewardRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.User;
import com.habitparty.core.domain.entities.reward.DebtInterestPolicy;
import com.habitparty.core.domain.entities.reward.MysteryBoxLootItem;
import com.habitparty.core.domain.entities.reward.MysteryBoxLootTable;
import com.habitparty.core.domain.entities.reward.Reward;
import com.habitparty.core.domain.entities.reward.RewardGrouping;
import com.habitparty.core.domain.enums.DebtReferenceProfile;
import com.habitparty.core.domain.enums.RewardCategory;
import com.habitparty.core.domain.enums.RewardPackageLevel;
import com.habitparty.core.domain.enums.RewardType;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional
public class CreateRewardUseCase {
  private final RewardRepository port;
  private final UserRepository userPort;
  private final Clock clock;

  @Autowired
  public CreateRewardUseCase(RewardRepository port, UserRepository userPort, Clock clock) {
    this.port = port;
    this.userPort = userPort;
    this.clock = clock != null ? clock : Clock.systemUTC();
  }

  public CreateRewardUseCase(RewardRepository port, UserRepository userPort) {
    this(port, userPort, Clock.systemUTC());
  }

  public Reward execute(CreateRewardCommand command, UUID userIdLogado) {
    User user = userPort.findById(userIdLogado)
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));

    // 1. Regra de Preço, Tipo e Categoria
    Reward.validatePrice(command.price());
    RewardCategory categoriaFinal = command.category() != null ? command.category() : RewardCategory.NONE;
    Reward.validateCategoryAndType(categoriaFinal, command.type());

    // 2. Dívidas possuem cota implícita independente; cards regulares respeitam 12 Free / 50 Premium (+ até 4 pacotes)
    List<Reward> existingRewards = port.findAllByUserId(userIdLogado);
    boolean groupable = RewardGrouping.isGroupable(command.type(), categoriaFinal);
    String candidateGroupKey = groupable
        ? RewardGrouping.groupKey(null, command.name(), command.type(), categoriaFinal)
        : null;
    int existingVariantsInGroup = candidateGroupKey != null
        ? RewardGrouping.countGroupVariants(existingRewards, candidateGroupKey)
        : 0;

    if (categoriaFinal == RewardCategory.DEBT) {
      RewardLimitValidator.assertActiveDebtQuotaNotExceeded(RewardGrouping.countActiveDebts(existingRewards));
    } else if (existingVariantsInGroup > 0) {
      RewardLimitValidator.assertGroupVariantCapacityForCreate(existingVariantsInGroup);
    } else {
      RewardLimitValidator.assertRewardCardQuotaForCreate(
          user.isPremium(),
          RewardGrouping.countRegularDistinctGroups(existingRewards));
    }

    int maxIndex = port.getMaxOrderIndex(user.getId());
    int newIndex = maxIndex + 1;

    Integer durationFinal = command.baseDurationMinutes();
    RewardPackageLevel packageFinal = command.packageLevel();
    List<MysteryBoxLootItem> lootItemsFinal = null;
    DebtReferenceProfile debtProfileFinal = null;

    if (command.type() == RewardType.SINGLE_USE) {
      if (categoriaFinal == RewardCategory.DEBT) {
        packageFinal = RewardPackageLevel.NONE;
        debtProfileFinal = command.debtReferenceProfile();
        durationFinal = Reward.normalizeDebtDurationMinutes(
            categoriaFinal,
            debtProfileFinal,
            command.baseDurationMinutes());
      } else {
        durationFinal = null;
        if (packageFinal == null) {
          packageFinal = RewardPackageLevel.NONE;
        }
      }
    } else if (command.type() == RewardType.TIME_BASED) {
      if (durationFinal == null || durationFinal <= 0) {
        durationFinal = 30;
      }
      if (packageFinal == null) {
        packageFinal = RewardPackageLevel.NONE;
      }
    } else if (command.type() == RewardType.MISTERY_BOX) {
      durationFinal = null;
      if (packageFinal == null || packageFinal == RewardPackageLevel.NONE) {
        throw new DomainValidationException("Precisa ter um nível de pacote selecionado!");
      }
      lootItemsFinal = MysteryBoxLootTable.validateAndNormalizeLootItems(
          packageFinal,
          command.lootItems());
    }

    if (candidateGroupKey != null && existingVariantsInGroup > 0) {
      RewardLimitValidator.assertNoConflictingPackageTier(
          existingRewards,
          candidateGroupKey,
          packageFinal,
          null,
          "Este card já possui um pacote de nível %s. Escolha outro nível.");
    }

    LocalDate debtInterestStartedOn = null;
    BigDecimal debtInterestDailyRate = null;
    BigDecimal debtInterestCapRate = null;
    Integer debtGraceDays = null;
    boolean hardcoreModeFinal = false;
    BigDecimal debtOriginalPrincipal = null;
    BigDecimal debtAccruedInterestCarry = BigDecimal.ZERO;
    BigDecimal debtInterestPaidTotal = BigDecimal.ZERO;

    if (categoriaFinal == RewardCategory.DEBT) {
      debtInterestStartedOn = user.resolveLocalDate(clock);
      debtInterestDailyRate = DebtInterestPolicy.resolveDailyRate(debtProfileFinal);
      debtInterestCapRate = DebtInterestPolicy.DEFAULT_CAP_RATE;
      debtGraceDays = DebtInterestPolicy.DEFAULT_GRACE_DAYS;
      hardcoreModeFinal = Boolean.TRUE.equals(command.hardcoreModeEnabled());
      debtOriginalPrincipal = command.price();
    }

    Reward newReward = new Reward(
        UUID.randomUUID(),
        userIdLogado,
        command.name(),
        command.price(),
        command.tags(),
        command.type(),
        newIndex,
        command.icon(),
        command.description(),
        categoriaFinal,
        durationFinal,
        packageFinal,
        lootItemsFinal,
        debtProfileFinal,
        debtInterestStartedOn,
        debtInterestDailyRate,
        debtInterestCapRate,
        debtGraceDays,
        hardcoreModeFinal,
        debtOriginalPrincipal,
        debtAccruedInterestCarry,
        debtInterestPaidTotal,
        java.time.LocalDateTime.now(clock));

    return port.save(newReward);
  }
}
