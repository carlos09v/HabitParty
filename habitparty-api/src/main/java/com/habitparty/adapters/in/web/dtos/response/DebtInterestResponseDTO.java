package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habitparty.core.domain.entities.reward.DebtInterestPolicy.DebtInterestSnapshot;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record DebtInterestResponseDTO(
    BigDecimal principalPrice,
    BigDecimal accruedInterest,
    BigDecimal effectivePrice,
    BigDecimal dailyRate,
    BigDecimal capRate,
    BigDecimal dailyIncrement,
    BigDecimal nextIncrementAmount,
    LocalDate nextIncrementDate,
    Integer daysUntilNextIncrement,
    int cyclesApplied,
    int graceDays,
    boolean inGracePeriod,
    boolean capped,
    BigDecimal maxInterestAmount,
    LocalDate startedOn,
    BigDecimal originalPrincipal,
    BigDecimal principalPaidTotal,
    BigDecimal interestPaidTotal,
    BigDecimal totalPaidSoFar
) {
  public static DebtInterestResponseDTO fromSnapshot(DebtInterestSnapshot snapshot) {
    if (snapshot == null) {
      return null;
    }
    return new DebtInterestResponseDTO(
        snapshot.principalPrice(),
        snapshot.accruedInterest(),
        snapshot.effectivePrice(),
        snapshot.dailyRate(),
        snapshot.capRate(),
        snapshot.dailyIncrement(),
        snapshot.nextIncrementAmount(),
        snapshot.nextIncrementDate(),
        snapshot.daysUntilNextIncrement(),
        snapshot.cyclesApplied(),
        snapshot.graceDays(),
        snapshot.inGracePeriod(),
        snapshot.capped(),
        snapshot.maxInterestAmount(),
        snapshot.startedOn(),
        snapshot.originalPrincipal(),
        snapshot.principalPaidTotal(),
        snapshot.interestPaidTotal(),
        snapshot.totalPaidSoFar()
    );
  }
}
