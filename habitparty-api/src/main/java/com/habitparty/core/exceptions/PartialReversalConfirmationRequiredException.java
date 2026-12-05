package com.habitparty.core.exceptions;

import java.math.BigDecimal;

import com.habitparty.core.domain.entities.UserStats.TaskReversalCheck;

/**
 * Sinaliza que o desmarque de uma tarefa exige confirmação explícita do usuário
 * porque seu saldo de moedas e/ou XP disponível acima do piso do nível atual
 * não cobre o estorno integral da recompensa concedida.
 */
public class PartialReversalConfirmationRequiredException extends RuntimeException {
  public static final String ERROR_CODE = "PARTIAL_REVERSAL_CONFIRMATION_REQUIRED";

  private final int requiredXp;
  private final int availableXp;
  private final int missingXp;
  private final BigDecimal requiredCoins;
  private final BigDecimal availableCoins;
  private final BigDecimal missingCoins;
  private final boolean insufficientXp;
  private final boolean insufficientCoins;

  public PartialReversalConfirmationRequiredException(TaskReversalCheck check) {
    super(buildMessage(check));
    this.requiredXp = check.requiredXp();
    this.availableXp = check.availableXp();
    this.missingXp = check.missingXp();
    this.requiredCoins = check.requiredCoins();
    this.availableCoins = check.availableCoins();
    this.missingCoins = check.missingCoins();
    this.insufficientXp = check.insufficientXp();
    this.insufficientCoins = check.insufficientCoins();
  }

  private static String buildMessage(TaskReversalCheck check) {
    if (check.insufficientCoins() && check.insufficientXp()) {
      return "Você não tem moedas nem XP disponíveis suficientes neste nível para realizar o estorno integral. Confirme para continuar mesmo assim.";
    }
    if (check.insufficientCoins()) {
      return "Você não tem moedas suficientes para realizar o estorno integral. Confirme para continuar mesmo assim.";
    }
    return "Você não tem XP disponível suficiente neste nível para realizar o estorno integral. Confirme para continuar mesmo assim.";
  }

  public int getRequiredXp() {
    return requiredXp;
  }

  public int getAvailableXp() {
    return availableXp;
  }

  public int getMissingXp() {
    return missingXp;
  }

  public BigDecimal getRequiredCoins() {
    return requiredCoins;
  }

  public BigDecimal getAvailableCoins() {
    return availableCoins;
  }

  public BigDecimal getMissingCoins() {
    return missingCoins;
  }

  public boolean isInsufficientXp() {
    return insufficientXp;
  }

  public boolean isInsufficientCoins() {
    return insufficientCoins;
  }
}
