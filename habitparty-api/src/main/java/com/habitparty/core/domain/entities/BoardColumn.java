package com.habitparty.core.domain.entities;

import java.util.Optional;
import java.util.UUID;

import com.habitparty.core.exceptions.DomainValidationException;

public class BoardColumn implements OwnedByUser {
  private UUID id;
  private UUID userId; // FK
  private UUID workspaceId; // FK
  private String name;
  private int orderIndex;
  private String icon;
  private boolean isVisible; // Mochila de Columns
  private boolean includeInFocus;
  private UUID linkedFocusActivityId;

  public BoardColumn(UUID id, UUID userId, UUID workspaceId, String name, int orderIndex, String icon,
      boolean isVisible) {
    this(id, userId, workspaceId, name, orderIndex, icon, isVisible, true, null);
  }

  public BoardColumn(UUID id, UUID userId, UUID workspaceId, String name, int orderIndex, String icon,
      boolean isVisible, boolean includeInFocus, UUID linkedFocusActivityId) {
    this.id = id;
    this.userId = userId;
    this.workspaceId = workspaceId;
    this.name = name;
    this.orderIndex = orderIndex;
    this.icon = icon;
    this.isVisible = isVisible;
    this.includeInFocus = includeInFocus;
    this.linkedFocusActivityId = includeInFocus ? linkedFocusActivityId : null;
  }

  // Quando o usuário quiser guardar a lista na mochila, você chama esse método:
  public void hide() {
    this.isVisible = false;
  }

  // Quando quiser trazer de volta pra tela:
  public void show() {
    this.isVisible = true;
  }

  public void updateDetails(String newName, String newIcon) {
      if (newName != null && !newName.trim().isEmpty()) {
          this.name = newName;
      }
      if (newIcon != null && !newIcon.trim().isEmpty()) {
          this.icon = newIcon;
      }
  }

  public void updateFocusSettings(
      Boolean newIncludeInFocus,
      UUID newLinkedFocusActivityId,
      boolean clearLinkedFocusActivity) {
    if (Boolean.TRUE.equals(clearLinkedFocusActivity)) {
      this.linkedFocusActivityId = null;
    } else if (newLinkedFocusActivityId != null) {
      this.linkedFocusActivityId = newLinkedFocusActivityId;
      if (newIncludeInFocus == null) {
        this.includeInFocus = true;
      }
    }

    if (newIncludeInFocus != null) {
      this.includeInFocus = newIncludeInFocus;
    }

    if (!this.includeInFocus) {
      this.linkedFocusActivityId = null;
    }
  }

  public void linkFocusActivity(UUID focusActivityId) {
    this.linkedFocusActivityId = focusActivityId;
    if (focusActivityId != null) {
      this.includeInFocus = true;
    }
  }

  public void unlinkFocusActivity() {
    this.linkedFocusActivityId = null;
  }

  public void moveToWorkspace(UUID targetWorkspaceId, int newOrderIndex, boolean visible) {
    if (targetWorkspaceId == null) {
      throw new DomainValidationException("O ID do ambiente de destino é obrigatório.");
    }
    this.workspaceId = targetWorkspaceId;
    this.orderIndex = Math.max(0, newOrderIndex);
    this.isVisible = visible;
  }

  // --- Getters and Setters ---
  public UUID getId() {
    return id;
  }

  public void setId(UUID id) {
    this.id = id;
  }

  public UUID getUserId() {
    return userId;
  }

  public void setUserId(UUID userId) {
    this.userId = userId;
  }

  public UUID getWorkspaceId() {
    return workspaceId;
  }

  public void setWorkspaceId(UUID workspaceId) {
    this.workspaceId = workspaceId;
  }

  public String getName() {
    return name;
  }

  public void setName(String name) {
    this.name = name;
  }

  public Optional<String> getIcon() {
    return Optional.ofNullable(icon);
  }

  public void setIcon(String icon) {
    this.icon = icon;
  }

  public int getOrderIndex() {
    return orderIndex;
  }

  public void setOrderIndex(int order_index) {
    this.orderIndex = order_index;
  }

  public boolean isVisible() {
    return isVisible;
  }

  public void setVisible(boolean isVisible) {
    this.isVisible = isVisible;
  }

  public boolean isIncludeInFocus() {
    return includeInFocus;
  }

  public void setIncludeInFocus(boolean includeInFocus) {
    this.includeInFocus = includeInFocus;
    if (!includeInFocus) {
      this.linkedFocusActivityId = null;
    }
  }

  public UUID getLinkedFocusActivityId() {
    return linkedFocusActivityId;
  }

  public void setLinkedFocusActivityId(UUID linkedFocusActivityId) {
    this.linkedFocusActivityId = linkedFocusActivityId;
  }
}
