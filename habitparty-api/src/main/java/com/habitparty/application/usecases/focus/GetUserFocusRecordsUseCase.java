package com.habitparty.application.usecases.focus;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.InventoryItemRepository;
import com.habitparty.core.domain.entities.InventoryItem;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.exceptions.DomainValidationException;

@Service
@Transactional(readOnly = true)
public class GetUserFocusRecordsUseCase {
  private final FocusRecordRepository port;
  @Nullable
  private final InventoryItemRepository inventoryItemPort;

  public GetUserFocusRecordsUseCase(FocusRecordRepository port) {
    this(port, null);
  }

  @Autowired
  public GetUserFocusRecordsUseCase(
      FocusRecordRepository port,
      @Nullable InventoryItemRepository inventoryItemPort) {
    this.port = port;
    this.inventoryItemPort = inventoryItemPort;
  }

  public Page<FocusRecord> execute(UUID userIdLogado, int page, int size) {
    return execute(userIdLogado, page, size, null);
  }

  public Page<FocusRecord> execute(UUID userIdLogado, int page, int size, @Nullable String scope) {
    int safePage = Math.max(page, 0);
    int safeSize = Math.min(Math.max(size, 1), 100);
    Page<FocusRecord> recordsPage = fetchPageByScope(userIdLogado, safePage, safeSize, scope);
    return enrichInventoryMetadata(recordsPage);
  }

  private Page<FocusRecord> fetchPageByScope(UUID userId, int page, int size, @Nullable String scope) {
    if (scope == null || scope.isBlank() || "ALL".equalsIgnoreCase(scope.trim())) {
      return port.findAllByUserId(userId, page, size);
    }
    return switch (scope.trim().toUpperCase(Locale.ROOT)) {
      case "PRODUCTIVE" -> port.findAllProductiveByUserId(userId, page, size);
      case "INVENTORY" -> port.findAllInventoryByUserId(userId, page, size);
      default -> throw new DomainValidationException(
          "Escopo de registros de foco inválido: " + scope + ". Use ALL, PRODUCTIVE ou INVENTORY.");
    };
  }

  private Page<FocusRecord> enrichInventoryMetadata(Page<FocusRecord> recordsPage) {
    if (inventoryItemPort == null || recordsPage == null || recordsPage.isEmpty()) {
      return recordsPage;
    }

    List<UUID> itemIds = recordsPage.getContent().stream()
        .map(record -> record.getInventoryItemId().orElse(null))
        .filter(Objects::nonNull)
        .distinct()
        .toList();

    if (itemIds.isEmpty()) {
      return recordsPage;
    }

    Map<UUID, InventoryItem> itemsById = inventoryItemPort.findAllByIds(itemIds).stream()
        .collect(Collectors.toMap(InventoryItem::getId, Function.identity(), (a, b) -> a));

    if (itemsById.isEmpty()) {
      return recordsPage;
    }

    return recordsPage.map(record -> record.getInventoryItemId()
        .map(itemsById::get)
        .map(item -> record.withInventoryItemMetadata(
            item.getNameSnapshot(),
            item.getIconSnapshot().orElse(null),
            item.getStatus()))
        .orElse(record));
  }
}
