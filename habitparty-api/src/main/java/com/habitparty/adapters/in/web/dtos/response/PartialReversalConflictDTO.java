package com.habitparty.adapters.in.web.dtos.response;

import java.math.BigDecimal;

public record PartialReversalConflictDTO(
    String error,
    String message,
    String code,
    int requiredXp,
    int availableXp,
    int missingXp,
    BigDecimal requiredCoins,
    BigDecimal availableCoins,
    BigDecimal missingCoins,
    boolean insufficientXp,
    boolean insufficientCoins) {}
