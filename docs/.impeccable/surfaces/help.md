# Surface Brief: `/help` (`HelpPage`)

- **Impeccable Mode:** `Read`
- **Status:** Verified Read baseline (static `"use cache"` RSC + interactive FAQ/table search).
- **Primary Job:** Explain HabitParty's 3:1 effort-to-leisure productivity loop, dual-mode mechanics, economy rules, and shipped releases with editorial calm and scannable reference tables.

## Structural Anatomy

1. **Shell, Skeleton & Page Header (`HelpPage`, `HelpSkeleton`, `loading.tsx`):**
   - Renders inside `PageWrapper` (`max-w-5xl`, compact workspace gutters `p-3.5 sm:p-4 md:px-5 md:py-4`) over `.cosmic-ambient-main`.
   - `HelpStaticContent` (`"use cache"` + `cacheLife("static")`) opens with a hairline-separated header using `.display-heading` H1, `.editorial-prose` `max-w-[68ch]` subtitle, and an `APP_ACTION_SECONDARY` anchor jump button (`#novidades`).
   - Route entry uses structural `HelpSkeleton` mirroring the header, 4-step cycle strip, search bar, FAQ cards, and changelog shell (zero centered full-screen spinner).
2. **Productivity Cycle Matrix (`HelpProductivityCycle`):**
   - `AppSectionHeader` + single `.app-card rounded-2xl` 4-step `<ol>` matrix separated strictly by internal hairline borders (`border-t` / `border-l` at breakpoints) instead of four separate outer cards or glow rings, numbered in crisp monospace `tabular-nums` (`01`–`04`).
3. **Interactive FAQ & Cross-Filtered Reference Tables (`HelpFaqSection`, `HelpFaqCard`, `HelpReferenceTables`, `HelpReferenceTable`):**
   - `AppSectionHeader` + `APP_SECTION_COUNT` + Expand All / Collapse All (`APP_ACTION_GHOST`) controls.
   - `FilterBar` search input + `FilterTabStrip` category pills filter both accordion FAQ cards (`HelpFaqCard` inside flat `.app-card` with `max-w-[72ch]` prose, light-safe `hover:bg-surface/60 dark:hover:bg-white/[0.04]`, hairline dividers, and clickable tag filter chips) and paired economy reference tables (`HelpReferenceTables` -> `HelpReferenceTable` using `max-w-[72ch]` description, light-safe row hover `hover:bg-surface/60 dark:hover:bg-white/[0.03]`, monospace `tabular-nums` cells, crisp Lucide icons, and `.app-card` framing).
   - Empty search fallback uses shared `CatalogEmptyState`.
4. **Release Changelog & Support Card (`HelpChangelogSection`, `HelpPage`):**
   - `HelpChangelogSection` implements a WAI-ARIA keyboard-navigable `tablist` (`Changelog | Roadmap`) using `APP_SEGMENT_CONTAINER` / `APP_SEGMENT_ACTIVE` / `APP_SEGMENT_INACTIVE` with `max-w-[68ch]` section subtitle over canonical `RELEASED_APP_VERSIONS_DESC` and `UPCOMING_APP_VERSIONS` timeline cards in `.app-card` with monospace version tags and semantic status badges.
   - Bottom Support card renders inside a flat `.app-card rounded-2xl` pairing direct GitHub Issues/Repo links (`APP_ACTION_SECONDARY`) with a sole warm-gold Email CTA (`APP_ACTION_PRIMARY`).
   - Zero decorative `Sparkles` icons or emojis across `help.json` (`98` paired keys in `pt-BR` & `en`), `constants/help*.ts`, `helpConfig.ts`, and `helpTables.ts`.
