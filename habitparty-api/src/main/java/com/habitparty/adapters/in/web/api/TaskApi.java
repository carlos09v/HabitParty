package com.habitparty.adapters.in.web.api;

import java.util.List;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import com.habitparty.adapters.in.web.dtos.request.CreateTaskDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateTaskDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateTaskOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.DashboardTaskResponseDTO;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.application.ports.projections.TaskSearchWorkspaceCountDTO;
import com.habitparty.adapters.in.web.dtos.response.PartialReversalConflictDTO;
import com.habitparty.adapters.in.web.dtos.response.TaskHistoryStatusResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.TaskResponseDTO;
import com.habitparty.infrastructure.security.AuthenticatedUser;
import com.habitparty.core.domain.enums.task.TaskStatus;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

@RequestMapping("/tasks")
@Validated
@Tag(name = "Tasks", description = "Endpoints para gerenciamento de Tarefas, Hábitos e Dailies")
public interface TaskApi {

    @Operation(summary = "Lista tarefas por coluna", description = "Retorna todas as tarefas de uma coluna específica.")
    @GetMapping("/column/{boardColumnId}")
    ResponseEntity<List<TaskResponseDTO>> getTaskListByColumnId(
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @PathVariable UUID boardColumnId,
        @RequestParam(required = false, defaultValue = "false") boolean excludeArchivedCompleted);

    @Operation(summary = "Lista tarefas concluídas arquivadas por coluna", description = "Retorna sob demanda apenas os afazeres concluídos antigos excluídos da carga inicial da coluna.")
    @GetMapping("/column/{boardColumnId}/archived-completed")
    ResponseEntity<List<TaskResponseDTO>> getArchivedCompletedTasksByColumnId(
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @PathVariable UUID boardColumnId);

    @Operation(summary = "Dashboard de Tarefas", description = "Lista as tarefas para o dashboard filtrado.")
    @GetMapping("/workspace/{workspaceId}/dashboard")
    ResponseEntity<Page<DashboardTaskResponseDTO>> getDashboardTasks(
        @PathVariable UUID workspaceId,
        @RequestParam(defaultValue = "TODAY") String filter,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado);

    @Operation(summary = "Buscar tarefas entre workspaces", description = "Retorna, para cada workspace do usuário, a quantidade de tarefas cujo nome ou descrição contém o termo informado (mínimo 2, máximo 100 caracteres).")
    @GetMapping("/search")
    ResponseEntity<List<TaskSearchWorkspaceCountDTO>> searchTasksAcrossWorkspaces(
        @RequestParam("q") String query,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado);

    @Operation(summary = "Listar tarefas focáveis", description = "Retorna tarefas Diárias e Afazeres pendentes dos workspaces ativos do usuário para vínculo no Palco de Foco.")
    @GetMapping("/focusable")
    ResponseEntity<List<FocusableTaskDTO>> getFocusableTasks(
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado);

    @Operation(summary = "Criar Tarefa", description = "Cria uma nova tarefa na coluna.")
    @PostMapping("/column/{boardColumnId}")
    ResponseEntity<TaskResponseDTO> createTask(
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @RequestBody @Valid CreateTaskDTO dto,
        @PathVariable UUID boardColumnId);

    @Operation(summary = "Atualizar Tarefa", description = "Atualiza os dados de uma tarefa existente.")
    @PutMapping("/{taskId}")
    ResponseEntity<TaskResponseDTO> updateTask(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @RequestBody @Valid UpdateTaskDTO dto);

    @Operation(summary = "Verifica histórico da tarefa", description = "Retorna se a tarefa possui registros no histórico (transações ou sessões de foco avulsas).")
    @GetMapping("/{taskId}/has-history")
    ResponseEntity<TaskHistoryStatusResponseDTO> checkTaskHasHistory(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado);

    @Operation(summary = "Excluir Tarefa", description = "Deleta uma tarefa. Use deleteHistory=true para remover também seus registros do Histórico.")
    @DeleteMapping("/{taskId}")
    ResponseEntity<Void> deleteTask(
        @PathVariable UUID taskId,
        @RequestParam(defaultValue = "false") boolean deleteHistory,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado);

    @Operation(summary = "Mover Tarefas (Drag and Drop)", description = "Atualiza a ordem de várias tarefas de uma vez.")
    @PutMapping("/move")
    ResponseEntity<Void> moveTasks(
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @RequestBody @Size(max = 500, message = "Máximo de 500 itens por reordenação.") List<@Valid UpdateTaskOrderDTO> itemsToMove);

    @Operation(
        summary = "Alterar Status da Tarefa",
        description = "Altera o status de uma tarefa e ganha recompensa se concluída. Ao desmarcar (PENDING) sem moedas ou XP disponíveis suficientes para estorno integral, retorna HTTP 409 exigindo confirmação explícita via confirmPartialReversal=true.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Status alterado com sucesso"),
        @ApiResponse(
            responseCode = "409",
            description = "Saldo de moedas ou XP insuficiente para estorno integral; confirmação necessária",
            content = @Content(
                mediaType = "application/json",
                schema = @Schema(implementation = PartialReversalConflictDTO.class)))
    })
    @PatchMapping("/{taskId}/status")
    ResponseEntity<TaskResponseDTO> changeStatus(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @RequestParam TaskStatus newStatus,
        @RequestParam(defaultValue = "false") boolean confirmPartialReversal);

    @Operation(
        summary = "Concluir Diária de Ontem (D-1)",
        description = "Registra retroativamente a conclusão de ontem para uma tarefa Diária (não Hardcore) que estava agendada ontem e não foi marcada antes da virada do dia.")
    @PostMapping("/{taskId}/complete-yesterday")
    ResponseEntity<TaskResponseDTO> completeDailyYesterday(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado);

    @Operation(
        summary = "Elevar Esforço da Conclusão por Foco",
        description = "Ajusta a recompensa (XP e moedas) e os snapshots da conclusão recente quando o tempo real focado superou a dificuldade original. Em Diárias, preserva a dificuldade configurada para os próximos dias.")
    @PostMapping("/{taskId}/upgrade-completion-effort")
    ResponseEntity<TaskResponseDTO> upgradeCompletionEffort(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado);

    @Operation(
        summary = "Reabrir Afazer mantendo recompensa já paga",
        description = "Reabre um Afazer (To-Do) concluído sem estornar XP, moedas ou extrato já recebidos. Ao concluir novamente com novas etapas recompensadas ou dificuldade maior, credita apenas o delta positivo.")
    @PostMapping("/{taskId}/reopen")
    ResponseEntity<TaskResponseDTO> reopenTodo(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado);

    @Operation(summary = "Registrar Pontuação de Hábito", description = "Registra a repetição positiva (+1) ou negativa (-1) de um hábito, calculando recompensas ou penalidades.")
    @PostMapping("/{taskId}/score")
    ResponseEntity<TaskResponseDTO> recordHabitScore(
        @PathVariable UUID taskId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser userIdLogado,
        @RequestParam(defaultValue = "1") int delta);
}
