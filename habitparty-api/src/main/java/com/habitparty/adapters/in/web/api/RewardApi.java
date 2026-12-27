package com.habitparty.adapters.in.web.api;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import com.habitparty.adapters.in.web.dtos.request.CreateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.PayDebtPartialDTO;
import com.habitparty.adapters.in.web.dtos.request.ReorderRewardQueueDTO;
import com.habitparty.adapters.in.web.dtos.request.RewardQueueBatchRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.RewardQueueItemRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardGroupDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateRewardOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.DebtPaymentResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.RewardHistoryStatusResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.RewardQueueItemResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.RewardResponseDTO;
import com.habitparty.infrastructure.security.CurrentUserId;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@RequestMapping("/rewards")
@Validated
@Tag(name = "Rewards", description = "Endpoints para gerenciamento e resgate de recompensas")
public interface RewardApi {

    @Operation(summary = "Definir Recompensa como Meta", description = "Marca um pacote/recompensa específico como a meta ativa do usuário (substituindo a anterior).")
    @PutMapping("/{rewardId}/goal")
    ResponseEntity<RewardResponseDTO> setRewardGoal(
        @PathVariable UUID rewardId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Remover Meta de Recompensa", description = "Remove a marcação de meta ativa do usuário.")
    @DeleteMapping("/goal")
    ResponseEntity<Void> clearRewardGoal(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Resgatar Recompensa", description = "Debita moedas do usuário e resgata ou sorteia uma recompensa.")
    @PostMapping("/{rewardId}/redeem")
    ResponseEntity<Void> redeemReward(
        @PathVariable UUID rewardId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Abater Dívida Parcialmente", description = "Paga parcialmente (ou quita totalmente) uma dívida ativa, cobrindo juros acumulados primeiro e reduzindo o principal restante.")
    @PostMapping("/{rewardId}/debt-payment")
    ResponseEntity<DebtPaymentResponseDTO> payDebtPartial(
        @PathVariable UUID rewardId,
        @RequestBody @Valid PayDebtPartialDTO requestDTO,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Criar Recompensa", description = "Cria uma nova recompensa personalizada para o usuário.")
    @PostMapping
    ResponseEntity<RewardResponseDTO> createReward(
        @RequestBody @Valid CreateRewardDTO requestDTO,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Verifica histórico da recompensa", description = "Retorna se a recompensa possui registros de transações no Histórico.")
    @GetMapping("/{rewardId}/has-history")
    ResponseEntity<RewardHistoryStatusResponseDTO> checkRewardHasHistory(
        @PathVariable UUID rewardId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Verifica histórico do card agrupado", description = "Retorna se qualquer pacote do card possui registros de compra no Histórico.")
    @GetMapping("/group/has-history")
    ResponseEntity<RewardHistoryStatusResponseDTO> checkRewardGroupHasHistory(
        @RequestParam @NotEmpty @Size(max = 50, message = "Máximo de 50 IDs por consulta.") List<UUID> ids,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Excluir Recompensa", description = "Remove uma recompensa existente. Use deleteHistory=true para remover também seus registros de compra do Histórico.")
    @DeleteMapping("/{id}")
    ResponseEntity<Void> deleteReward(
        @PathVariable UUID id,
        @RequestParam(defaultValue = "false") boolean deleteHistory,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Excluir Card Agrupado", description = "Remove todos os pacotes de um card agrupado de forma atômica.")
    @DeleteMapping("/group")
    ResponseEntity<Void> deleteRewardGroup(
        @RequestParam @NotEmpty @Size(max = 50, message = "Máximo de 50 IDs por exclusão.") List<UUID> ids,
        @RequestParam(defaultValue = "false") boolean deleteHistory,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Reordenar Recompensas", description = "Atualiza a ordem de exibição das recompensas.")
    @PutMapping("/reorder")
    ResponseEntity<Void> updateOrderIndex(
        @RequestBody @Size(max = 500, message = "Máximo de 500 itens por reordenação.") List<@NotNull @Valid UpdateRewardOrderDTO> newOrderList,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Card Agrupado", description = "Atualiza identidade compartilhada e sincroniza pacotes de um card agrupado de forma atômica.")
    @PutMapping("/group")
    ResponseEntity<List<RewardResponseDTO>> updateGroup(
        @RequestBody @Valid UpdateRewardGroupDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Recompensa", description = "Modifica detalhes de uma recompensa existente.")
    @PutMapping("/{rewardId}")
    ResponseEntity<RewardResponseDTO> update(
        @PathVariable UUID rewardId,
        @RequestBody @Valid UpdateRewardDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Listar Recompensas", description = "Lista todas as recompensas cadastradas pelo usuário logado.")
    @GetMapping
    ResponseEntity<List<RewardResponseDTO>> getRewardListByUserId(
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Listar Fila da Recompensa", description = "Lista os itens opcionais da fila vinculados ao card da recompensa.")
    @GetMapping("/{rewardId}/queue")
    ResponseEntity<List<RewardQueueItemResponseDTO>> getRewardQueue(
        @PathVariable UUID rewardId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Adicionar Item na Fila da Recompensa", description = "Adiciona um item (jogo, vídeo, episódio, link) na fila opcional da recompensa.")
    @PostMapping("/{rewardId}/queue")
    ResponseEntity<RewardQueueItemResponseDTO> addRewardQueueItem(
        @PathVariable UUID rewardId,
        @RequestBody @Valid RewardQueueItemRequestDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Adicionar Itens em Lote na Fila da Recompensa", description = "Adiciona múltiplos itens na fila da recompensa em uma única transação atômica.")
    @PostMapping("/{rewardId}/queue/batch")
    ResponseEntity<List<RewardQueueItemResponseDTO>> addRewardQueueItemsBatch(
        @PathVariable UUID rewardId,
        @RequestBody @Valid RewardQueueBatchRequestDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Atualizar Item da Fila", description = "Edita título/URL ou alterna o status de conclusão de um item da fila.")
    @PatchMapping("/queue/{queueItemId}")
    ResponseEntity<RewardQueueItemResponseDTO> updateRewardQueueItem(
        @PathVariable UUID queueItemId,
        @RequestBody @Valid RewardQueueItemRequestDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Remover Item da Fila", description = "Remove um item da fila opcional da recompensa.")
    @DeleteMapping("/queue/{queueItemId}")
    ResponseEntity<Void> deleteRewardQueueItem(
        @PathVariable UUID queueItemId,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Reordenar Fila da Recompensa", description = "Atualiza a ordenação dos itens na fila da recompensa.")
    @PutMapping("/{rewardId}/queue/reorder")
    ResponseEntity<List<RewardQueueItemResponseDTO>> reorderRewardQueue(
        @PathVariable UUID rewardId,
        @RequestBody @Valid ReorderRewardQueueDTO dto,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );

    @Operation(summary = "Limpar Concluídos da Fila", description = "Remove os itens concluídos da fila opcional da recompensa.")
    @DeleteMapping("/{rewardId}/queue/completed")
    ResponseEntity<Void> clearCompletedRewardQueue(
        @PathVariable UUID rewardId,
        @RequestParam(defaultValue = "false") boolean keepTracked,
        @Parameter(hidden = true) @CurrentUserId UUID userId
    );
}
