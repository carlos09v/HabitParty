# Surface Brief: `/tasks` (`TasksPage` — Board & List)

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline (aligned 1:1 with `/dashboard` and `/focus` shared modals).
- **Primary Job:** Structural organization of Habits, Dailies, and To-Dos across Kanban board columns or compact list views, workspace scoping, inline capture, checklists, effort elevation, and detailed editing.

## Structural Anatomy

1. **Header & Workspace Toolbar:**
   - Flat `.app-card` `WelcomeCard` (Lucide `Check` bullets without clipart, light-safe `hover:bg-danger-500/10` dismiss trigger and `text-gold-ink dark:text-gold` modal confirmation highlight).
   - `FilterBar` + `RoutineFilterPopover`: hairline search (`kbd /`), analogous active trigger/pills, tabular counter, zero glow; paired with `ViewModeSelector`, `BoardAlignmentSelector`, `APP_ACTION_SECONDARY` `Columns x/y` & `+ New list`, and sole warm-gold `PrimaryActionButton` (`+ New task`).
   - Contextual banners (`WorkspaceReadOnlyBanner`, `WorkspaceSearchHintBanner`, `HiddenColumnsSearchBanner`) use flat `.app-card` framing.
2. **Kanban Board Columns & List View:**
   - Second-layer columns (`bg-surface/65 dark:bg-surface/35`, `1px` border) with loose Lucide icons, monospace `APP_SECTION_COUNT`, neutral `ColumnFocusBadge` (`text-tiny`), solid `h-1.5` progress bars (`bg-emerald-500 dark:bg-emerald-400` at 100%, `bg-primary dark:bg-primary-light` in progress matching `ListCard`), analogous `?columnId` selection rings, and opaque `bg-background` sticky headers in `RoutineTaskList` (`0` backdrop-blur).
   - `RoutineQuickAddForm`: aligned 1:1 with `DashboardQuickAddBar` (`Afazer → Diária → Hábito` selector order and `bg-primary text-on-primary` inline submit button so `+ New task` keeps exclusive gold emphasis).
3. **Cards, Shared Controls & Drag States:**
   - `RoutineTaskCard`: flat `.app-card` retaining the `3px` semantic left bar (`border-l-[3px]`), selected highlight using surface tint + top/right/bottom analogous borders (`border-y-primary/65 border-r-primary/65`), analogous `isToday` pill (`bg-primary/12 text-primary dark:text-primary-light`), mode-aware badges (`info` vs. `gold`), and functional `shadow-xl` drag overlays (with `transition-none!` and zero tilt/scale).
   - `BoardEmptyState` mirrors `DashboardEmptyWorkspace`; `TasksSkeleton` mirrors the exact board anatomy on route entry.
4. **Drawer, Popover & Shared Editors:**
   - `SlideOverDrawer` focuses its outer dialog panel (`tabIndex={-1}`); `RoutineColumnsDrawer` avoids duplicate upgrade banners when archived-column banner is active.
   - `CreateBoardColumnModal`, `CreateTaskModal` (`TaskTypeTabs` preserved semantic colors), `TaskDetailsPopover` (`TaskDetailsHeader` clean `Select size="xs" active={false}`, `TaskDetailsFooter` anchored `⋯`, `TaskFocusEffortMeter`, `TaskDetailsFocusSection`), `TaskFocusHistoryModal` (4-KPI hairline strip + opaque day dividers), `TaskModalsHost` / `PartialReversalWarningBox` (`font-mono tabular-nums`, `focus-visible:outline-hidden`, `text-label-g`), `ChecklistEditor`, `RichTextDescriptionEditor`, `FilterPopoverShell` (`focus:outline-hidden`), and `WeekDaysIndicator` all run clean Operate styling with `motion-safe:animate-spin` and zero `Sparkles`.
