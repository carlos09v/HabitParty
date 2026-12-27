import type { components } from "@/api/schema";

// 1. DTOs Base (Direto do backend)
export type DashboardTaskDTO = components["schemas"]["DashboardTaskDTO"];
export type CreateTaskDTO = components["schemas"]["CreateTaskDTO"];
export type UpdateTaskDTO = components["schemas"]["UpdateTaskDTO"];
export type UpdateTaskOrderDTO = components["schemas"]["UpdateTaskOrderDTO"];
export interface TaskEffortSuggestion {
  focusedMinutes: number;
  currentDifficulty: TaskDifficultyOption;
  currentEffortUnits: number;
  suggestedDifficulty: TaskDifficultyOption;
  suggestedEffortUnits: number;
  deltaXp: number;
  deltaCoins: number;
}

export type TaskResponseDTO = components["schemas"]["TaskResponseDTO"] & {
  highestStreak?: number;
  autoUpgradedEffort?: TaskEffortSuggestion | null;
  todayRewardedCount?: number;
  hardcoreBonusEligibleFrom?: string;
  hardcoreBonusEligibleToday?: boolean;
  hardcoreBonusApplied?: boolean;
  hardcoreBonusQuotaUsedToday?: number;
  hardcoreBonusQuotaLimit?: number;
};
export type TaskDifficulty =
  | NonNullable<UpdateTaskDTO["difficulty"]>
  | "trivial"
  | "low"
  | "normal"
  | "high";
export type TaskType =
  | "habit"
  | "daily"
  | "todo"
  | NonNullable<CreateTaskDTO["taskType"]>;
export type BoardColumnResponseDTO =
  components["schemas"]["BoardColumnResponseDTO"];
export type ChecklistItem = components["schemas"]["ChecklistItemResponseDTO"];

// 2. Model UI (Entidade estendida com os estados locais do Componente)
export interface DashboardTask extends DashboardTaskDTO {
  isDragging?: boolean;
  isLoading?: boolean;
}

export interface Task
  extends Omit<TaskResponseDTO, "id" | "difficulty" | "effortSuggestion"> {
  id: string; // Ensure ID is required
  isDragging?: boolean;
  isLoading?: boolean;
  type: TaskType;
  title: string;
  category?: string;
  dueDate?: string;
  dueTime?: string;
  /** Horário opcional de início (HH:mm) para To-dos configurados como Evento. */
  startTime?: string;
  /** Horário opcional de término (HH:mm) para To-dos configurados como Evento. */
  dueEndTime?: string;
  /** Quando true, marca o Evento como "Dia inteiro" (em andamento durante todo o dia de vencimento). */
  isAllDay?: boolean;
  completed?: boolean;
  rewardXp?: number;
  rewardGold?: number;
  streak?: number;
  highestStreak?: number;
  positiveCount?: number;
  negativeCount?: number;
  /** Quantidade de registros positivos deste hábito já recompensados hoje (decaimento intradiário). */
  todayRewardedCount?: number;
  /** Data ISO a partir da qual o bônus Hardcore fica elegível (trava anti-atalho). */
  hardcoreBonusEligibleFrom?: string;
  /** Indica se a tarefa está elegível ao bônus Hardcore na data atual. */
  hardcoreBonusEligibleToday?: boolean;
  /** Quantidade de bônus Hardcore já utilizados pelo usuário hoje. */
  hardcoreBonusQuotaUsedToday?: number;
  /** Limite diário de bônus Hardcore por usuário (padrão: 3). */
  hardcoreBonusQuotaLimit?: number;
  importance?: HabitImportance;
  difficulty?: TaskDifficultyOption | string;
  columnId?: string;
  workspaceId?: string;
  workspaceName?: string;
  order?: number;
  isPenaltyApplied?: boolean;
  monthlyOption?: DailyRepeatMonthlyOption;
  sendEmailReminder?: boolean;
  emailReminderSent?: boolean;
  /** Indica se a recompensa de conclusão (XP/Ouro) já foi resgatada no ciclo/tarefa atual. */
  hasClaimedReward?: boolean;
  /** XP acumulado já pago neste Afazer (To-Do) para cálculo incremental ao reabrir. */
  claimedXp?: number;
  /** Moedas acumuladas já pagas neste Afazer (To-Do) para cálculo incremental ao reabrir. */
  claimedCoins?: number;
  /** Unidades de esforço acumuladas já pagas neste Afazer (To-Do). */
  claimedEffortUnits?: number;
  /** Maior dificuldade já remunerada neste Afazer (To-Do). */
  claimedDifficulty?: TaskDifficultyOption;
  /** Total acumulado de minutos dedicados em sessões de foco vinculadas a esta tarefa. */
  totalFocusMinutes?: number;
  /** Minutos produtivos de foco registrados hoje (no fuso do usuário) vinculados a esta tarefa. */
  todayFocusMinutes?: number;
  /** Total de ciclos de Pomodoro concluídos vinculados a esta tarefa. */
  focusCyclesCount?: number;
  /** Sugestão ativa do servidor para elevar o esforço da conclusão recente com base no foco real. */
  effortSuggestion?: TaskEffortSuggestion | null;
  /** Datas ISO (YYYY-MM-DD) recentes em que a tarefa Diária foi concluída (últimos 8 dias). */
  recentCompletedDates?: string[];
}

export type HabitImportance = "low" | "normal" | "high";

export interface BoardColumn {
  id: string;
  title: string;
  order: number;
  icon?: string;
  tasks: Task[];
  /** Controla se as tarefas desta coluna aparecem como vinculáveis no Modo Foco. */
  includeInFocus?: boolean;
  /** Atividade de Foco padrão vinculada a esta coluna (vínculo bidirecional Focus ↔ Tasks). */
  linkedFocusActivityId?: string | null;
  /** Quantidade total de tarefas da coluna no banco (inclui concluídas arquivadas quando excluídas do GET). */
  archivedTotalCount?: number;
  /** Quantidade de tarefas concluídas arquivadas ainda não carregadas nesta coluna. */
  archivedCompletedCount?: number;
}

export type TaskFilterType =
  | "today"
  | "all"
  | "active"
  | "completed"
  | "habit"
  | "daily"
  | "todo"
  | "next7days"
  | "this_month"
  | "nodate"
  | "overdue";

export type BoardScheduleFilter = "all" | "today" | "overdue";

export type BoardSortOption =
  | "manual"
  | "overdue"
  | "dueDate"
  | "priority"
  | "difficulty"
  | "reward";

// Estado dos filtros do Kanban
export interface BoardFilterState {
  taskType: "all" | TaskTypeOption;
  difficulty: "all" | TaskDifficultyOption;
  priority: "all" | TaskPriorityOption;
  status: "all" | "pending" | "completed";
  schedule: BoardScheduleFilter;
  hardcoreOnly: boolean;
  sortBy: BoardSortOption;
  tag: string | null;
}

export type {
  DashboardAdvancedFilters,
  TaskFiltersProps,
  TaskTableProps,
} from "@/types/dashboard";

// 3. Tipos e Enums para Formulários de Tarefas
export type TaskTypeOption = NonNullable<CreateTaskDTO["taskType"]>;
export type HabitTypeOption = NonNullable<CreateTaskDTO["habitType"]>;
export type ResetCounterOption = NonNullable<CreateTaskDTO["resetCounter"]>;
export type HabitImportanceOption = NonNullable<
  CreateTaskDTO["importanceType"]
>;
export type TaskDifficultyOption = NonNullable<CreateTaskDTO["difficulty"]>;
export type TaskPriorityOption = NonNullable<CreateTaskDTO["priority"]>;
export type ReminderTypeOption = NonNullable<CreateTaskDTO["reminderType"]>;
export type DailyRepeatTypeOption = NonNullable<CreateTaskDTO["repeatType"]>;
export type DailyDaysOfWeek = NonNullable<CreateTaskDTO["daysOfWeek"]>[number];
export type DailyRepeatMonthlyOption = NonNullable<
  CreateTaskDTO["monthlyOption"]
>;

export interface PartialReversalConfirmationData {
  requiredXp: number;
  availableXp: number;
  missingXp: number;
  requiredCoins: number;
  availableCoins: number;
  missingCoins: number;
  insufficientXp: boolean;
  insufficientCoins: boolean;
}

export interface PendingTaskUncheckConfirmation {
  task: Task;
  details: PartialReversalConfirmationData;
}
