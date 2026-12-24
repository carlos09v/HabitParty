package com.habitparty.application.usecases.inventory;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.application.ports.UserRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.enums.InventoryItemStatus;
import com.habitparty.core.exceptions.DomainValidationException;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional(readOnly = true)
public class ListUserInventoryUseCase {
  private final InventoryItemRepository port;
  private final UserRepository userPort;

  public ListUserInventoryUseCase(InventoryItemRepository port,
      UserRepository userPort) {
    this.port = port;
    this.userPort = userPort;
  }

  public List<InventoryItem> execute(UUID userId, String statusStr) {
    // Verificar se o user existe.
    userPort.findById(userId) // <-- Usa o ID confiável do Backend!
        .orElseThrow(() -> new ResourceNotFoundException("Usuário não encontrado!"));

    List<InventoryItemStatus> statusToSearch;
    // 1. Se o Front-end não mandar nada (?status=), o padrão é a mochila: 
    // Mostra tanto os itens disponíveis quanto os que estão em uso no momento.
    if (statusStr == null || statusStr.trim().isEmpty()) {
      statusToSearch = List.of(InventoryItemStatus.AVAILABLE, InventoryItemStatus.IN_FOCUS);
    } else {
      // 2. Se mandar (ex: ?status=IN_FOCUS para a tela de timer), carrega só aquele específico
      try {
        InventoryItemStatus requested = InventoryItemStatus.valueOf(statusStr.trim().toUpperCase());
        if (requested == InventoryItemStatus.CONSUMED || requested == InventoryItemStatus.DISCARDED) {
          throw new DomainValidationException(
              "Para consultar itens consumidos ou descartados, utilize o endpoint paginado /inventory/past.");
        }
        statusToSearch = List.of(requested);
      } catch (IllegalArgumentException e) {
        throw new DomainValidationException("Status de inventário inválido: " + statusStr);
      }
    }

    return port.findByUserIdAndStatusIn(userId, statusToSearch);
  }

  public InventoryItemRepository.PastInventoryPage executePastPage(
      UUID userId,
      String statusStr,
      String search,
      int page,
      int size) {
    List<InventoryItemStatus> statuses;
    if (statusStr == null || statusStr.isBlank() || "ALL".equalsIgnoreCase(statusStr.trim())) {
      statuses = List.of(InventoryItemStatus.CONSUMED, InventoryItemStatus.DISCARDED);
    } else if ("CONSUMED".equalsIgnoreCase(statusStr.trim())) {
      statuses = List.of(InventoryItemStatus.CONSUMED);
    } else if ("DISCARDED".equalsIgnoreCase(statusStr.trim())) {
      statuses = List.of(InventoryItemStatus.DISCARDED);
    } else {
      throw new DomainValidationException("Status de histórico de inventário inválido: " + statusStr);
    }
    return port.findPastPage(userId, statuses, search, page, size);
  }
}