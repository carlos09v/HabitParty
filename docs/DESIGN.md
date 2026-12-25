---
name: HabitParty
description: Grounded cosmic Operate interface pairing disciplined dark purple and warm daylight alabaster with precision monospace telemetry and single-beacon warm gold momentum.
colors:
  primary: "rgb(124 58 237)"
  primary-dark: "rgb(73 22 166)"
  primary-light: "rgb(202 166 255)"
  on-primary: "rgb(255 255 255)"
  cosmic-bg: "rgb(33 4 89)"
  cosmic-surface: "rgb(51 24 102)"
  cosmic-surface-hover: "rgb(61 29 122)"
  cosmic-card: "rgb(55 29 106)"
  cosmic-card-hover: "rgb(63 33 120)"
  cosmic-popover: "rgb(37 18 75)"
  gold: "rgb(237 229 57)"
  gold-warm: "rgb(245 197 24)"
  gold-ink: "rgb(237 229 57)"
  on-gold: "rgb(27 24 36)"
  info-cyan: "rgb(0 194 255)"
  magenta-pulse: "rgb(237 43 229)"
  success: "rgb(0 201 80)"
  warning: "rgb(254 154 0)"
  danger: "rgb(225 32 42)"
  neutral-ink: "rgb(249 248 252)"
  neutral-body: "rgb(228 224 237)"
  neutral-muted: "rgb(162 153 181)"
  neutral-border: "rgb(60 55 74)"
typography:
  display:
    fontFamily: "Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
    fontSize: "2.0625rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1.4375rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 500
    lineHeight: 1.5
  label:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.25
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontFeature: '"tnum" 1'
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.gold-warm}"
    textColor: "{colors.on-gold}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  button-secondary:
    backgroundColor: "{colors.cosmic-surface}"
    textColor: "{colors.neutral-ink}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  segment-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.md}"
    padding: "4px 8px"
  card-operate:
    backgroundColor: "{colors.cosmic-card}"
    textColor: "{colors.neutral-ink}"
    rounded: "{rounded.lg}"
    padding: "14px"
---

# Design System: HabitParty

## Overview

**Creative North Star: "The Grounded Cosmic Observatory"**

HabitParty pairs a deep cosmic-violet & alabaster-slate foundation with disciplined **Operate** editorial restraint. Across authenticated work (`/dashboard`, `/tasks`, `/focus`, `/rewards`, `/inventory`, `/history`, `/settings`, `/profile`, `/admin`), interfaces behave like quiet, reliable precision instruments: flat hairline-bordered containers, crisp monospace numbers, predictable control anatomy, and a single warm-gold primary beacon per viewport instead of neon glows, decorative blurs, clipart, or emoji noise.

Two visual registers share one token foundation without leaking into each other: **Persuade / Showcase** (`Landing`, `Auth` right-hand showcase) brings restrained `Bricolage Grotesque` editorial presence and scoped 20/80 `.liquid-glass` framing; **Operate / Read** (`Auth` left column, `/dashboard`, `/tasks`, `/focus`, `/rewards`, `/inventory`, `/history`, `/settings`, `/profile`, `/admin`, `/firstStep`, plus `/profile/[username]` and `/help` in calm `Read` editorial mode) strips chrome away so users move quickly through routines, timers, reward catalogs, data tables, showcases, admin consoles, settings panels, and reference guides across 7 inverted light/dark themes. Detailed per-surface compositions and route contracts live in `.impeccable/surfaces/` (covering all core routes plus `onboarding.md` and `global-chrome.md`).

**Key Characteristics:**
- Inverted 7-theme CSS token architecture (`globals.css` + `themes.css`) where semantic contrast scales flip cleanly between dark and daylight themes, plus local dark overrides on `.tooltip-dark` and Focus `.zen-dimmed-dark`.
- Single elevation `.app-card` surfaces in Operate views (`0px` blur, hairline border only, zero hover lifts or aura glows) in the default **Clean** (`CLEAN`) interface style, paired with an optional, free, account-synced **Colorful** (`COLORFUL`) intermediary layer (`data-ui-style="colorful"`, `@custom-variant colorful`, configured in `/settings?tab=appearance` via `UiStyleSettings` and `PATCH /users/ui-style`) that adds restrained theme-tinted `.app-card` gradients, colored borders, pill counters, and richer `.cosmic-ambient-main` orbs across all 7 themes without sacrificing legibility or adding AI clipart/blur stacks.
- Dual-mode 1:1 visual parity: Adventure Mode warms telemetry accents (`amber-500` / `--color-gold`), while Essential Mode signals focus & rewards with calibrated ocean cyan (`--color-info`), keeping identical geometry and hierarchy.
- Analogous theme-primary ownership (`--color-primary` + `--color-on-primary`) for active tabs, selected filters, calendars, and navigation pills, isolating `--color-gold-warm` strictly for the main forward CTA.

## Colors

HabitParty maintains a frozen 7-theme semantic palette defined in `habitparty-web/src/app/globals.css` and `habitparty-web/src/app/styles/themes.css` across four Free palettes (`dark`, `light`, `dark-knight`, `solar-parchment`) and three VIP palettes (`cyberpunk-neon`, `forest-ranger`, `royal-gold`).

### Primary
- **Cosmic Violet (`--color-primary` / `--color-primary-light`):** Core brand action and analogous selection ink/fill across active tabs (`APP_SEGMENT_ACTIVE`), active filter triggers (`Select`), date `"Today"` tags, calendar selections, switches, and progress tracks (`#7C3AED` dark / `#6D28D9` light, adapting dynamically in Obsidian Cobalt, Pine Teal, Midnight Cyan, Emerald Canopy, and Imperial Amber themes). Paired strictly with crisp white `--color-on-primary` (`>= 5.1:1` contrast across all 7 themes).

### Secondary
- **Warm Horizon Gold (`--color-gold-warm` / `--color-gold` / `--color-gold-ink`):** Complementary action beacon reserved exclusively for the workspace primary CTA (`PrimaryActionButton`, `APP_ACTION_PRIMARY`, `+ New Reward`, `Start Focus`, empty-state primary creation, urgent streak recovery, and modal confirm actions) plus Adventure Mode progression highlights (`--color-gold-ink` ensures WCAG ink contrast in light themes).
- **Precision Cyan (`--color-info`):** Dedicated Essential Mode telemetry accent (`Credits`, `Points`, focus timer rings and bars in Productivity mode) and Overtime / Calendar Event markers.

### Tertiary
- **Reward Magenta (`--color-magenta`):** Scoped specifically to leisure redemption pulse telemetry and subtle cosmic ambient backdrops (`.cosmic-ambient-main`).
- **Semantic Status Family:** Restrained emerald greens (`--color-success-300` / `emerald-500`) for `100%` completion, restorative Pomodoro breaks, and positive Habit scores (`>= 0`); warm amber (`--color-warning-500`) for streaks and partial-reversal warnings; rose/danger reds (`text-danger-500 dark:text-rose-400`) for overdue items, errors, and destructive confirmations.

### Neutral
- **Contextually Inverted Neutral Scale (`neutral-50..neutral-900`):** Dark themes map crisp readable inks (`neutral-50..200`) over obsidian/deep-violet backgrounds (`--color-background` -> `--color-surface` -> `--color-card` -> `--color-popover`). Light themes (`html.light`) invert `neutral-50` to dark ink (`rgb(30 30 42)`) and push `neutral-700..900` into pale borders/dividers.
- **Dark Hairline Glass-Free Separation:** `.app-card` uses opaque `--color-card` with subtle neutral border in light mode, and translucent `--color-surface` (`55%`) with translucent white border (`9%`) in dark mode, paired with real `divide-y` / `divide-x` borders inside KPI strips.

### Named Rules
**The One CTA Rule.** Warm gold (`--color-gold-warm` / `--color-gold`) may appear on at most one primary momentum action per workspace view (`+ New Task` on Dashboard/Tasks, `+ New Reward` on Rewards, `Start Focus` on the Focus stage, active form save in `/settings`, primary support CTA in `/help`). Secondary toolbars, filter tabs (`FilterTabStrip`, `InventoryContainer`, `HistoryFilters`, `SettingsNavTabs`), segmented controls, active chips, export triggers (e.g., Export CSV on `/history` using `APP_ACTION_SECONDARY`), card/row catalog actions (`CatalogPrimaryActionButton`: analogous `--color-primary`, semantic rose for debts, emerald for depleted coupons), and inline submit buttons (`RoutineQuickAddForm`, `DashboardQuickAddBar`) use analogous `--color-primary` or neutral hairline styling so primary actions never fight for attention.

**The Dual-Mode Focus Rule.** Active focus rings, timer arcs, linear focus bars, active target borders, and XP/Credit KPI accents automatically adapt between Adventure Mode (`amber-500` in light / `--color-gold` in dark) and Essential Mode (`sky-700` ink / `--color-info` cyan graphics). Neither mode renders muddy fallback styling.

**The Gold-Graphic Line-Only Rule.** Never apply `bg-gold-graphic` or `stroke-gold-graphic` to filled progress bars, checkboxes, SVG timer arcs, or solid chart columns (light-mode calibration renders `--color-gold-graphic` muddy brown at `>= 3:1` thin-stroke lightness). Use vibrant `bg-amber-500 dark:bg-gold` / `stroke-amber-500 dark:stroke-gold` (or `--color-info` in Essential mode) for fills and strokes, reserving `--color-gold-graphic` strictly where thin neutral-contrast strokes require it.

## Typography

**Display Font:** `Bricolage Grotesque` (weights `600`, `700`) via `--font-display` (`.display-heading` with balanced wrapping)
**Body Font:** `Plus Jakarta Sans` (default weight `500` globally via `--font-weight-normal: 500`, `400` in `.editorial-prose`) via `--font-sans`
**Label/Mono Font:** `JetBrains Mono` (weights `500`, `600`) via `--font-mono` (`.metric-value` with `tabular-nums`)

**Character:** Editorial confidence meets dense operational legibility. Setting the base body weight to Medium (`500`) prevents small labels from looking washed out against deep purple surfaces, while reserving `Bricolage Grotesque` strictly for top-level titles preserves scannable hierarchy in dense tables and boards.

### Hierarchy
- **Display** (`700`, `33px` `--text-headline-s` or page hero scale, balanced wrap): Landing headlines, Auth headings, and top-level `.display-heading` Operate titles (`DashboardDailyBriefing`, `WelcomeCard`, empty workspace headings).
- **Headline / Section** (`700`, `19px`–`23px` `--text-subtitle-s` / `--text-subtitle-m`): `AppSectionHeader` titles (`23px` / `19px`), modal headers, and drawer headings.
- **Title / Card** (`600`–`700`, `13px`–`16px` `--text-body-s` / `--text-body-m`): Task card titles, activity titles, form labels, and table cells.
- **Body / Editorial** (`400` via `.editorial-prose` or `500`, `13px`, `1.5` line-height, `65–75ch` measure on prose): Multi-line descriptions, briefings, and onboarding subtitles.
- **Label & Micro Scale** (`600`, `--text-label-g` `11px`, `--text-tiny` `10px`, `--text-label-m` `9px`, `--text-label-s` `8px`, `normal` sentence case): Badges, metadata, weekdays, and `.metric-label` (`12px` / `0.75rem`, weight `600`, neutral crisp ink). Zero arbitrary pixel font sizes (`text-[10px]`, `text-[11px]`).
- **Tabular Telemetry** (`600` native weight, `tabular-nums`, `-0.01em` tracking via `.metric-value` or `font-mono tabular-nums`): KPI numerals, Pomodoro/stopwatch clocks (`24:59`), XP/Gold counts, due timestamps, section counters, chart tooltips, and percentages. Never apply synthetic `font-black` over `JetBrains Mono` (only `500` and `600` are loaded).

### Named Rules
**The Editorial Restraint Rule.** Never use `Bricolage Grotesque` inside UI buttons, segmented controls, KPI badges, cards, or table labels, and avoid gratuitous `uppercase tracking-wider` eyebrow chrome over Operate sections and sidebar panels. Sentence case communicates calm authority.

**The Tabular Telemetry Rule.** Every quantitative readout — timer digits, XP/Coins, Points/Credits, fractional progress (`3/5`), minutes, streaks, and chart scales — must render with monospace `tabular-nums` (`.metric-value` or `font-mono tabular-nums`) so ticking timers and dynamic filters never cause horizontal jitter.

## Layout

Authenticated workspaces occupy a locked desktop viewport frame (`100dvh`, vertical flex on mobile, row with fixed `256px` left `Sidebar` on desktop `lg+`, and independent scrollable `<main>` canvas).

- **Content Padding & Rhythm:** Operate views use compact uniform outer padding (`14px` mobile -> `16px` tablet -> `20px` horizontal / `16px` vertical desktop) and clean `12px`–`16px` vertical stack gaps (`gap-3.5 sm:gap-4`).
- **Dual-Pane / Rail Architecture:** `/dashboard` and `/focus` pair a fluid main working canvas (`flex-1 min-w-0`) with a dedicated right telemetry rail (`345px` wide on `xl+`) set on a distinct subtle second layer (`bg-surface/65` light / `popover/45` dark, `1px` border). Below `xl`, rails adapt via either a `.liquid-glass-pill` floating action trigger + `.liquid-glass-drawer` (`/dashboard`) or an accessible segmented tablist switch (`/focus`).
- **Container-Driven & Structural Breakpoints:** Components adapt structurally rather than fluid-scaling typography (`@container` container queries in task toolbars and catalog row grids, collapsible responsive columns, virtual/compact Kanban layouts vs. full table view). Interactive controls enforce comfortable coarse-pointer touch targets (`min-w-9 min-h-9` / `min-w-11 min-h-11` via `pointer-coarse:`).

### Named Rules
**The Fixed-Frame Shell Rule.** Workspace routes maintain a stable, scroll-contained viewport frame (`h-dvh overflow-hidden` shell + `overscroll-contain` scroll containers + `viewportFit: "cover"` for iOS safe-area insets) with structural SSR loading skeletons (`DashboardSkeleton`, `TasksSkeleton`, `FocusSkeleton`, `RewardsSkeleton`, `InventorySkeleton`, `HelpSkeleton`, `HistorySkeleton`, `SettingsSkeleton`, `ProfileSkeleton`, `AdminSkeleton`, `OnboardingSkeleton`, `AuthSkeleton`) mirroring final card grids (`0` `<RouteLoading />` screen spinners remain anywhere in the app; `RouteLoading.tsx` has been retired).

**The Touch, Keyboard & Compact-Viewport Floor.** Every Operate/Read route must pass these measurable gates before shipping:
1. **Hit Targets (WCAG 2.5.8 AA):** Minimum `24×24px` (`min-w-6 min-h-6` / `size-6`, or expanded hit pseudo-element `before:-inset-1 pointer-coarse:before:-inset-2.5` on compact `Switch` tracks) on fine pointers and `pointer-coarse:min-w-9/10/11` (`36–44px`) on touch for every button, inline clear `X`, `#tag` filter chip, range slider thumb/track, `InfoTooltip` trigger, tab button, `APP_ACTION_*`, and menu trigger.
2. **Visible Focus (WCAG 2.4.7) & Forced Colors:** Every interactive control — including `[role="menuitem"]`, `Input`/`Textarea`/`DatePicker`, `Select` clear/filter controls, segmented view switches, filter pills, and modal/popover triggers — uses `focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring` (never bare `outline-none`, which overrides `@media (forced-colors: active)` in `@layer base`).
3. **Mobile Input Zoom Guard:** Every `<input>` and `<textarea>` (including inline number fields and `ConfirmationModal` typed confirmation inputs) renders at least `16px` (`text-base sm:text-xs` or `text-base sm:text-body-s`) on narrow viewports so iOS Safari never auto-zooms on focus.
4. **Hover-Safe Actions & Touch Affordances:** Secondary card/row triggers that fade out at rest on desktop must scope hiding to `[@media(hover:hover)]:opacity-0` (never `sm:opacity-0`), and touch-visible edit badges (e.g., avatar photo trigger) use `md:hidden pointer-coarse:flex` so tablets (`>= 768px`) keep clear affordances.
5. **Valid Semantics, ARIA Hygiene & Live Regions:** Never nest headings (`<h2>`, `<h3>`) or block elements inside `<button>` or `<label>` (use phrasing content, sibling stretched `<button className="absolute inset-0">`, or `htmlFor` + `aria-describedby`), never leave `role="tabpanel"` pointing at a hidden/unmounted tablist, emit `aria-controls` only when the controlled panel is mounted, always name every `role="radiogroup"` (`ariaLabel` / `aria-labelledby`), use plain `<div>` (not `<section>`/`role="region"`) for multi-open accordions, keep `aria-pressed` button labels static, link `InfoTooltip` popovers via `aria-describedby={tooltipId}`, give floating popovers with links focus entry + `restoreFocusOnEscape: true`, and announce filtered counts/settings changes/FIFO replacements via `aria-live="polite"`.
6. **Readable Floor & Contrast Without Opacity Wash:** Keep `text-label-g` (`11px`) as the minimum floor for descriptions, emails, instructions, hints, and interactive labels (reserving `text-tiny` `10px` strictly for compact numeric counters/badges and avoiding `text-label-m` `9px` for copy). Never layer `opacity-55`–`opacity-85` over `text-neutral-400` for locked VIP/achievement/cosmetic states — express lock state through muted surface/border styling plus an explicit `<span className="sr-only">` requirement notice, and ensure stacked responsive table labels use `--color-neutral-300` (WCAG `>= 4.5:1` across all 7 themes including `dark + colorful`).
7. **Sidebar-Aware Layouts, Scrollable Strips & Safe Areas:** Remember that on `lg` (`1024px`) the fixed `256px` `Sidebar` leaves only `768px` for `<main>`. Prefer `@container` queries (`@xl:`, `@2xl:`, `@3xl:`, `@4xl:`, `@6xl:`) or `xl:` over `md:`/`lg:` for multi-column cards/grids/support bars/pyramids, never lock wide action clusters with `shrink-0` without `max-w-full min-w-0` (enforced in `AppSectionHeader` and `FriendCodeCard`), and apply `.horizontal-scroll-fade py-1 px-1` plus active-tab `scrollIntoView({ inline: "nearest", block: "nearest" })` to horizontal mobile tab/filter strips (`SettingsNavTabs`, `ShowcaseTabs`, `FilterTabStrip`, `HelpChangelogSection`) so scroll overflow is visible and focus rings never clip. Fixed bottom sheets and fullscreen `<dialog>` overlays apply `pb-[max(1rem,env(safe-area-inset-bottom))]`.
8. **External vs. Internal Link Signifiers & Anchors:** Reserve `ArrowUpRight` / `ExternalLink` and `<span className="sr-only"> (opens in a new tab)</span>` strictly for `target="_blank"` external links; internal `<Link>` CTAs use `ArrowRight`. Always give stacked `.responsive-table-2xl` prose cells `data-stack-block="true"` so long descriptions stack left-aligned instead of right-aligning.

## Elevation & Depth

HabitParty Operate surfaces are **flat-by-default**: hierarchy relies on clean surface polarity steps (`background` -> second-layer `surface` rails/columns -> `card` items -> `popover` overlays) and `1px` hairline borders, never drop-shadow stacks or glowing radial orbs behind cards.

- **Single-Layer Cards (`.app-card`):** Zero box shadows and zero glow effects at rest or on hover. Semantic boundaries use crisp `1px` tint shifts (or a `3px` left border indicator strictly on dense scannable rows/cards in `TaskRow`, `RoutineTaskCard`, and `HistoryRow`). Never override `.app-card`'s base surface with translucent background washes (`bg-gold/5`, `bg-amber-500/4`, `bg-emerald-500/4`, `bg-rose-500/6`, `bg-danger-500/8`).
- **20/80 Liquid Glass Isolation:** Refractive `.liquid-glass*` classes (`color-mix` + calibrated Fresnel rims + `html.light` contrast calibration) are permitted **strictly** on floating focal showcase plates (Landing hero, scrolled navbar capsule, Auth showcase) and mobile floating overlays (navigation drawer, Dashboard right-rail FAB & slide-over drawer), with opaque fallbacks for `prefers-reduced-transparency` and missing `backdrop-filter`.
- **Functional Lift Only:** Elevated `shadow-xl` / `shadow-2xl` is restricted strictly to true floating overlays (`BaseModal`, `Popover`, `Select` portals, `TaskDetailsPopover`, `FilterPopoverShell`) and active `@dnd-kit` drag overlays (`RoutineColumn`, `RoutineTaskCard`, `TaskRow`, `GamifiedItemCard`, `ItemRow` using `transition-none!` without decorative `rotate-1` / `scale-102` distortion).

### Named Rules
**The Flat-By-Default Rule.** In the default **Clean** (`CLEAN`) interface style, never add `shadow-glow-*`, zero-offset neon halos (`shadow-[0_0_*]`), ambient radial light orbs, background gradients (`bg-linear-*`), or hover scaling (`hover:scale-*`) to cards, timer rings, difficulty dots, charts, buttons, or modal badges in Operate mode. State changes happen through crisp hairline border shifts, solid semantic color fills, or restrained icon/badge chips — never by washing an entire `.app-card` (`GamifiedItemCard`, `ItemRow`, `ListCard`, `AccountResetCard`, `MysteryBoxRouletteModal`, `ShowcaseContainer` banners) in a translucent tint (`bg-gold/5`, `bg-amber-500/4`, `bg-rose-500/6`, `bg-emerald-500/4`), and transient inline `<output>`/`role="alert"` banners omit `.app-card` rather than stacking tint over it. Expressive theme-tinted gradients and soft card elevation are opt-in and isolated strictly under `[data-ui-style="colorful"]` (`@custom-variant colorful`), restricted to authenticated `(main)` and `(onboarding)` areas so Landing and Auth remain unified (even in Colorful mode, `APP_ACTION_PRIMARY` and `APP_ACTION_VIP` carry zero `shadow-glow-gold-*` halos). Collectible RPG avatar frames (`avatarFrames.ts`) on `/profile` showcase are the sole scoped exception permitted to emit outer glow rings.

**The Zero-Blur Dense-List Rule.** Never place `backdrop-blur-*` on scrollable sticky headers, dense task lists, Kanban columns, activity feeds, ledger bulk bars, or filter toolbars. Sticky day dividers in `TaskFocusHistoryModal`, `RoutineTaskList`, `FocusRecentRecords`, and `HistoryTable` stay opaque (`bg-surface dark:bg-popover` or `bg-background`).

## Shapes

HabitParty combines structured precision rectangles with clean functional pills:
- **Outer Section Frames & Hero Stage Cards:** `16px` (`rounded-2xl`) for briefing panels, Kanban/task section containers, and the main Focus stage card.
- **Work Cards, Columns, Modals & Inputs:** `12px` (`rounded-xl`) for `.app-card` task cards, focus activity cards, KPI grids, right-rail panels, and `<dialog>` containers.
- **Buttons, Dropdowns, Select Triggers & Inner Chips:** `8px` (`rounded-lg`) for `APP_ACTION_*`, `Select` triggers/menus, segmented tab buttons (`6px`–`8px`), and micro icon controls (`6px` `rounded-md` / `rounded-lg`).
- **Status Pills & Progress Tracks:** `9999px` (`rounded-full`) reserved exclusively for status indicators, reward/yield pills, switch tracks, circular timer dots, and thin `6px` (`h-1.5`) linear progress bars.
- **Scoped Scanning Edge Bar:** Task rows (`TaskRow`), Kanban task cards (`RoutineTaskCard`), and dense ledger rows (`HistoryRow` / `HistorySkeleton`) preserve a single sharp `3px` left border (`border-l-[3px]`) via `getTaskBorderClass` / `metadata.borderClass` for instant peripheral scanning of difficulty, urgency, or transaction type across dense lists. Do not reuse this bar on generic cards or alert boxes.
- **Clean SVG Geometry:** `FocusStageTimerCircle` renders one continuous `9px` SVG stroke arc (`strokeLinecap="round"`) over a crisp hairline track with zero double-circle ambient halo blur.

## Components

Every interactive primitive in `habitparty-web/src/components/ui/` follows unified hover, focus (`outline-hidden` + high-contrast `--color-focus-ring`), active, disabled, loading (`motion-safe:animate-spin`), and error states across light and dark polarities.

### Buttons
Unified via `appActionStyles.ts` & `PrimaryActionButton.tsx`:
- **Primary (`APP_ACTION_PRIMARY` / `PrimaryActionButton`):** Warm horizon gold (`bg-gold-warm` + `text-on-gold`), bold `12px`, `6px 12px` (`px-3 py-1.5`), `8px` radius, flat color shifts on hover/active with zero `shadow-glow-gold-*` halos in both Clean and Colorful modes, reserved solely for the primary forward CTA.
- **Secondary (`APP_ACTION_SECONDARY`):** Card background with crisp `1px` neutral border, tactile hover border brightening, `600` weight — handles toolbar actions (`+ New list`, `Columns`), Zen bar controls, modal Cancel actions, and secondary triggers.
- **VIP Upgrade (`APP_ACTION_VIP`):** Subtle amber tint (`12%`) with crisp gold hairline border and `--color-gold-ink dark:text-gold` ink — strictly for explicit locked/upgrade controls without glowing shadows in either Clean or Colorful mode.
- **Ghost & Icon (`APP_ACTION_GHOST`, `APP_ICON_BUTTON`):** Transparent or compact square `28px` hairline (`44px` minimum target on coarse touch pointers) with light-safe subtle hover tint (`hover:bg-neutral-50/6`).

### Segmented Controls & Tabs
- **`APP_SEGMENT_CONTAINER` + `APP_SEGMENT_ACTIVE` / `SegmentedControl`:** Subtle hairline tray (`4px`–`6px` inner radius `rounded-lg`/`rounded-md`, `p-0.5` or `p-1`) with solid `--color-primary` background and crisp white `--color-on-primary` text on active selection, paired with neutral hoverable inactive tabs. Never uses solid yellow tabs or glowing bottom borders.

### Chips & Badges
- Status badges, phase pills, effort meters, streak pills, and 2h/8h cap pills use restrained translucent semantic fills (`8%`–`15%`), `1px` matching borders, clean Lucide icons (`10px`–`13px`), monospace values, and zero Unicode emojis.

### Cards / Containers
- Standardized on `.app-card` (`12px`–`16px` radius, `14px`–`16px` padding, `1px` border). Multi-stat readouts (Briefings, Focus Metrics Grid, Average Focus Strips, Focus History KPIs, Record Details Summary, Debt Partial Payment Summary) group inside **one** `.app-card` separated cleanly by `divide-x` / `divide-y` hairlines rather than nesting rounded mini-cards inside outer cards.

### Inputs / Fields
- `Input`, `Textarea`, `Select`, `DatePicker`, and `TimePicker` share crisp `1px` neutral hairline borders (`dark:border-white/18` in app, `dark:border-neutral-300/45` in auth), explicit `:focus-visible` rings, `outline-hidden`, and zero backdrop-blur.
- **`Select` (`variant="filter"`):** Supports explicit `size` (`"xs"` | `"sm"` | `"md"`) and `active?: boolean` props so callers like quick-add column pickers and workspace filters express idle vs. active states cleanly via props without `!important` class overrides.

### Navigation & Overlays
- **`BaseModal` & `ConfirmationModal`:** Portal-mounted native `<dialog>` top-layer primitives with automatic Esc, inert background isolation, pinned header + close button (`border-b` hairline, `z-10`), body-only scroll containment (`flex-1 min-h-0 overflow-y-auto overscroll-contain`, customizable via `bodyClassName` for fixed-toolbar list pickers or custom headers), semantic `headerIconVariant="plain"` option in editorial dialogs, and a closed typed `size` prop (`"sm" | "md" | "lg" | "xl"`, no arbitrary `maxWidth` string overrides):
  - **`sm` (`max-w-md` / `448px`, default):** Simple confirmations, destructive dialogs (`ConfirmationModal` default, `DeleteWorkspaceModal`), single-field forms (`CreateWorkspaceModal`), starter templates, `StreakRecoveryModal`, and the mobile `FilterBar` bottom sheet.
  - **`md` (`max-w-xl` / `576px`):** Search/filter selectors (`FocusStageTargetSelectorModal`), queue pickers/editors (`RewardQueueModal`, `InventoryQueuePickerModal`), multi-option decision modals (`SwitchFocusTargetModal`), single-column simulation forms (`DebtPartialPaymentModal`), and rich confirmations with embedded controls/summaries (`ConfirmationModal size="md"`, `DeleteFocusActivityModal`, `InventoryUseConfirmModal`).
  - **`lg` (`max-w-3xl` / `768px`):** Two-column desktop composite forms (`grid-cols-1 md:grid-cols-2`: `CreateTaskModal`, `FocusActivityModal`, `CreateBoardColumnModal`, `FocusManualRecordModal`, `RewardFormModal`), multi-column upgrade checkout (`UpgradePremiumModal`), KPI/history dialogs (`TaskFocusHistoryModal`, `AdminUserDetailModal`), and dense pickers/roulettes (`AvatarFramePickerModal`, `ShowcaseHighlightPickerModal`, `MysteryBoxRouletteModal`).
  - **`xl` (`max-w-4xl` / `896px`, exception):** Media/visual canvas previews (`ProfilePreviewCardModal`).
  - **The Modal Scale & Proportion Rule:** Never stack two independent logical groups (e.g., identity/config + linked lists/rules) into a narrow `sm` column or invent orphan intermediate widths (`max-w-sm`, `max-w-lg`, `max-w-2xl`). Promote composite forms to `lg` with `md:grid-cols-2` (`items-start`), confine scrolling to the modal body (or inner dense list via `bodyClassName="flex flex-col overflow-y-hidden"`), and standardize form footers with `border-t` + `flex-col-reverse sm:flex-row` (`APP_ACTION_SECONDARY` Cancel + `APP_ACTION_PRIMARY` Submit).
- **`SlideOverDrawer`:** Focuses its outer container (`tabIndex={-1}`) on open to keep keyboard navigation intact without forcing spurious close-button focus rings.
- **`Sidebar`, `SidebarNotificationsPopover` & `SidebarFocusWidgetBody`:** Sidebar section headings stay calm sentence case (`text-label-g`, never `uppercase tracking-wider`). Closed notification triggers and active focus widgets share the same neutral surface/border as `ThemeToggleBtn`; urgency belongs strictly inside the count pill (`danger` red only for overdue/hardcore debt, `warning` amber for reminders/streak risk/D-1 dailies, `primary` for remaining unread, neutral during active Focus `WORK`) or the small icon chip — never washing the entire trigger/widget card or pulsing icons continuously.
- **`AppToaster`, `CookieConsentBanner` & `UpgradePremiumModal`:** Render flat opaque hairline layers (`!bg-card dark:!bg-popover`) free of `shadow-glow-*` and `Sparkles`, using `APP_ACTION_PRIMARY` for the sole primary action (`Upgrade` checkout / Stripe portal / consent accept) and analogous `--color-primary` plan/payment option states.

### Telemetry & Focus Stage
- **`EconomyWeeklyChart` & `FocusWeeklyChart`:** Hairline bars and tooltips (`.tooltip-dark`), dual-mode bar coloring (Adventure `amber-500/gold` vs. Essential `info`), and zero animated bar scaling or glow shadows on hover/today state.

## Do's and Don'ts

### Do:
- **Do** enforce **The One CTA Rule**: reserve `--color-gold-warm` strictly for the main forward workspace action per context and modal submit actions.
- **Do** preserve **1:1 Essential Mode vs. Adventure Mode parity**: use `isGamified` to switch cleanly between Gold/XP/`Backpack` (`Coins`, `Trophy`) and `info` cyan/Credits/`Inventory` (`Clock`, `Zap`, `Package`) without hiding equivalent status badges.
- **Do** group adjacent KPIs in one `.app-card` with `divide-x` / `divide-y` hairlines and render all counts, durations, dates, and charts in `.metric-value` / `font-mono tabular-nums`.
- **Do** test every component in both Dark Cosmic and Light Daylight (`html.light`), verifying `--color-gold-ink` (never raw `text-gold`) on text links/badges and `hover:bg-neutral-50/6` (never `hover:bg-white/10`) on light cards.
- **Do** guard all spinners (`motion-safe:animate-spin`) and limit `motion-safe:animate-pulse` strictly to loading skeletons and at most one minimal live status dot on the active Focus stage (never pulsing icons, sidebar widgets, or static warning dots). Use `size-*` and Tailwind v4 canonical classes (`outline-hidden`, `bg-linear-*`), and inspect interactive focus visibility (`focus-visible:ring-focus-ring`).

### Don't:
- **Don't** add `Sparkles` icons as generic AI/magic ornament on buttons, inputs, tabs, XP badges, or cards (purged 100% across `Landing`, `Auth`, `/firstStep` onboarding, global `Sidebar` / `WorkspaceSwitcher` chrome, `UpgradePremiumModal` / subscription alerts, `FocusCouponQueueBar`, `IconPicker`, `SubmitButton`, `Loading`, `(main)/error.tsx`, `/dashboard`, `/tasks`, `/focus`, `/rewards`, `/inventory`, `/help`, `/history`, `/settings`, `/profile`, `/admin`, `FounderBadge`, and `UserStatusBadges` — preserving only backward-compatible icon map keys `{ id: "sparkles" }` in `REWARD_ICONS` / `ACHIEVEMENT_ICON_MAP`).
- **Don't** place decorative Unicode emojis in visible copy, tab `<title>` prefixes, badges, metrics, or toasts (`pt-BR` / `en` Maintain Honesty Pact parity with Lucide icons or clean typographic markers like `▶` / `❚❚`).
- **Don't** use `bg-gold-graphic` on filled bars, dots, or timer strokes, dim locked card text with `opacity-*` over `text-neutral-400`, drop readable copy below `11px` (`text-label-g`) / counters below `10px` (`--text-tiny`), or bypass `@theme` typography tokens with `text-[10px]` or `text-[11px]`.
- **Don't** override `.app-card` with translucent semantic tints (`bg-gold/5`, `bg-amber-500/4`, `bg-emerald-500/4`, `bg-rose-500/6`, `bg-danger-500/8`), tint entire inactive sidebar triggers/widgets, or emit `shadow-[0_0_*]` / `shadow-glow-*` zero-offset halos on Operate controls or `DIFFICULTY_DOT_COLORS` (except collectible showcase `avatarFrames.ts`).
- **Don't** stack `.liquid-glass*`, `backdrop-blur`, radial glow orbs, nested bento-cards-inside-cards, `uppercase tracking-wider` eyebrow chrome (`Sidebar`, `RewardGoalBanner`, `InventoryActiveCouponBanner` use sentence case), or `!important` utility overrides over controls.
- **Don't** pass arbitrary `maxWidth` strings or orphan modal widths (`max-w-sm`, `max-w-lg`, `max-w-2xl`) to `BaseModal` — always pick from the closed `size` scale (`"sm" | "md" | "lg" | "xl"`).
- **Don't** use full-screen spinner loaders (`RouteLoading.tsx` has been retired) where structural route skeletons (`DashboardSkeleton`, `TasksSkeleton`, `FocusSkeleton`, `RewardsSkeleton`, `InventorySkeleton`, `HelpSkeleton`, `HistorySkeleton`, `SettingsSkeleton`, `ProfileSkeleton`, `AdminSkeleton`, `OnboardingSkeleton`, `AuthSkeleton`) preserve entry geometry.
