# Surface Brief: `/history` (`HistoryPage`)

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline.
- **Primary Job:** Audit earned and redeemed transactions across tasks, focus sessions, and reward/box ledger events with instant filtering, server-rendered pagination, CSV export, and safe rollback/deletion actions.

## Structural Anatomy

1. **Shell, Skeleton & Welcome Summary (`HistoryPage`, `HistorySkeleton`, `HistoryWelcomeCard`):**
   - Renders inside `PageWrapper` (`max-w-6xl`, compact spacing `p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`) with structural `HistorySkeleton` mirroring the summary strip, filters, grouped table rows, and pagination bar.
   - `HistoryWelcomeCard` uses flat `.app-card` framing with Dual-Mode `tabular-nums` stats (`Coins` / `Trophy`/`Zap` and mode-aware Focus Time KPI: `gold` in Adventure vs. `info` in Essential via `CoinAmount` & `XpAmount`). When dismissed, degrades cleanly into a compact `<h1>` `.display-heading` + inline monospace hairline summary strip.
   - API error banner renders an accessible `role="alert"` surface omitting `.app-card` (`border-danger-500/35 bg-danger-500/8`) with `RetryRefreshButton` (`motion-safe:animate-spin` and light-safe `bg-danger-500`) without contradicting the user with an empty ledger table below.
2. **Filter Bar, Advanced Controls & CSV Export (`HistoryFilters`):**
   - Top segmented tab bar (`Todos | Produtividade | Foco | Loja & Caixas`) and secondary controls use `APP_SEGMENT_*`, `FilterBar`, `Select` (explicit `active` booleans on non-empty defaults), analogous `primary` `includeOperational` switch toggle, filter chip dismiss buttons with WCAG 2.5.8 hit targets (`min-w-6 min-h-6 pointer-coarse:min-w-9`), and `DatePicker`.
   - Streaming CSV export triggers from an `APP_ACTION_SECONDARY` button (`Loader2` with `motion-safe:animate-spin`), leaving table/filter chrome calm per the One CTA Rule. Reset triggers use `APP_ACTION_GHOST`.
3. **Grouped Ledger Table & Row Anatomy (`HistoryTable`, `HistoryRow`, `utils/historyUtils.ts`):**
   - Individual flat opaque `.app-card` rows grouped under opaque day-group headers (zero `backdrop-blur-*` or translucent `isSelected` wash — selected rows use crisp `border-y-primary border-r-primary` hairlines).
   - `HistoryRow` marks reversed entries with strikethrough amounts and the neutral `"Estornado"` badge (without card-wide `opacity-75` dimming), renders Dual-Mode `FOCUS_COMPLETED` border/badge, duration, and effort pills (`amber-500/gold` in Adventure vs. `sky-500/info` in Essential), crisp Lucide category badges (`text-neutral-200`, zero emojis), Dual-Mode `CoinAmount` / `XpAmount` readouts (`font-mono tabular-nums`, zero `Sparkles`), `#tag` filter buttons with `min-h-6 min-w-6 pointer-coarse:min-h-9` hit targets, and per-row inspect/reverse/delete triggers (`outline-hidden focus-visible:ring-focus-ring`).
   - Empty filtered/default ledger uses `CatalogEmptyState` with primary/secondary actions (`APP_ACTION_PRIMARY` / `APP_ACTION_SECONDARY`).
4. **Bulk Selection, Detail Popover & Reversal (`HistoryBulkActionBar`, `TransactionDetailPopover`, `TransactionNoteSection`, `ReverseTransactionConfirmModal`):**
   - `HistoryBulkActionBar` floats cleanly without `backdrop-blur-md`, using monospace selected count and flat `danger-500` batch delete control.
   - `TransactionDetailPopover` & `TransactionNoteSection` edit inline notes and metadata inside hairline-divided detail rows, with strict 286-key bilingual parity (`pt-BR/history.json`, `en/history.json`) free of decorative emojis.
