package com.habitparty.application.usecases.focus;

import java.util.List;
import java.util.UUID;

import com.habitparty.core.domain.entities.focus.FocusActivity;

/**
 * Projeção de aplicação combinando a atividade de foco com os IDs das listas visíveis
 * vinculadas a ela, mantendo a composição dentro da camada de casos de uso.
 */
public record FocusActivityWithLinks(
    FocusActivity activity,
    List<UUID> linkedColumnIds
) {
  public FocusActivityWithLinks {
    linkedColumnIds = linkedColumnIds != null ? List.copyOf(linkedColumnIds) : List.of();
  }
}
