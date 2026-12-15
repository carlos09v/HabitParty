import type { LucideIcon } from "lucide-react";
import type { components } from "@/api/schema";

export type PageTransactionHistoryResponseDTO = Omit<
  components["schemas"]["PageTransactionHistoryResponseDTO"],
  "content" | "summary"
> & {
  content?: TransactionHistoryResponseDTO[];
  summary?: TransactionHistorySummaryDTO;
};

export type TransactionHistoryResponseDTO =
  components["schemas"]["TransactionHistoryResponseDTO"] & {
    effortUnits?: number | null;
    checklistCompleted?: boolean | null;
    reversedAt?: string | null;
    reversible?: boolean;
    noteEditable?: boolean;
  };

export interface ReverseTransactionResponseDTO {
  transactionId: string;
  transactionType: string;
  currentCoins: number;
  reversedAt?: string;
  restoredRewardId?: string;
  affectedInventoryItemId?: string;
}

export interface UpdateTransactionNoteResponseDTO {
  transactionId: string;
  description?: string | null;
}

export type TransactionHistorySummaryDTO =
  components["schemas"]["TransactionHistorySummaryDTO"] & {
    totalDurationMinutes?: number;
  };

export type HistoryTabId = "ALL" | "TASKS" | "SHOPPING" | "BACKPACK" | "FOCUS";

export type HistoryPeriodFilter =
  | "ALL"
  | "TODAY"
  | "7DAYS"
  | "30DAYS"
  | "THIS_MONTH"
  | "LAST_MONTH"
  | "CUSTOM";

export type HistoryDirectionFilter = "ALL" | "IN" | "OUT";

export type HistorySortOption =
  | "NEWEST"
  | "OLDEST"
  | "HIGHEST_GOLD"
  | "LOWEST_GOLD";

export type HistoryRewardTypeFilter =
  | "ALL"
  | "TIME_BASED"
  | "SINGLE_USE"
  | "MISTERY_BOX";

export type HistoryRewardCategoryFilter =
  | "ALL"
  | "ENTERTAINMENT"
  | "CONSTRUCTIVE"
  | "HOBBIES"
  | "DEVELOPMENT"
  | "WELLNESS"
  | "SHOPPING"
  | "LUCK";

export type HistoryEventTypeFilter =
  | "ALL"
  | "PENALTIES"
  | "HABIT_COMPLETED"
  | "DAILY_COMPLETED"
  | "TODO_COMPLETED"
  | "TASK_FAILED"
  | "BAD_HABIT_PENALTY"
  | "REWARD_BOUGHT"
  | "DEBT_PAID"
  | "ITEM_CONSUMED"
  | "ITEM_DISCARDED"
  | "MYSTERY_BOX_OPENED"
  | "FOCUS_COMPLETED"
  | "STREAK_RECOVERED";

export type HistoryStatusFilter = "ALL" | "ACTIVE" | "REVERSED";

export type HistoryVisibilityFilter = "VISIBLE" | "HIDDEN";

export interface HistoryTab {
  id: HistoryTabId;
}

export interface TransactionTypeStyle {
  borderClass: string;
  badgeClass: string;
  icon: LucideIcon;
}

export interface TransactionMetadata {
  label: string;
  displayName: string;
  displayDescription?: string;
  badgeClass: string;
  borderClass: string;
  secondaryBadgeClass?: string;
  icon: LucideIcon;
  isFocus: boolean;
  isRewardOrDebt: boolean;
  hasRewardMetadata: boolean;
  resolvedType: string;
  difficultyLabel: string | null;
  packageLabel: string | null;
  rewardTypeKey: "SINGLE_USE" | "TIME_BASED" | "MISTERY_BOX" | null;
  rewardTypeLabel: string | null;
  rewardTypeBadgeClass: string | null;
  rewardCategoryKey: string | null;
  rewardCategoryLabel: string | null;
  rewardCategoryBadgeClass: string | null;
  durationLabel: string | null;
  focusDurationLabel: string | null;
  displayTags: string[];
  formattedDate: string;
  formattedTime: string;
}

export interface TransactionDayGroup {
  dateKey: string;
  label: string;
  items: TransactionHistoryResponseDTO[];
}

export interface HistoryPageSummary {
  goldEarned: number;
  goldSpent: number;
  xpEarned: number;
  xpLost: number;
  totalCount: number;
  totalDurationMinutes: number;
}
