package com.habitparty.adapters.in.web.dtos.request;

import jakarta.validation.constraints.Size;

public record UpdateOnboardingGuideDTO(
    @Size(max = 40, message = "Nome da etapa do guia inválido.") String completeStep,
    Boolean collapsed,
    Boolean dismissed,
    Boolean reset) {
}
