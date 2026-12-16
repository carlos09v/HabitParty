package com.habitparty.adapters.in.web.api;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import com.habitparty.adapters.in.web.dtos.request.ConsumeInventoryItemRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.SelectInventoryQueueItemDTO;
import com.habitparty.adapters.in.web.dtos.request.UpdateInventoryOrderDTO;
import com.habitparty.adapters.in.web.dtos.response.FocusRecordResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.InventoryItemResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.InventoryPastPageResponseDTO;
import com.habitparty.infrastructure.security.AuthenticatedUser;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;

@RequestMapping("/inventory")
@Validated
@Tag(name = "Inventory", description = "Endpoints para gerenciamento do inventário e mochila do usuário")
public interface InventoryItemApi {

    @Operation(summary = "Listar Itens do Inventário", description = "Retorna os itens do inventário com filtro opcional por status.")
    @GetMapping
    ResponseEntity<List<InventoryItemResponseDTO>> getMyInventory(
        @RequestParam(required = false) String status,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Listar Itens Passados (Paginado)", description = "Retorna itens consumidos e descartados ordenados por data de encerramento.")
    @GetMapping("/past")
    ResponseEntity<InventoryPastPageResponseDTO> getMyPastInventory(
        @RequestParam(defaultValue = "ALL") String status,
        @RequestParam(required = false) @Size(max = 120, message = "A busca deve ter no máximo 120 caracteres.") String search,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "24") int size,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Reordenar Inventário", description = "Atualiza a ordem de exibição dos itens no inventário.")
    @PutMapping("/reorder")
    ResponseEntity<Void> reorderInventory(
        @RequestBody @Size(max = 500, message = "Máximo de 500 itens por reordenação.") List<@Valid UpdateInventoryOrderDTO> orderList,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Consumir Item", description = "Consome um item do inventário, permitindo vincular item da fila e nota opcional.")
    @PostMapping("/{itemId}/consume")
    ResponseEntity<Void> consumeItem(
        @PathVariable UUID itemId,
        @RequestBody(required = false) @Valid ConsumeInventoryItemRequestDTO dto,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Usar Cupom de Tempo Agora", description = "Consome imediatamente o tempo restante de um cupom de tempo, criando o registro de foco e a transação no histórico.")
    @PostMapping("/{itemId}/use-now")
    ResponseEntity<FocusRecordResponseDTO> useInventoryItemNow(
        @PathVariable UUID itemId,
        @RequestBody(required = false) @Valid ConsumeInventoryItemRequestDTO dto,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Vincular Item da Fila", description = "Seleciona ou limpa o item da fila vinculado a um item da mochila/foco.")
    @PatchMapping("/{itemId}/queue-selection")
    ResponseEntity<InventoryItemResponseDTO> selectQueueItem(
        @PathVariable UUID itemId,
        @RequestBody(required = false) @Valid SelectInventoryQueueItemDTO dto,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Descartar Item", description = "Descarta um item do inventário permanentemente.")
    @DeleteMapping("/{itemId}/discard")
    ResponseEntity<Void> discardItem(
        @PathVariable UUID itemId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Enviar Item para Foco", description = "Move um item da mochila para o painel de foco ativo.")
    @PatchMapping("/{itemId}/send-to-focus")
    ResponseEntity<Void> sendToFocus(
        @PathVariable UUID itemId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Retornar Item para Mochila", description = "Retorna um item de foco de volta para a mochila.")
    @PatchMapping("/{itemId}/return-to-backpack")
    ResponseEntity<Void> returnToBackpack(
        @PathVariable UUID itemId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );

    @Operation(summary = "Abrir Caixa Misteriosa", description = "Abre uma caixa misteriosa do inventário e sorteia a recompensa.")
    @PostMapping("/{itemId}/open")
    ResponseEntity<InventoryItemResponseDTO> openMysteryBox(
        @PathVariable UUID itemId,
        @Parameter(hidden = true) @AuthenticationPrincipal AuthenticatedUser usuarioLogado
    );
}
