package com.habitparty.adapters.in.web.api;

import java.util.List;
import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import com.habitparty.adapters.in.web.dtos.request.CreateUserDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateOnboardingGuideDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateUserDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateUserFocusPreferencesDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateUserPasswordDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateUserThemeDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateUserUiStyleDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateWelcomeCardsDTO;
import com.habitparty.adapters.in.web.dtos.request.user.ResetAccountDTO;
import com.habitparty.adapters.in.web.dtos.request.user.UpdatePrivacySettingsDTO;
import com.habitparty.adapters.in.web.dtos.response.SignInResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.SignUpResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.UserLayoutSummaryResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.UserResponseDTO;
import com.habitparty.infrastructure.security.CurrentUserId;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@RequestMapping("/users")
@Validated
@Tag(name = "Users", description = "Endpoints para gerenciamento do perfil e conta de usuário")
public interface UserApi {

    @Operation(summary = "Criar Usuário", description = "Cadastra um novo usuário na plataforma e emite a sessão inicial autenticada.")
    @SecurityRequirements
    @PostMapping
    ResponseEntity<SignUpResponseDTO> createUser(@Valid @RequestBody CreateUserDTO requestDto);

    @Operation(summary = "Obter Perfil do Usuário Logado", description = "Retorna os dados do perfil do usuário autenticado.")
    @GetMapping("/me")
    ResponseEntity<UserResponseDTO> getUserById(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Resumo Leve do Layout Autenticado", description = "Retorna apenas a última conclusão de tarefa para o AppLayout sem carregar o extrato completo.")
    @GetMapping("/me/layout-summary")
    ResponseEntity<UserLayoutSummaryResponseDTO> getLayoutSummary(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(
        summary = "Listar Usuários (Legado/Paginado)",
        description = "Retorna usuários paginados (rota administrativa legada; prefira /api/v1/admin/users).",
        deprecated = true)
    @GetMapping
    ResponseEntity<List<UserResponseDTO>> getAllUsers(
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "50") @Min(1) @Max(100) int size
    );

    @Operation(summary = "Deletar Conta do Usuário", description = "Exclui a conta do usuário logado.")
    @DeleteMapping("/me")
    ResponseEntity<Void> deleteUser(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Redefinir Dados da Conta", description = "Redefine métricas ou todo o conteúdo do usuário logado sem excluir sua conta.")
    @PostMapping("/me/reset")
    ResponseEntity<UserResponseDTO> resetUserAccount(
        @RequestBody @Valid ResetAccountDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Alterar Senha", description = "Atualiza a senha do usuário logado, revoga sessões antigas e retorna novos tokens para manter a sessão atual.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Senha alterada e nova sessão emitida com tokens rotacionados"),
        @ApiResponse(responseCode = "204", description = "Senha alterada sem emissão de nova sessão", content = @Content)
    })
    @PatchMapping("/password")
    ResponseEntity<SignInResponseDTO> updatePassword(
        @Parameter(hidden = true) @CurrentUserId UUID userId,
        @RequestBody @Valid UpdateUserPasswordDTO dto
    );

    @Operation(summary = "Atualizar Perfil", description = "Atualiza dados gerais do perfil do usuário.")
    @PutMapping
    ResponseEntity<UserResponseDTO> update(
        @RequestBody @Valid UpdateUserDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Tema Visual", description = "Atualiza o tema visual da interface (temas atmosféricos VIP requerem assinatura Premium).")
    @PatchMapping("/theme")
    ResponseEntity<UserResponseDTO> updateTheme(
        @RequestBody @Valid UpdateUserThemeDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Estilo Visual da Interface", description = "Alterna o estilo visual da interface autenticada entre Limpo (CLEAN) e Colorido (COLORFUL), disponível para todos os usuários.")
    @PatchMapping("/ui-style")
    ResponseEntity<UserResponseDTO> updateUiStyle(
        @RequestBody @Valid UpdateUserUiStyleDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Preferências de Foco e Áudio", description = "Sincroniza preferências de Pomodoro (pausas, auto-start) e áudio/alertas no perfil do usuário.")
    @PatchMapping("/me/focus-preferences")
    ResponseEntity<UserResponseDTO> updateFocusPreferences(
        @RequestBody @Valid UpdateUserFocusPreferencesDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Estado do Guia Inicial", description = "Sincroniza progresso, recolhimento, dispensa ou reinício do guia Primeiros Passos entre dispositivos.")
    @PatchMapping("/me/onboarding-guide")
    ResponseEntity<UserResponseDTO> updateOnboardingGuide(
        @RequestBody @Valid UpdateOnboardingGuideDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Cards de Boas-Vindas Ocultos", description = "Sincroniza entre dispositivos quais WelcomeCards foram ocultados pelo usuário.")
    @PatchMapping("/me/welcome-cards")
    ResponseEntity<UserResponseDTO> updateHiddenWelcomeCards(
        @RequestBody @Valid UpdateWelcomeCardsDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Foto de Perfil", description = "Faz upload de uma nova foto de perfil para o usuário.")
    @PatchMapping(value = "/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ResponseEntity<UserResponseDTO> updateProfilePhoto(
        @Parameter(hidden = true) @CurrentUserId UUID userId,
        @RequestParam("file") MultipartFile photoFile
    );

    @Operation(summary = "Regenerar Código de Amigo", description = "Gera um novo Código de Amigo (HP-XXXXXX) exclusivo para o usuário autenticado.")
    @PostMapping("/me/friend-code/regenerate")
    ResponseEntity<UserResponseDTO> regenerateFriendCode(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Controles de Privacidade", description = "Atualiza visibilidade do perfil, métricas, conquistas e política de convites de amizade.")
    @PatchMapping("/me/privacy")
    ResponseEntity<UserResponseDTO> updatePrivacySettings(
        @RequestBody @Valid UpdatePrivacySettingsDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(
        summary = "Recuperar Ofensiva Global com Moedas",
        description = "Restaura a ofensiva global perdida ontem (elegível a partir de 14 dias consecutivos, janela de 1 dia e cooldown de 14 dias) mediante pagamento com moedas do usuário.")
    @PostMapping("/me/streak/recover")
    ResponseEntity<UserResponseDTO> recoverGlobalStreak(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );
}
