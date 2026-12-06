package com.habitparty.application.usecases.focus;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.habitparty.application.ports.FocusRecordRepository;
import com.habitparty.application.ports.TaskRepository;
import com.habitparty.core.domain.entities.focus.FocusRecord;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.exceptions.ResourceNotFoundException;

@Service
@Transactional(readOnly = true)
public class GetFocusRecordsByTaskUseCase {
  private final FocusRecordRepository port;
  private final TaskRepository taskPort;

  public GetFocusRecordsByTaskUseCase(FocusRecordRepository port, TaskRepository taskPort) {
    this.port = port;
    this.taskPort = taskPort;
  }

  public static final int DEFAULT_PAGE_SIZE = 10;
  public static final int MAX_PAGE_SIZE = 50;

  public Page<FocusRecord> execute(UUID userIdLogado, UUID taskId, int page) {
    return execute(userIdLogado, taskId, page, DEFAULT_PAGE_SIZE);
  }

  public Page<FocusRecord> execute(UUID userIdLogado, UUID taskId, int page, int size) {
    Task task = taskPort.findById(taskId)
        .orElseThrow(() -> new ResourceNotFoundException("Tarefa não encontrada."));
    task.validateOwnership(userIdLogado);

    int safePage = Math.max(page, 0);
    int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    return port.findAllByTaskId(taskId, safePage, safeSize);
  }
}
