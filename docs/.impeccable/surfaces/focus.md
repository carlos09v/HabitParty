# Surface Brief: `/focus` (`FocusPage`)

- **Impeccable Mode:** `Operate`
- **Status:** Refactored Operate baseline (Fases 1–6 verified).
- **Primary Job:** Execute distraction-free Pomodoro or open-ended stopwatch focus blocks tied to Activities, Task Checklists/Commitments, or Leisure Coupons across Desktop Stage, fullscreen Zen Mode, and Picture-in-Picture (`FocusPipWidget`).

## Structural Anatomy

1. **Shell, Navigation & Route Skeleton (`FocusContainer`, `FocusMain`, `FocusSkeleton`, `loading.tsx`):**
   - Renders over `.cosmic-ambient-main` (`bg-background` removed from `FocusContainer`) with standard Operate padding (`p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`).
   - Mobile `< xl` tab switcher (`Palco | Métricas`) uses `APP_SEGMENT_CONTAINER` / `APP_SEGMENT_ACTIVE` / `APP_SEGMENT_INACTIVE` with a mode-aware running dot indicator.
   - Entry loading state uses `FocusSkeleton` + `FocusSidebarRightSkeleton` (zero full-screen spinner).
   - `ContextualBackButton` uses `APP_ACTION_GHOST`; return-item balance badge uses `font-mono` mode-aware styling; `catalogMetrics.calculateFocusWelcomeStats` uses `isGamified ? Backpack : Package`.
2. **Focus Hero Stage (`FocusHeroStage` + `stage/*`):**
   - Flat `.app-card rounded-2xl` stage surface (zero top spotlight orb, gradients, or glow shadows). Active running, break, and overtime states register via sharp `1px` semantic borders and subtle `4%–5%` flat background tints.
   - `FocusStageHeaderBar`: clean dot status pill (`motion-safe:animate-pulse`, plain text badge free of emojis), `APP_SEGMENT_*` mode switcher (`Pomodoro | Cronômetro`), `APP_ACTION_SECONDARY` utility controls (`Áudio`, `Timer`, `Flutuante`, `Modo Zen`) with primary analogous active states, and `APP_ACTION_GHOST` target switcher.
   - `FocusStageTimerCircle`: single crisp `9px` SVG arc over hairline track (`stroke-amber-500 dark:stroke-gold` in Adventure / `stroke-info` in Essential; green in Break; cyan in Overtime), `font-semibold` `JetBrains Mono tabular-nums` clock, neutral readable pills, and mode-aware cycle dots without halo blur or hover scaling.
   - `FocusTimerActionButtons`: sole warm-gold CTA (`bg-gold-warm`) on `Start Focus`, light-safe emerald controls for Break/Complete, flat hairline Reset, zero shadows/glow.
   - `FocusDurationPresets` (`APP_SEGMENT_ACTIVE`), `FocusSessionNotesField` (`FileText` icon), `FocusStageTaskSlot` (calm dashed link button + `font-mono` effort pill), `FocusDailyYieldBadge` (`ShieldAlert`/`TrendingDown` + `font-mono`), `FocusSessionCapBadge` (`Coins` Adventure / `Clock` Essential + `font-mono`), `FocusStageAudioControls` & `FocusTimerSettingsPopover` (analogous primary selectors, `accent-primary` sliders, `APP_ACTION_VIP` ambient unlock).
3. **Activities & Backpack Catalog (`FocusActivitiesSection`, `FocusBackpackSection`, `FocusCard`):**
   - `AppSectionHeader` + `APP_SECTION_COUNT` + `APP_ACTION_SECONDARY` / `APP_ACTION_VIP` (`+ Nova Atividade`) + `APP_ACTION_GHOST` (`/inventory` link) + calm dashed empty card with `Target`.
   - `FocusCard`: flat `.app-card` with 3-state clarity (`isSelected` analogous primary metric filter, `isActiveTarget` mode-aware `amber-500/gold` vs. `info` border/tint, `isStagedTarget` neutral hairline, `@dnd-kit` functional `shadow-xl`), `Ticket` icon replacing `Sparkles`, and `isGamified ? Backpack : Package` fallback.
4. **Right Telemetry Rail (`sidebar-right/*`):**
   - Second-layer rail shell aligned 1:1 with `DashboardRightRail` (`bg-surface/65 dark:bg-popover/45 border-neutral-700/75 dark:border-white/9`), analogous active-filter banner (`bg-primary/10 border-primary/40`), `APP_SEGMENT_*` period (`Hoje | Total | Análise`) and scope (`Todos | Foco | Mochila`) switchers.
   - `FocusMetricsGrid` + `FocusStatCard`: flat `.app-card` time hero (`Timer` + `.metric-value text-2xl`) and hairline-divided 2×2 KPI grid without duplicate `<Flame />` icons.
   - `FocusDailyGoalEditor` (`bg-info` / `emerald` `h-1.5` bar replacing `bg-gold-graphic`), `FocusDailyYieldMeter`, `FocusWeeklyChart` (mode-aware bars aligned with `EconomyWeeklyChart` & `.tooltip-dark`), `FocusAnalyticsPanel` (single 3-column `divide-x` `.app-card` replacing nested average cards), `FocusActivityDistribution`, `FocusRecentRecords` (opaque sticky day dividers with zero `backdrop-blur`), and `FocusRecordDetailsPopover` (`APP_ACTION_PRIMARY` save button with `<Check />`, single `divide-x` summary card).
5. **Zen Mode, PiP, Modals & Bilingual Honesty Copy:**
   - `FocusZenModeModal`: parity fix displaying `<FocusDailyYieldBadge />` in both Essential and Adventure modes, `color-mix` ambient glow restrained to `7%–8%`, `APP_ACTION_SECONDARY` top controls, and `<FileText />` + `bg-primary` indicator for session notes.
   - `FocusPipWidget`: mode-aware progress strip (`bg-info` vs. `bg-amber-500/dark:bg-gold`), `font-semibold` `JetBrains Mono` clock, `APP_ICON_BUTTON` controls.
   - `FocusStageTargetSelectorModal` (`Columns3` icons, `APP_SEGMENT_*` tabs/filters, calm `.app-card` rows, `bg-primary` selected state) and shared Focus modals (`FocusActivityModal`, `DeleteFocusActivityModal` with `Trophy`/`Zap`, `FocusManualRecordModal` + subfields + footer, `SwitchFocusTargetModal` with analogous recommended option) cleaned across `/focus`, `/dashboard`, and `/tasks`.
   - Zero decorative emojis across `pt-BR/focus.json`, `en/focus.json`, `focusTimerBrowser.ts`, and `layout.json` (`focusWidget.pip.*`), with clean tab `<title>` prefixes (`▶ Foco` / `▶ Focus`, `❚❚ Pausado` / `❚❚ Paused`, `Pausa` / `Break`, `+ Excedente` / `+ Overtime`) and strict 840-key bilingual parity.
