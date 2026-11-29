package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.application.usecases.reward.PayDebtPartialUseCase.PayDebtPartialResult;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record DebtPaymentResponseDTO(
    boolean fullyPaid,
    BigDecimal amountPaid,
    BigDecimal principalPaid,
    BigDecimal interestPaid,
    BigDecimal remainingBalance,
    BigDecimal updatedUserCoins,
    RewardResponseDTO updatedReward
) {
  public static DebtPaymentResponseDTO fromResult(PayDebtPartialResult result) {
    RewardResponseDTO rewardDto = result.updatedReward() != null
        ? RewardResponseDTO.fromDomain(result.updatedReward(), result.userToday())
        : null;
    return new DebtPaymentResponseDTO(
        result.fullyPaid(),
        result.amountPaid(),
        result.principalPaid(),
        result.interestPaid(),
        result.remainingBalance(),
        result.updatedUserCoins(),
        rewardDto
    );
  }
}
