package com.habitparty.application.usecases.focus;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.BoardColumnRepository;
import com.habitparty.application.ports.FocusActivityRepository;
import com.habitparty.core.domain.entities.BoardColumn;
import com.habitparty.core.domain.entities.focus.FocusActivity;

@Service
@Transactional(readOnly = true)
public class GetFocusActivitiesUseCase {
  private final FocusActivityRepository port;
  private BoardColumnRepository boardColumnPort;

  public GetFocusActivitiesUseCase(FocusActivityRepository port) {
    this.port = port;
  }

  @Autowired(required = false)
  public void setBoardColumnPort(BoardColumnRepository boardColumnPort) {
    this.boardColumnPort = boardColumnPort;
  }

  public List<FocusActivity> execute(UUID userIdLogado) {
    return port.findAllByUserIdOrderByOrderIndex(userIdLogado);
  }

  public List<FocusActivityWithLinks> executeWithLinks(UUID userIdLogado) {
    List<FocusActivity> activities = execute(userIdLogado);
    if (activities.isEmpty() || boardColumnPort == null) {
      return activities.stream()
          .map(act -> new FocusActivityWithLinks(act, List.of()))
          .toList();
    }

    Map<UUID, List<UUID>> columnIdsByActivityId = boardColumnPort.findAllByUserId(userIdLogado).stream()
        .filter(col -> col.getLinkedFocusActivityId() != null && col.isVisible() && col.isIncludeInFocus())
        .collect(Collectors.groupingBy(
            BoardColumn::getLinkedFocusActivityId,
            Collectors.mapping(BoardColumn::getId, Collectors.toList())));

    return activities.stream()
        .map(act -> new FocusActivityWithLinks(
            act,
            columnIdsByActivityId.getOrDefault(act.getId(), List.of())))
        .toList();
  }
}
