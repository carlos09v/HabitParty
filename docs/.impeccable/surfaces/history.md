# Surface Brief: `/history` (`HistoryPage`)

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline.
- **Primary Job:** Audit earned and redeemed transactions across tasks, focus sessions, and reward/box ledger events with instant filtering, server-rendered pagination, CSV export, and safe rollback/deletion actions.

## Structural Anatomy

1. **Shell, Skeleton & Welcome Summary (`HistoryPage`, `HistorySkeleton`, `HistoryWelcomeCard`):**
   - Renders inside `PageWrapper` (`max-w-6xl`, compact spacing `p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`) with structural `HistorySkeleton` mirroring the summary strip, filters, grouped table rows, and pagination bar.
   - `HistoryWelcomeCard` uses flat `.app-card` framing with 4 Dual-Mode `tabular-nums` stats (`Coins` Adventure / `Clock` Essential and `Trophy` Adventure / `Zap` Essential via `CoinAmount` & `XpAmount`). When dismissed, degrades cleanly into a compact `<h1>` `.display-heading` + inline monospace hairline summary strip.
   - API error banner renders an accessible `role="alert"` `.app-card` with `RetryRefreshButton` (`motion-safe:animate-spin` and light-safe `bg-danger-500`) without contradicting the user with an empty ledger table below.
2. **Filter Bar, Advanced Controls & CSV Export (`HistoryFilters`):**
   - Top segmented tab bar (`Todos | Produtividade | Foco | Loja & Caixas`) and secondary controls use `APP_SEGMENT_*`, `FilterBar`, `Select` (explicit `active` booleans on non-empty defaults), and `DatePicker`.
   - Streaming CSV export triggers from an `APP_ACTION_SECONDARY` button (`Loader2` with `motion-safe:animate-spin`), leaving table/filter chrome calm per the One CTA Rule. Reset triggers use `APP_ACTION_GHOST`.
3. **Grouped Ledger Table & Row Anatomy (`HistoryTable`, `HistoryRow`, `utils/historyUtils.ts`):**
   - `.app-card` ledger frame with opaque day-group headers (`bg-background`) and `divide-y` hairlines (zero `backdrop-blur-*`).
   - `HistoryRow` marks reversed entries (`border-l-[3px] border-l-amber-500 dark:border-l-gold`), renders crisp Lucide category badges (`text-neutral-200`, zero emojis), Dual-Mode `CoinAmount` / `XpAmount` readouts (`font-mono tabular-nums`, zero `Sparkles`), clean `text-label-g` metadata pills, and per-row inspect/reverse/delete triggers (`outline-hidden focus-visible:ring-focus-ring`).
   - Empty filtered/default ledger uses `CatalogEmptyState` with primary/secondary actions (`APP_ACTION_PRIMARY` / `APP_ACTION_SECONDARY`).
4. **Bulk Selection, Detail Popover & Reversal (`HistoryBulkActionBar`, `TransactionDetailPopover`, `TransactionNoteSection`, `ReverseTransactionConfirmModal`):**
   - `HistoryBulkActionBar` floats cleanly without `backdrop-blur-md`, using monospace selected count and flat `danger-500` batch delete control.
   - `TransactionDetailPopover` & `TransactionNoteSection` edit inline notes and metadata inside hairline-divided detail rows, with strict 286-key bilingual parity (`pt-BR/history.json`, `en/history.json`) free of decorative emojis.
