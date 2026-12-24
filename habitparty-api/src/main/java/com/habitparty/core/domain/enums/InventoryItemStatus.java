package com.habitparty.core.domain.enums;

public enum InventoryItemStatus {
  AVAILABLE, // Item comprado, pronto para ser usado
  CONSUMED,  // Item não visível na mochila, apenas para registro no histórico
  IN_FOCUS,  // Item atrelado ao FocusRecord
  DISCARDED  // Item não visível na mochila, apenas para registro no histórico
}
