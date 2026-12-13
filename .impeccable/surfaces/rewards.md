# Surface Brief: `/rewards` (`RewardsPage` — Showcase & Debts)

- **Impeccable Mode:** `Operate`
- **Status:** Refactored Operate baseline (Fases 1–6 verified).
- **Primary Job:** Curate self-chosen leisure rewards, grouped duration/tier packages, calibrated RNG Mystery Boxes, and interest-bearing Debts around HabitParty's ~3:1 effort-to-leisure economy.

## Structural Anatomy

1. **Shell, Welcome Briefing & Route Skeleton (`rewards/page.tsx`, `RewardsSkeleton`, `loading.tsx`, `RewardsContainer`):**
   - Renders with uniform Operate padding/spacing (`p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`) matching `/dashboard` and `/focus`.
   - Entry loading state uses synchronous `RewardsSkeleton` (`RouteLoadingAnnouncement route="rewards"`, `motion-safe:animate-pulse`, WelcomeCard strip, FilterBar, FilterTabStrip/quick-links toolbar, and `CATALOG_CARD_GRID_CLASS` of 8 `.app-card` cards).
   - `WelcomeCard` displays `calculateRewardWelcomeStats` with interactive shortcuts (`redeemable` affordable filter toggle and `showcase` filter reset).
2. **Filter Bar & Secondary Toolbar (`RewardsContainer`):**
   - `FilterBar` combines search, `Category`/`Type`/`PackageLevel`/`SortBy` dropdowns, mobile/desktop `onlyAffordable` filter toggle, `CatalogCapacityPill` (`font-mono tabular-nums`), semantic rose `addDebtButton`, and the sole warm-gold `PrimaryActionButton` (`+ New Reward` — or `APP_ACTION_VIP` / `APP_ACTION_SECONDARY` when card cap is reached).
   - Secondary row pairs `FilterTabStrip` (`APP_SEGMENT_CONTAINER` / `APP_SEGMENT_ACTIVE` / `APP_SEGMENT_INACTIVE`) with `APP_ACTION_SECONDARY` / `APP_ACTION_GHOST` quick links (`Templates` using `LayoutTemplate`, `Backpack`/`Inventory` count using `isGamified ? Backpack : Package`, and `/history`).
3. **Debt Priority Section, Showcase Catalog & Banners (`RewardsCatalogView`, `GamifiedItemCard`, `ItemRow`):**
   - Both **Debts** and **Showcase** headings render via `AppSectionHeader` + `APP_SECTION_COUNT` (sentence case, zero decorative eyebrow containers), paired with `font-mono tabular-nums` total debt, daily interest preview badge, and quick `payCheapestDebtButton` (`motion-safe:animate-spin` during checkout).
   - Contextual `hasHardcoreDebt` (`border-danger-500/35`) and `isBackpackFull` (`border-amber-500/40`, `APP_ACTION_SECONDARY` `/inventory` link, `APP_ACTION_VIP` upgrade trigger) banners use flat `.app-card` framing.
   - `CatalogGridListShell` renders flat `.app-card` `GamifiedItemCard` / `ItemRow` entries (no top gradient bars, no `shadow-glow-*`, no hover scale/lift, `@dnd-kit` drag elevation only). `CatalogQueuePreviewStrip` surfaces the next pending queue title in Zone 2 / Row Col 1 only when pending items exist. Footer and Row Col 5 pair `CatalogPrimaryActionButton` (`bg-primary text-on-primary` for regular store redemption, `bg-rose-700` for debts, preserving warm gold strictly for the page CTA and modal submits) directly alongside a dedicated `CatalogQueueActionButton` (`ListTodo` trigger for managing optional reward queue items).
   - Empty state uses flat dashed `CatalogEmptyState` with `APP_ACTION_PRIMARY` creation CTA and `APP_ACTION_SECONDARY` starter templates (`coffee`, `gaming`, `box`) or `Clear filters`.
4. **Forms & Modals (`RewardFormModal`, `form/*`, `MysteryBox*`, `DebtPartialPaymentModal`, `RewardQueueModal`):**
   - `RewardFormModal` uses `headerIconVariant="plain"`, sentence-case category badge, `APP_ACTION_SECONDARY` Cancel/Manage Queue buttons, and `APP_ACTION_PRIMARY` Submit (`motion-safe:animate-spin`).
   - `RewardTypeSelector` (`Package` vs `Dices`), `RewardMysteryBoxSection` (`APP_SEGMENT_*` tabs), `MysteryBoxSelector` (flat cards without radial/linear auras, scaling, or rotation), `MysteryBoxLootEditor` (`APP_SEGMENT_*` slot type switcher, `font-mono tabular-nums` drop badges), `MysteryBoxTierPopover` (`Award`, `font-mono`, `CoinIcon withGlow={false}`), `RewardPriceGuidance` (`Scale`/`Clock` icons), `RewardGroupPackagesEditor`, `DebtHardcoreModeToggle`, `DebtPartialPaymentModal` (`Calculator`, single `.app-card divide-x` summary, flat submit), and `RewardQueueModal` (`headerIconVariant="plain"`, collapsible URL input, quick-add refocus, threshold search filter, `"Next"` badge on first pending item, `@dnd-kit` vertical reorder + ↑/↓ controls, optimistic per-row completion, inline delete/clear confirmations, light-safe action buttons) contain zero `Sparkles` UI chrome and zero arbitrary sub-token font sizes.
   - Bilingual `pt-BR/rewards.json` and `en/rewards.json` maintain strict key parity and zero emojis (`REWARD_ICONS` retains `{ id: "sparkles" }` solely for user-saved reward records).
