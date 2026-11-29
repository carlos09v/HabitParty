package com.habitparty.adapters.in.web.dtos.request;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Positive;

public record PayDebtPartialDTO(
    @Positive(message = "O valor do pagamento deve ser maior que zero.")
    @DecimalMin(value = "0.01", message = "O valor mínimo de pagamento é 0,01.")
    @Digits(integer = 8, fraction = 2, message = "O valor deve ter no máximo 2 casas decimais.")
    BigDecimal amount,

    Boolean payFull,

    @Positive(message = "O valor máximo esperado deve ser maior que zero.")
    @DecimalMin(value = "0.01", message = "O valor máximo esperado deve ser no mínimo 0,01.")
    @Digits(integer = 8, fraction = 2, message = "O valor máximo esperado deve ter no máximo 2 casas decimais.")
    BigDecimal expectedMaxAmount
) {
  public PayDebtPartialDTO(BigDecimal amount) {
    this(amount, null, null);
  }
}
