# Surface Brief: `/dashboard` (`DashboardPage`)

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline (including cross-surface `/tasks` integration sync).
- **Primary Job:** Daily triage across all Workspaces (or a filtered workspace), immediate routine check-in, quick task capture, quick Focus launch, and clear visibility into Streak & Daily Economy progress.

## Structural Anatomy

1. **Briefing Strip (`DashboardDailyBriefing.tsx`):**
   - Single `.app-card rounded-2xl` frame containing monospace date, clean `.display-heading` greeting (zero emojis, zero multi-color spans), `.editorial-prose` summary, plain overdue navigation link, mobile `< lg` `MobileProgressionMicroStrip`, and a single hairline-divided 4-KPI strip (`divide-y` / `md:divide-x`).
   - KPI icons and progress bars (`h-1.5`) track semantic meaning: Streak (orange flame icon, neutral hourly countdown honoring The Honesty Pact, actionable solid warm-gold `StreakRecoveryModal` CTA when recoverable), Tasks today (sky/emerald bar), Focus goal (sky/emerald bar matching `/focus`), and XP/Points (`Coins`/`Trophy` vs. `Zap`).
2. **Main Workspace Canvas (`DashboardMain.tsx`):**
   - `DashboardOnboardingGuide`: flat `.app-card` using monospace `01–04` numerals, analogous `bg-primary` completion indicators, and full-border highlight (zero one-sided gradient bars).
   - `DashboardListSummary`: `AppSectionHeader` + `APP_ACTION_SECONDARY` (`+ New list`) + `.app-card` `ListCard`/`DashboardColumnCard` items (`bg-emerald-500 dark:bg-emerald-400` on 100%, `bg-primary dark:bg-primary-light` in progress).
   - `DashboardTasksPanel`: `AppSectionHeader` with single workspace `PrimaryActionButton` (`+ New task`), analogous `TaskFilters` + clean `Select` (`active` prop without `!important`), opaque `.app-card` `DashboardQuickAddBar` (`Afazer → Diária → Hábito` order matching `RoutineQuickAddForm`, primary analogous `Adicionar` submit, `N` shortcut badge using `text-tiny`), and `TaskTable` + `TaskRow`.
   - `TaskRow`: maintains the scoped `3px` left border (`border-l-[3px]`) via `getTaskBorderClass`, `text-primary dark:text-primary-light` for `isToday` dates (aligned with Kanban `RoutineTaskCard`), `text-success-300 dark:text-emerald-300` on positive Habit scores, crisp hover on action menu without `!important`, and `motion-safe:animate-spin` loaders.
3. **Right Telemetry Rail (`DashboardSidebarRight.tsx` / `DashboardRightRail.tsx`):**
   - Second-layer neutral container (`bg-surface/65 dark:bg-popover/45 border-neutral-700/75 dark:border-white/9`, `w-[345px]` on `xl+`). Below `xl`, rendered via `.liquid-glass-pill` FAB + `.liquid-glass-drawer` overlay.
   - Widgets: `WeeklyCalendar` (`APP_SEGMENT_ACTIVE` / analogous today ring), `ActivitiesWidget` + `ActivityWidgetRow` (shared target indicator parity with `/focus`), `EconomyWidget` + `EconomyWeeklyChart` (`amber-500/gold` Adventure vs. `info` Essential solid bars paired with rose outflows), and `PartyWidget`.

## Entry & Shared Modals

- Route skeleton: `DashboardSkeleton.tsx` (`loading.tsx`) matching briefing strip, 2-column summary, table rows, and right rail.
- Shared modals invoked from `/dashboard`: `CreateTaskModal`, `TaskDetailsPopover`, `CreateBoardColumnModal`, `StreakRecoveryModal`, `TaskModalsHost` / `PartialReversalWarningBox`, `FocusActivityModal`, `DeleteFocusActivityModal`, `FocusManualRecordModal`, `SwitchFocusTargetModal`, `TaskFocusHistoryModal`.
