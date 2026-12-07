import { create } from "zustand";
import {
  type ActivityPeriodOption,
  DASHBOARD_ITEMS_PER_PAGE,
  DASHBOARD_PAGE_SIZE_OPTIONS,
  DEFAULT_DASHBOARD_ADVANCED_FILTERS,
} from "@/constants/dashboard";
import type { DashboardAdvancedFilters } from "@/types/dashboard";
import type { TaskFilterType } from "@/types/task";
import { replaceUrlSearchParams } from "@/utils/urlParams";

const DASHBOARD_PREFS_STORAGE_KEY = "habitparty_dashboard_prefs_v1";

const VALID_SORT_OPTIONS = new Set<DashboardAdvancedFilters["sortBy"]>([
  "default",
  "dueDate",
  "difficulty",
  "priority",
  "reward",
]);

const VALID_ACTIVITY_PERIODS = new Set<ActivityPeriodOption>([
  "today",
  "this_week",
  "this_month",
]);

const VALID_PAGE_SIZES = new Set<number>(DASHBOARD_PAGE_SIZE_OPTIONS);

interface PersistedDashboardPreferences {
  itemsPerPage: number;
  hideCompleted: boolean;
  sortBy: DashboardAdvancedFilters["sortBy"];
  activityPeriod: ActivityPeriodOption;
}

function readPersistedDashboardPreferences(): Partial<PersistedDashboardPreferences> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_PREFS_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    const result: Partial<PersistedDashboardPreferences> = {};

    if (
      typeof record.itemsPerPage === "number" &&
      VALID_PAGE_SIZES.has(record.itemsPerPage)
    ) {
      result.itemsPerPage = record.itemsPerPage;
    }
    if (typeof record.hideCompleted === "boolean") {
      result.hideCompleted = record.hideCompleted;
    }
    if (
      typeof record.sortBy === "string" &&
      VALID_SORT_OPTIONS.has(
        record.sortBy as DashboardAdvancedFilters["sortBy"],
      )
    ) {
      result.sortBy = record.sortBy as DashboardAdvancedFilters["sortBy"];
    }
    if (
      typeof record.activityPeriod === "string" &&
      VALID_ACTIVITY_PERIODS.has(record.activityPeriod as ActivityPeriodOption)
    ) {
      result.activityPeriod = record.activityPeriod as ActivityPeriodOption;
    }

    return result;
  } catch {
    return null;
  }
}

function writePersistedDashboardPreferences(
  prefs: PersistedDashboardPreferences,
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      DASHBOARD_PREFS_STORAGE_KEY,
      JSON.stringify(prefs),
    );
  } catch {
    // localStorage indisponível ou bloqueado
  }
}

interface DashboardFilterStoreState {
  activeFilter: TaskFilterType;
  selectedDate: string | null;
  searchQuery: string;
  itemsPerPage: number;
  hasHydratedPreferences: boolean;
  mobileDrawerCloseSeq: number;
  advancedFilters: DashboardAdvancedFilters;
  calendarWeekOffset: number;
  activityPeriod: ActivityPeriodOption;
  setFilter: (filter: TaskFilterType) => void;
  setSelectedDate: (date: string | null) => void;
  hydrateFromUrl: (filter: TaskFilterType, date: string | null) => void;
  hydratePreferences: () => void;
  setSearchQuery: (query: string) => void;
  setItemsPerPage: (size: number) => void;
  requestMobileDrawerClose: () => void;
  setAdvancedFilters: (
    updater:
      | DashboardAdvancedFilters
      | ((prev: DashboardAdvancedFilters) => DashboardAdvancedFilters),
  ) => void;
  resetAdvancedFilters: (options?: { preservePreferences?: boolean }) => void;
  setCalendarWeekOffset: (updater: number | ((prev: number) => number)) => void;
  setActivityPeriod: (period: ActivityPeriodOption) => void;
  resetAll: () => void;
}

export const useDashboardFilterStore = create<DashboardFilterStoreState>(
  (set, get) => ({
    activeFilter: "today",
    selectedDate: null,
    searchQuery: "",
    itemsPerPage: DASHBOARD_ITEMS_PER_PAGE,
    hasHydratedPreferences: false,
    mobileDrawerCloseSeq: 0,
    advancedFilters: DEFAULT_DASHBOARD_ADVANCED_FILTERS,
    calendarWeekOffset: 0,
    activityPeriod: "today",
    setFilter: (activeFilter) => set({ activeFilter, selectedDate: null }),
    setSelectedDate: (selectedDate) => set({ selectedDate }),
    hydrateFromUrl: (activeFilter, selectedDate) =>
      set({ activeFilter, selectedDate }),
    hydratePreferences: () => {
      if (get().hasHydratedPreferences) return;
      const persisted = readPersistedDashboardPreferences();
      if (!persisted) {
        set({ hasHydratedPreferences: true });
        return;
      }
      set((state) => ({
        hasHydratedPreferences: true,
        itemsPerPage: persisted.itemsPerPage ?? state.itemsPerPage,
        activityPeriod: persisted.activityPeriod ?? state.activityPeriod,
        advancedFilters: {
          ...state.advancedFilters,
          hideCompleted:
            persisted.hideCompleted ?? state.advancedFilters.hideCompleted,
          sortBy: persisted.sortBy ?? state.advancedFilters.sortBy,
        },
      }));
    },
    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setItemsPerPage: (itemsPerPage) => {
      set({ itemsPerPage });
      const next = get();
      writePersistedDashboardPreferences({
        itemsPerPage: next.itemsPerPage,
        hideCompleted: next.advancedFilters.hideCompleted,
        sortBy: next.advancedFilters.sortBy,
        activityPeriod: next.activityPeriod,
      });
    },
    requestMobileDrawerClose: () =>
      set((state) => ({
        mobileDrawerCloseSeq: state.mobileDrawerCloseSeq + 1,
      })),
    setAdvancedFilters: (updater) => {
      set((state) => ({
        advancedFilters:
          typeof updater === "function"
            ? updater(state.advancedFilters)
            : updater,
      }));
      const next = get();
      writePersistedDashboardPreferences({
        itemsPerPage: next.itemsPerPage,
        hideCompleted: next.advancedFilters.hideCompleted,
        sortBy: next.advancedFilters.sortBy,
        activityPeriod: next.activityPeriod,
      });
    },
    resetAdvancedFilters: (options) => {
      if (options?.preservePreferences) {
        set((state) => ({
          advancedFilters: {
            ...DEFAULT_DASHBOARD_ADVANCED_FILTERS,
            hideCompleted: state.advancedFilters.hideCompleted,
            sortBy: state.advancedFilters.sortBy,
          },
        }));
        return;
      }
      set({ advancedFilters: DEFAULT_DASHBOARD_ADVANCED_FILTERS });
      const next = get();
      writePersistedDashboardPreferences({
        itemsPerPage: next.itemsPerPage,
        hideCompleted: next.advancedFilters.hideCompleted,
        sortBy: next.advancedFilters.sortBy,
        activityPeriod: next.activityPeriod,
      });
    },
    setCalendarWeekOffset: (updater) =>
      set((state) => ({
        calendarWeekOffset:
          typeof updater === "function"
            ? updater(state.calendarWeekOffset)
            : updater,
      })),
    setActivityPeriod: (activityPeriod) => {
      set({ activityPeriod });
      const next = get();
      writePersistedDashboardPreferences({
        itemsPerPage: next.itemsPerPage,
        hideCompleted: next.advancedFilters.hideCompleted,
        sortBy: next.advancedFilters.sortBy,
        activityPeriod: next.activityPeriod,
      });
    },
    resetAll: () => {
      set({
        activeFilter: "today",
        selectedDate: null,
        searchQuery: "",
        itemsPerPage: DASHBOARD_ITEMS_PER_PAGE,
        hasHydratedPreferences: false,
        advancedFilters: DEFAULT_DASHBOARD_ADVANCED_FILTERS,
        calendarWeekOffset: 0,
        activityPeriod: "today",
      });
    },
  }),
);

export function syncDashboardFilterUrl(
  nextFilter: TaskFilterType,
  nextDate: string | null,
) {
  replaceUrlSearchParams((params) => {
    if (nextDate) {
      params.set("date", nextDate);
    } else {
      params.delete("date");
    }
    params.set("filter", nextFilter);
    params.delete("page");
  });
}
