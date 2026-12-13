package com.habitparty.adapters.in.web.dtos.request;

import com.habitparty.core.domain.enums.UserUiStyle;

import jakarta.validation.constraints.NotNull;

public record UpdateUserUiStyleDTO(
    @NotNull(message = "O estilo visual da interface é obrigatório")
    UserUiStyle uiStyle
) {
}
