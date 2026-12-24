package com.habitparty.adapters.in.web.dtos.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SignInRequestDTO(
    @NotBlank(message = "O e-mail é obrigatório")
    @Email(message = "Formato de e-mail inválido")
    @Size(max = 254, message = "O e-mail deve ter até 254 caracteres")
    String email,

    @NotBlank(message = "A senha é obrigatória")
    @Size(max = 128, message = "A senha deve ter até 128 caracteres")
    String password
) {

}
