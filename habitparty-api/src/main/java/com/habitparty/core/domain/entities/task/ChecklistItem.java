package com.habitparty.core.domain.entities.task;

import java.util.UUID;

import com.habitparty.core.domain.entities.OwnedByUser;
import com.habitparty.core.exceptions.DomainValidationException;

public class ChecklistItem implements OwnedByUser {
  public static final int MAX_NAME_LENGTH = 40;

  private UUID id;
  private UUID taskId;
  private UUID userId;
  private String name;
  private boolean isCompleted;
  private int orderIndex;
  private boolean autoCompleted;

  public ChecklistItem(UUID id, UUID taskId, UUID userId, String name, boolean isCompleted) {
    this(id, taskId, userId, name, isCompleted, 0, false);
  }

  public ChecklistItem(
      UUID id,
      UUID taskId,
      UUID userId,
      String name,
      boolean isCompleted,
      int orderIndex,
      boolean autoCompleted) {
    this.id = id;
    this.taskId = taskId;
    this.userId = userId;
    this.name = name;
    this.isCompleted = isCompleted;
    this.orderIndex = Math.max(0, orderIndex);
    this.autoCompleted = isCompleted && autoCompleted;
  }

  public void toggle() {
    this.isCompleted = !this.isCompleted;
    this.autoCompleted = false;
  }

  public void setCompleted(boolean completed) {
    this.isCompleted = completed;
    if (!completed) {
      this.autoCompleted = false;
    }
  }

  public void markAutoCompleted() {
    this.isCompleted = true;
    this.autoCompleted = true;
  }

  public void revertAutoCompleted() {
    if (this.autoCompleted) {
      this.isCompleted = false;
      this.autoCompleted = false;
    }
  }

  public static String validateAndSanitizeName(String rawName) {
    if (rawName == null || rawName.trim().isEmpty()) {
      throw new DomainValidationException("O nome do item não pode ser vazio.");
    }
    String trimmed = rawName.trim();
    if (trimmed.length() > MAX_NAME_LENGTH) {
      throw new DomainValidationException("O nome deve ter até " + MAX_NAME_LENGTH + " caracteres.");
    }
    return trimmed;
  }

  public void updateName(String newName) {
    this.name = validateAndSanitizeName(newName);
  }

  public UUID getId() {
    return id;
  }

  public UUID getTaskId() {
    return taskId;
  }

  public UUID getUserId() {
    return userId;
  }

  public String getName() {
    return name;
  }

  public boolean isCompleted() {
    return isCompleted;
  }

  public int getOrderIndex() {
    return orderIndex;
  }

  public void setOrderIndex(int orderIndex) {
    this.orderIndex = Math.max(0, orderIndex);
  }

  public boolean isAutoCompleted() {
    return autoCompleted;
  }
}
