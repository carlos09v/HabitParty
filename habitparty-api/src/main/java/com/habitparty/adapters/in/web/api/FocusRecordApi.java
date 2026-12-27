package com.habitparty.adapters.in.web.api;

import java.time.LocalDate;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import com.habitparty.adapters.in.web.dtos.request.CreateFocusRecordDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateFocusRecordDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusRecordResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusSummaryResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.PartialReversalConflictDTO;
import com.habitparty.infrastructure.security.CurrentUserId;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

@RequestMapping("/focus-records")
@Validated
@Tag(name = "Focus Records", description = "Endpoints para gerenciamento do histórico de sessões de foco")
public interface FocusRecordApi {

    @Operation(summary = "Resumo Agregado de Métricas de Foco", description = "Retorna métricas completas (Hoje, Total, Ofensiva, Rendimento Diário e minutos por dia) globais ou filtradas por atividade.")
    @GetMapping("/summary")
    ResponseEntity<FocusSummaryResponseDTO> getSummary(
        @RequestParam(required = false) UUID activityId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(
        summary = "Histórico Geral de Foco do Usuário",
        description = "Retorna histórico paginado das sessões de foco do usuário. Use scope=ALL (padrão), PRODUCTIVE ou INVENTORY. Opcionalmente filtre por data (YYYY-MM-DD no fuso do usuário), activityId e/ou queueItemId.")
    @GetMapping("/me")
    ResponseEntity<Page<FocusRecordResponseDTO>> getMyRecords(
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "50") @Min(1) @Max(100) int size,
        @RequestParam(required = false) @Size(max = 30) String scope,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
        @RequestParam(required = false) UUID activityId,
        @RequestParam(required = false) UUID queueItemId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Histórico de Foco por Atividade", description = "Retorna histórico paginado das sessões de foco de uma atividade.")
    @GetMapping("/activity/{activityId}")
    ResponseEntity<Page<FocusRecordResponseDTO>> getByActivity(
        @PathVariable UUID activityId,
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Histórico de Foco por Tarefa", description = "Retorna histórico paginado das sessões de foco vinculadas a uma tarefa do Kanban.")
    @GetMapping("/task/{taskId}")
    ResponseEntity<Page<FocusRecordResponseDTO>> getByTask(
        @PathVariable UUID taskId,
        @RequestParam(defaultValue = "0") @Min(0) int page,
        @RequestParam(defaultValue = "10") @Min(1) @Max(100) int size,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Registrar Sessão de Foco", description = "Cria um novo registro de sessão de foco concluída.")
    @PostMapping
    ResponseEntity<FocusRecordResponseDTO> create(
        @RequestBody @Valid CreateFocusRecordDTO request,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(
        summary = "Atualizar Registro de Foco",
        description = "Atualiza anotações ou os dados completos de uma sessão de foco, recalculando recompensas, limites, tarefas vinculadas, itens e histórico. Se a edição exigir estorno maior que o saldo de moedas ou XP disponível no nível, retorna HTTP 409 exigindo confirmPartialReversal=true.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Registro atualizado com sucesso"),
        @ApiResponse(
            responseCode = "409",
            description = "Saldo de moedas ou XP insuficiente para estorno integral; confirmação necessária",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = PartialReversalConflictDTO.class)))
    })
    @PutMapping("/{recordId}")
    ResponseEntity<FocusRecordResponseDTO> update(
        @PathVariable UUID recordId,
        @RequestBody @Valid UpdateFocusRecordDTO request,
        @RequestParam(defaultValue = "false") boolean confirmPartialReversal,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(
        summary = "Excluir Registro de Foco",
        description = "Remove um registro de sessão de foco. Use deleteHistory=true para remover também seu registro do Histórico. Se não houver moedas ou XP disponíveis suficientes para o estorno, retorna HTTP 409 exigindo confirmPartialReversal=true.")
    @ApiResponses({
        @ApiResponse(responseCode = "204", description = "Registro excluído com sucesso"),
        @ApiResponse(
            responseCode = "409",
            description = "Saldo de moedas ou XP insuficiente para estorno integral; confirmação necessária",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = PartialReversalConflictDTO.class)))
    })
    @DeleteMapping("/{recordId}")
    ResponseEntity<Void> delete(
        @PathVariable UUID recordId,
        @RequestParam(defaultValue = "false") boolean deleteHistory,
        @RequestParam(defaultValue = "false") boolean confirmPartialReversal,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );
}
