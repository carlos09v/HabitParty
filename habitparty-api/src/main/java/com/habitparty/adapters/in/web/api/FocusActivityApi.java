package com.habitparty.adapters.in.web.api;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import com.habitparty.adapters.in.web.dtos.request.CreateFocusActivityDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateFocusActivityDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateFocusActivityOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusActivityDeletionSummaryResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusActivityResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.PartialReversalConflictDTO;
import com.habitparty.infrastructure.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

@RequestMapping("/focus-activities")
@Validated
@Tag(name = "Focus Activities", description = "Endpoints para gerenciamento de atividades de modo foco (Pomodoro/Cronômetro)")
public interface FocusActivityApi {

    @Operation(summary = "Criar Atividade de Foco", description = "Cadastra uma nova atividade de foco.")
    @PostMapping
    ResponseEntity<FocusActivityResponseDTO> create(
        @RequestBody @Valid CreateFocusActivityDTO dto,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Listar Atividades de Foco", description = "Retorna todas as atividades de foco do usuário logado.")
    @GetMapping
    ResponseEntity<List<FocusActivityResponseDTO>> getAll(
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Atualizar Atividade de Foco", description = "Atualiza nome, ícone ou configurações da atividade de foco.")
    @PutMapping("/{activityId}")
    ResponseEntity<FocusActivityResponseDTO> update(
        @PathVariable UUID activityId,
        @RequestBody @Valid UpdateFocusActivityDTO dto,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Resumo de Exclusão de Atividade", description = "Retorna total de sessões, XP e moedas vinculadas à atividade.")
    @GetMapping("/{activityId}/deletion-summary")
    ResponseEntity<FocusActivityDeletionSummaryResponseDTO> getDeletionSummary(
        @PathVariable UUID activityId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(
        summary = "Excluir Atividade de Foco",
        description = "Exclui a atividade de foco e opcionalmente seu histórico. Com deleteHistory=true, se o saldo de moedas ou XP disponível no nível não cobrir o estorno acumulado, retorna HTTP 409 exigindo confirmPartialReversal=true.")
    @ApiResponses({
        @ApiResponse(responseCode = "204", description = "Atividade excluída com sucesso"),
        @ApiResponse(
            responseCode = "409",
            description = "Saldo de moedas ou XP insuficiente para estorno integral; confirmação necessária",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = PartialReversalConflictDTO.class)))
    })
    @DeleteMapping("/{activityId}")
    ResponseEntity<Void> delete(
        @PathVariable UUID activityId,
        @RequestParam(defaultValue = "false") boolean deleteHistory,
        @RequestParam(defaultValue = "false") boolean confirmPartialReversal,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Reordenar Atividades de Foco", description = "Atualiza a ordem das atividades de foco.")
    @PutMapping("/reorder")
    ResponseEntity<Void> reorder(
        @RequestBody @Size(max = 500, message = "Máximo de 500 itens por reordenação.") List<@Valid UpdateFocusActivityOrderDTO> novaOrdemDtos,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );
}
