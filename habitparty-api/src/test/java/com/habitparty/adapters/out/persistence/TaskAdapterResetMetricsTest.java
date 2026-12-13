package com.habitparty.adapters.out.persistence;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.habitparty.adapters.out.persistence.entities.HabitJpaEntity;
import com.habitparty.adapters.out.persistence.mappers.ChecklistItemMapper;
import com.habitparty.adapters.out.persistence.mappers.TaskMapper;
import com.habitparty.adapters.out.persistence.repository.ChecklistItemJpaRepository;
import com.habitparty.adapters.out.persistence.repository.TaskJpaRepository;
import com.habitparty.application.ports.projections.FocusableTaskDTO;
import com.habitparty.core.domain.entities.task.Habit;
import com.habitparty.core.domain.entities.task.Task;
import com.habitparty.core.domain.enums.task.TaskDifficulty;
import com.habitparty.core.domain.enums.task.TaskType;

@ExtendWith(MockitoExtension.class)
class TaskAdapterResetMetricsTest {

  @Mock
  private TaskJpaRepository taskJpaRepository;
  @Mock
  private ChecklistItemJpaRepository checklistJpaRepository;
  @Mock
  private TaskMapper taskMapper;
  @Mock
  private ChecklistItemMapper checklistMapper;

  private TaskAdapter taskAdapter;

  @BeforeEach
  void setUp() {
    taskAdapter = new TaskAdapter(
        taskJpaRepository,
        checklistJpaRepository,
        taskMapper,
        checklistMapper);
  }

  @Test
  @DisplayName("Deve resetar métricas de Habit, Daily e Task para o usuário sem apagar tarefas")
  void shouldResetHabitDailyAndTaskFocusMetricsForUser() {
    UUID userId = UUID.randomUUID();

    taskAdapter.resetMetricsByUserId(userId);

    InOrder order = inOrder(taskJpaRepository);
    order.verify(taskJpaRepository).resetHabitMetricsByUserId(userId);
    order.verify(taskJpaRepository).resetDailyMetricsByUserId(userId);
    order.verify(taskJpaRepository).resetTaskFocusMetricsByUserId(userId);
    verifyNoMoreInteractions(taskJpaRepository, checklistJpaRepository);
  }

  @Test
  @DisplayName("Não deve consultar checklist_item ao carregar apenas tarefas do tipo HABIT")
  void shouldSkipChecklistQueryWhenLoadingOnlyHabits() {
    UUID userId = UUID.randomUUID();
    UUID habitId = UUID.randomUUID();
    HabitJpaEntity habitEntity = HabitJpaEntity.builder()
        .id(habitId)
        .userId(userId)
        .taskType(TaskType.HABIT)
        .build();

    Task mappedHabit = mock(Habit.class);
    when(taskJpaRepository.findRecurringTasksByUserIds(List.of(userId))).thenReturn(List.of(habitEntity));
    when(taskJpaRepository.findById(habitId)).thenReturn(Optional.of(habitEntity));
    when(taskMapper.toDomain(habitEntity, List.of())).thenReturn(mappedHabit);

    List<Task> recurring = taskAdapter.findRecurringTasksByUserIds(List.of(userId));
    Optional<Task> single = taskAdapter.findById(habitId);

    assertEquals(1, recurring.size());
    assertEquals(mappedHabit, single.orElseThrow());
    verify(checklistJpaRepository, never()).findAllByTaskIds(anyCollection());
  }

  @Test
  @DisplayName("findFocusableTasksByWorkspaceIds deve resolver piso efetivo (base HARD 1x e piso pago de Afazer reaberto) e folga em Diárias")
  void shouldResolveEffectiveBaselineEffortInFocusableTasks() {
    UUID userId = UUID.randomUUID();
    UUID wsId = UUID.randomUUID();
    UUID colId = UUID.randomUUID();
    UUID dailyId = UUID.randomUUID();
    UUID restDayDailyId = UUID.randomUUID();
    UUID reopenedTodoId = UUID.randomUUID();
    LocalDate tuesday = LocalDate.of(2026, 12, 8); // Terça-feira

    Object[] dailyRow = new Object[] {
        dailyId, "Estudar", TaskType.DAILY, "Hoje", "W1", 40, 2,
        colId, wsId, null, null, TaskDifficulty.HARD, null, null
    };
    Object[] restDayDailyRow = new Object[] {
        restDayDailyId, "Academia", TaskType.DAILY, "Rotina", "W1", 0, 0,
        colId, wsId, null, null, TaskDifficulty.MEDIUM, null, null,
        LocalDate.of(2026, 12, 1),
        com.habitparty.core.domain.enums.task.DailyRepeatType.WEEKLY,
        1,
        new Object[] { com.habitparty.core.domain.enums.task.DailyDaysOfWeek.MONDAY,
            com.habitparty.core.domain.enums.task.DailyDaysOfWeek.WEDNESDAY },
        null
    };
    Object[] reopenedTodoRow = new Object[] {
        reopenedTodoId, "Projeto Longo", TaskType.TODO, "Sprint", "W1", 510, 10,
        colId, wsId, null, null, TaskDifficulty.HARD, 6, TaskDifficulty.HARD
    };

    when(taskJpaRepository.findFocusableTaskProjections(userId, List.of(wsId)))
        .thenReturn(List.of(dailyRow, restDayDailyRow, reopenedTodoRow));

    List<FocusableTaskDTO> result = taskAdapter.findFocusableTasksByWorkspaceIds(userId, List.of(wsId), tuesday);

    assertEquals(3, result.size());
    assertEquals("HARD", result.get(0).difficulty());
    assertEquals(1, result.get(0).effortUnits());
    assertTrue(result.get(0).scheduledToday());
    assertFalse(result.get(1).scheduledToday());
    assertEquals("HARD", result.get(2).difficulty());
    assertEquals(6, result.get(2).effortUnits());
    assertTrue(result.get(2).scheduledToday());
  }
}
