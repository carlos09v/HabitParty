import type { components } from "@/api/schema";
import type { IconOption } from "@/types/ui";

export type FocusIconOption = IconOption;

export type FocusActivityResponseDTO =
  components["schemas"]["FocusActivityResponseDTO"];
export type FocusActivityDeletionSummaryResponseDTO =
  components["schemas"]["FocusActivityDeletionSummaryResponseDTO"];
export type CreateFocusActivityDTO =
  components["schemas"]["CreateFocusActivityDTO"];
export type UpdateFocusActivityDTO =
  components["schemas"]["UpdateFocusActivityDTO"];
export type UpdateFocusActivityOrderDTO =
  components["schemas"]["UpdateFocusActivityOrderDTO"];

export type FocusRecordResponseDTO =
  components["schemas"]["FocusRecordResponseDTO"] & {
    inventoryQueueItemId?: string | null;
    inventoryQueueItemTitle?: string | null;
    completedQueueItemId?: string | null;
    rewardQueueItemId?: string | null;
    queueItemTitleSnapshot?: string | null;
  };
export type FocusSummaryResponseDTO =
  components["schemas"]["FocusSummaryResponseDTO"];
export type CreateFocusRecordDTO =
  components["schemas"]["CreateFocusRecordDTO"];
export type UpdateFocusRecordDTO =
  components["schemas"]["UpdateFocusRecordDTO"];

export type FocusRecordType = "POMO" | "STOPWATCH";
export type FocusRecordsScope = "ALL" | "PRODUCTIVE" | "INVENTORY";
export type FocusInventoryItemStatus =
  | "AVAILABLE"
  | "CONSUMED"
  | "IN_FOCUS"
  | "DISCARDED";

export interface FocusActivity {
  id: string;
  name: string;
  icon: string;
  orderIndex: number;
  recordType: FocusRecordType;
  targetTimeMinutes?: number;
  createdAt?: string;
  linkedColumnIds?: string[];
}

export interface FocusColumnOption {
  id: string;
  workspaceId: string;
  workspaceName: string;
  name: string;
  icon?: string | null;
  orderIndex: number;
  isVisible: boolean;
  includeInFocus: boolean;
  linkedFocusActivityId?: string | null;
  isReadOnly: boolean;
}

export interface FocusRecord {
  id: string;
  userId?: string;
  focusActivityId?: string;
  activityName?: string;
  activityIcon?: string;
  inventoryItemId?: string;
  itemName?: string;
  itemIcon?: string;
  itemStatus?: FocusInventoryItemStatus;
  rewardQueueItemId?: string;
  queueItemTitleSnapshot?: string;
  taskId?: string;
  taskNameSnapshot?: string;
  notes?: string;
  startTime: string;
  endTime: string;
  recordType: FocusRecordType;
  completedPomos?: number;
  pomoTargetMinutes?: number;
  durationMinutes: number;
  xpEarned?: number;
  coinsEarned?: number;
  rewardLocked?: boolean;
  taskLinkLocked?: boolean;
}

export interface FocusableTaskItem {
  id: string;
  title: string;
  type: "daily" | "todo";
  columnTitle?: string;
  workspaceName?: string;
  totalFocusMinutes?: number;
  todayFocusMinutes?: number;
  focusCyclesCount?: number;
  completed?: boolean;
  columnId?: string;
  workspaceId?: string;
  linkedFocusActivityId?: string | null;
  dueDate?: string | null;
  dueToday?: boolean;
  overdue?: boolean;
  lastFocusedAt?: string | null;
  lastFocusActivityId?: string | null;
  recentFocusedAtByActivityId?: Record<string, string> | null;
  difficulty?: string | null;
  effortUnits?: number;
  scheduledToday?: boolean;
}

export type FocusPeriodTab = "HOJE" | "TOTAL" | "ANALISE";

export interface FocusMetrics {
  todayRecordsCount: number;
  totalRecordsCount: number;
  activeStreakDays: number;
  totalActiveDays: number;
  todayXp: number;
  totalXp: number;
  todayGold: number;
  totalGold: number;
  todayFocusMinutes: number;
  totalFocusMinutes: number;
  todayPomosCount: number;
  totalPomosCount: number;
  todayAverageMinutes: number;
  totalAverageMinutes: number;
}

export interface FocusSummaryData extends FocusMetrics {
  globalTodayProductiveMinutes: number;
  globalTodayRewardableMinutes: number;
  todayDurationByActivityId: Record<string, number>;
  weekDurationByActivityId: Record<string, number>;
  totalDurationByActivityId: Record<string, number>;
  dailyMinutes: Record<string, number>;
}

export interface WeeklyFocusDayData {
  dayLabel: string; // "Dom", "Seg", etc.
  fullDate: string;
  minutes: number;
  heightPercent: number;
  isToday: boolean;
}

export interface FocusActiveTarget {
  type: "activity" | "inventory" | "task";
  id: string;
  name: string;
  icon?: string;
  targetMinutes?: number;
  remainingSeconds?: number;
  packageLevel?: string;
  /** ID da tarefa vinculada (quando Macro Atividade + Micro Tarefa, ou foco direto na Tarefa) */
  taskId?: string;
  /** Título da tarefa vinculada */
  taskName?: string;
}

export type FocusPhase = "WORK" | "SHORT_BREAK" | "LONG_BREAK";

export interface FocusTimerState {
  isActive: boolean;
  isPaused: boolean;
  mode: FocusRecordType;
  phase?: FocusPhase;
  secondsRemaining: number;
  totalDurationSeconds: number;
  elapsedSeconds: number;
  completedCycles: number;
  hasTriggeredOvertimeAlert?: boolean;
  target: FocusActiveTarget | null;
}
