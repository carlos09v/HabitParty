# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

1. **The Pragmatic / Neurodivergent Executor (`Essential Mode`):**
   - Wants structure without fantasy jargon: calm executive hierarchy, unambiguous daily triage (`/dashboard`, `/tasks`), Pomodoro friction-breakers (`/focus`), and concrete Credits for real breaks without feeling like they are playing a game.
   - **Failure mode to avoid:** visual clutter, neon noise, childish phrasing, or hidden primary actions on task rows.
2. **The Systematic Adventurer (`Adventure Mode`):**
   - Motivated by RPG progression (`Novice`/`Novato` → `Legend`/`Lenda` lifetime XP tiers), Gold economies, streaks, collectible Profile PNG Cards, Annual Retrospectives, and calibrated RNG Mystery Boxes (`Basic`, `Premium`, `Epic`, `Legendary`).
   - **Failure mode to avoid:** dull monochrome spreadsheets that strip away progression milestones and celebratory reward signals.
3. **The Multi-Environment Power User (`Workspaces & Focus`):**
   - Separates Work, Study, and Personal routines into independent **Workspaces** (each with Kanban columns, hierarchical tags `>`, optional linked Focus activities, and read-only plan scoping), switching rapidly or viewing `"All Workspaces"` together on `/dashboard`.
   - **Failure mode to avoid:** losing workspace context, jarring re-fetches when switching filters, or burying Effort Elevation and Checklist milestones inside deep menus.
4. **The Skeptical Visitor (`Landing & Auth`):**
   - Has seen dozens of generic to-do apps and shallow gamified trackers. Needs clarity within seconds on how the 3:1 economy works, how Essential vs. Adventure modes adapt to their workflow, and how onboarding creates a usable workspace with low friction.

## Product Purpose

HabitParty is a bilingual (`pt-BR` / `en`), freemium SaaS productivity and gamification system built around an honest **~3:1 effort-to-leisure economy**: completed habits, dailies, to-dos, and focus sessions generate calibrated Credits/Gold and Points/XP used to unlock self-chosen leisure rewards without guilt.

> **Core Mechanism:** Convert honest daily discipline into calibrated currency via dual-profile workflows (**Essential Mode** or **Adventure Mode**) so leisure becomes transparently earned rather than impulsive procrastination.

## Positioning

Unlike manipulative habit trackers that manufacture synthetic urgency, unlimited farming, or one-size-fits-all RPG novelty, HabitParty treats the user as the sole steward of their reward shop (**The Honesty Pact**), backs every reward with anti-inflation mathematical caps, and delivers full **1:1 terminology parity** between an executive workspace (**Essential Mode**) and a progression-driven RPG journal (**Adventure Mode**).

## Operating Context

HabitParty runs as a fixed-viewport workspace web application (`habitparty-web/`) backed by a Spring Boot hexagonal API (`habitparty-api/`), organizing user routines across dedicated surfaces *(detailed UX/composition briefs live in `.impeccable/surfaces/`)*:

| Surface | Routes (`habitparty-web/src/app`) | Impeccable Mode | Primary Goal |
| :--- | :--- | :--- | :--- |
| **Marketing Landing** | `/`, `/[locale]` | **Persuade** | Explain the ~3:1 economy and dual modes cleanly; convert to sign-up or live demo. |
| **Authentication** | `/signIn`, `/signUp`, `/forgot-password`, `/reset-password`, `/verify-email` | **Operate** *(with Glass showcase)* | Complete auth/verification reliably with Turnstile protection and zero layout shift. |
| **Onboarding** | `/firstStep` | **Operate** *(verified Operate baseline; brief in `.impeccable/surfaces/onboarding.md`)* | Choose initial experience mode (`Essential` or `Adventure`) and starter routine. |
| **Core Operate Workspace** | `/dashboard`, `/tasks`, `/focus`, `/rewards`, `/inventory`, `/history`, `/settings`, `/profile`, `/admin` + global chrome *(verified Operate baselines; briefs in `.impeccable/surfaces/`)* | **Operate** | Execute daily triage, run Pomodoro/stopwatch & Zen/PiP focus sessions, manage reward catalogs/debts and Mystery Boxes, consume inventory items, audit the ledger, curate showcases & progression, administer platform metrics/users/maintenance, and customize workspaces. |
| **Public Profile & Help** | `/profile/[username]`, `/help` *(verified Read baselines; briefs in `.impeccable/surfaces/`)* | **Read** | Inspect shared achievements/stats/cards or consult system mechanics and rules. |

## Capabilities and Constraints

- **Monorepo Technical Stack:**
  - `habitparty-api/` — Java 25, Spring Boot 4.x, Hexagonal Architecture (Ports & Adapters), PostgreSQL + Flyway, Stripe, Resend, Google OAuth 2.0, stateless JWT + RBAC.
  - `habitparty-web/` — Next.js 16 (App Router, Turbopack), React 19, TypeScript strict, Tailwind CSS v4, Zustand, `next-intl` (`pt-BR`, `en`), Biome (`npm run lint`), Lucide Icons, Web Audio API.
- **Core Domain Mechanics (Never Simplify Away):**
  - **Three Routine Primitives:** **Habits** (*Low*, *Normal*, *High* importance with streak decay: Days 1–6 `100%`, Days 7–20 `75%`, Days 21+ `50%`); **Dailies** (weekday-scheduled commitments with `1x`–`5x` effort elevation via daily focus); **To-Dos** (optional due date/time, checklists up to 4 extra rewarded steps = `5x`, VIP **Calendar Events**, and up to `8x` cumulative Effort Elevation: `6x` at 100%, `7x`–`8x` at 50% soft cap).
  - **Hardcore Mode / Strict Deadline:** Non-negotiable tasks/dailies lock postponement when missed/overdue and apply a **50% penalty**.
  - **Focus Engine Safeguards:** Minimum **10 min** to earn rewards (`1 min` minimum to log to history); **120 min (2h)** rewardable cap per continuous session (anti-AFK); **8h Daily Soft Cap** (`0–4h` `100%`, `4–6h` `50%`, `6–8h` `25%`, `>8h` `0%` rewards while time still logs to stats); **Leisure Lock** (timing Backpack/Inventory rewards yields **0 XP / 0 Gold** — leisure consumes time, never farms currency).
  - **Bidirectional Focus Linking:** Focus activities link to Kanban board columns (`/tasks`), and active sessions can link a specific pending daily/to-do (Macro Activity + Micro Task) across Desktop Stage, Zen Mode (`<dialog>`), and Document/Video Picture-in-Picture.
  - **VIP / Founders Ecosystem:** Free plan covers core routines, 4 themes (`dark`, `light`, `dark-knight`, `solar-parchment`), up to 4 active Focus activities, and friend connections. VIP (*Founding Member* 30-slot cohort & *Cosmic Guardian*) unlocks 3 VIP themes (`cyberpunk-neon`, `forest-ranger`, `royal-gold`), animated frames, VIP Calendar Events, Web Audio soundscapes, 6 Focus activities, and elevated workspace/column limits.
- **Unbreakable Product Constraints:**
  - Never fabricate unimplemented multiplayer features (real-time guilds/raids remain post-friend-network roadmap items).
  - Never alter backend mathematical ratios or bypass server guards (`insufficient reversal`, `hardcore lock`, `read-only plan scoping`) in UI assumptions.
  - Preserve all 7 theme color foundations intact; make contrast refinements only for verified WCAG defects.

## Brand Commitments

1. **Dual-Mode 1:1 Mathematical Parity:** Users toggle with one click between **Essential Mode** (`PRODUCTIVITY` — *Credits*, *Points (`pts`)*, *Effort*, *Strict Deadline*, *Inventory*) and **Adventure Mode** (`GAMIFIED` — *Gold Coins*, *XP*, *Adventurer Titles*, *Mystery Boxes*, *Hardcore Mode*, *Backpack*). Both share identical backend math and guardrails.
2. **The Honesty Pact:** Users stock their own real-life rewards, so honesty protects their own agency. Copy stays direct, grounded, and declarative — **zero decorative emojis** across all refactored routes, global chrome, and message catalogs (`Landing`, `Auth`, `/firstStep`, `/dashboard`, `/tasks`, `/focus`, `/rewards`, `/inventory`, `/help`, `/history`, `/settings`, `/profile`, `/admin`, `focusWidget.pip`, and global `layout` / `utilities` overlays) and neutral active streak countdowns (accents reserved strictly for actionable streak recovery or completed milestones).
3. **Anti-Inflation & Anti-Burnout Guardrails:** Progression curves intentionally taper rewards past healthy thresholds (`8h` focus soft cap, `2h` session cap, habit automation decay, leisure lock) to protect cognitive energy rather than encourage artificial grinding.
4. **Privacy-First Social Accountability:** Friendships (`@username` or `HP-XXXXXX` code, max 100 friends) provide granular independent visibility controls (`Public`, `Friends Only`, `Private`) across Profile, Stats, and Achievements.
5. **Bilingual First (`pt-BR` and `en`):** Every visible string, aria label, notification prefix, toast, and validation message maintains strict key parity between `habitparty-web/src/messages/pt-BR/*.json` and `habitparty-web/src/messages/en/*.json`.

## Evidence on Hand

- Grounded domain and copy rules enforced directly in `habitparty-web/src/messages/{pt-BR,en}/{dashboard,tasks,focus,rewards,inventory,help,history,settings,showcase,admin,onboarding,auth,layout,utilities}.json`, backend Flyway/domain models in `habitparty-api/`, and verified UI components across `landing/`, `auth/`, `onboarding/`, `layout/`, `subscription/`, `dashboard/`, `tasks/`, `focus/`, `reward/`, `inventory/`, `help/`, `history/`, `settings/`, `showcase/`, `admin/`, `ui/`, and `(app)/(main)/error.tsx`.
- No invented testimonials, external press logos, or fabricated benchmark statistics may appear on marketing or empty states.

## Product Principles

1. **Familiarity Over Novelty in Daily Work:** Repeated workspace tasks must feel calm, fast, and predictable rather than decorated with glowing chrome or game-menu clutter.
2. **Honest Telemetry Over Synthetic Hype:** Show exact remaining effort, reversible states, and soft caps plainly with `tabular-nums` clarity.
3. **One Primary Momentum Action per Context:** Reserve high-contrast warm gold for the primary forward action (`+ New Task`, `Start Focus`, urgent streak recovery) so users never hesitate over competing buttons.
4. **Parity Without Tone Policing:** Essential Mode users get first-class visual polish (`cyan / sky` executive indicators, `Package`, `Points`/`Credits`) never treated as a stripped-down fallback of Adventure Mode.

## Accessibility & Inclusion

- Semantic landmarks, native `<dialog>` top-layer modals with focus restoration (`BaseModal`, `FocusZenModeModal`), roving `tabindex` on tablists/radiogroups (`SegmentedControl`, mobile workspace switchers, target selector tabs), keyboard shortcuts with interactive focus awareness (`useFocusKeyboardShortcuts`), coarse-pointer (`pointer-coarse`) enlarged touch targets (`36px–44px` hit areas, never below WCAG 2.5.8 `24×24px`), `16px` mobile inputs to avoid iOS Safari auto-zoom, hover-safe secondary triggers (`[@media(hover:hover)]:opacity-0`), `viewportFit: "cover"` safe-area insets, and full `prefers-reduced-motion` (`motion-safe:animate-*`) + `prefers-reduced-transparency` fallbacks across all 7 dark/light themes. *(Detailed measurable acceptance rules live in `docs/DESIGN.md` under **The Touch, Keyboard & Compact-Viewport Floor**.)*
