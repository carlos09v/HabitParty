# Surface Brief: `/inventory` (`InventoryPage` — Backpack & Inventory)

- **Impeccable Mode:** `Operate`
- **Status:** Refactored Operate baseline (Fases 1–6 verified).
- **Primary Job:** Store, organize, stage, activate, and consume redeemed single-use rewards, time-based focus coupons, and unboxed Mystery Boxes, plus inspect recent consumed/discarded history.

## Structural Anatomy

1. **Shell, Welcome Briefing & Route Skeleton (`inventory/page.tsx`, `InventorySkeleton`, `loading.tsx`, `InventoryContainer`):**
   - Renders with uniform Operate padding/spacing (`p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`).
   - Entry loading state uses synchronous `InventorySkeleton` (`RouteLoadingAnnouncement route="inventory"`, `motion-safe:animate-pulse`, WelcomeCard strip, FilterBar, FilterTabStrip + Active/Past switch skeleton, and `CATALOG_CARD_GRID_CLASS` of 8 `.app-card` cards).
   - `WelcomeCard` consumes `calculateInventoryWelcomeStats` using dual-mode parity (`isGamified ? Backpack : Package`, `Layers`, and mode-aware `inFocusCount` highlight: `gold` in Adventure vs. `info` cyan in Essential).
2. **Toolbar, Capacity Banner & View Switch (`InventoryContainer`):**
   - `FilterBar` pairs search, dropdown filters (`Status`, `Category`, `Type`, `PackageLevel`, `SortBy`), view-mode toggle, and right-hand utilities: `CatalogCapacityPill` (`font-mono tabular-nums`) plus `APP_ACTION_SECONDARY` navigation links to `/history?tab=BACKPACK` and `/rewards`.
   - Full-capacity warning renders a semantic `<output>` banner without `.app-card` (`border-amber-500/40`, `isGamified ? Backpack : Package`) with `APP_ACTION_VIP` upgrade action.
   - Secondary row pairs active `FilterTabStrip` quick tabs (`All`, `In Focus`, `SingleUse`, `TimeBased`, `MysteryBox`) with `APP_SEGMENT_CONTAINER` / `APP_SEGMENT_ACTIVE` / `APP_SEGMENT_INACTIVE` (`rounded-md` inner buttons) switching between Active (`Backpack`/`Inventory`) and Past items (`Archive`).
3. **Sectioned Active Catalog & Live Timer Status (`InventoryCatalogView`, `InventoryCard`, `InventoryLiveStatusBadge`):**
   - Multi-section view (`In Focus`, `Mystery Boxes`, `Available`) renders via `AppSectionHeader` + `APP_SECTION_COUNT` (sentence case, zero decorative eyebrows or `Sparkles`).
   - Empty state uses flat dashed `CatalogEmptyState` with `APP_ACTION_PRIMARY` store navigation or `APP_ACTION_SECONDARY` filter reset.
   - `InventoryCard` and `InventoryItemRow` reuse `GamifiedItemCard` / `ItemRow` with `isCompleteAction: meta.isDepletedCoupon` (emerald coupon completion matching `/focus`), mode-aware `inUse` styling, and owned quantity icons (`Backpack` vs. `Package`).
   - `InventoryLiveStatusBadge` subscribes via primitive selector to `useFocusTimerStore`, rendering `font-mono tabular-nums` live countdown (`MM:SS`) + Play/Pause toggle with `focus-visible:outline-hidden` and Dual-Mode colors (emerald while running; amber/gold vs. sky/info when paused or staged).
4. **Past Items View & Shared Modals (`InventoryPastItemsView`, `InventoryQueuePickerModal`, `MysteryBoxRouletteModal`):**
   - `InventoryPastItemsView` migrates `All / Consumed / Discarded` pills to `APP_SEGMENT_*` (`rounded-md text-xs tabular-nums` sans labels), `Refresh` and `Full history` links to `APP_ACTION_SECONDARY` / `APP_ACTION_GHOST`, loading state to a 6-card `.app-card` grid skeleton, and past records to flat `.app-card` items (`font-mono tabular-nums`, `CoinIcon withGlow={false}`).
   - `itemToUse` confirmation dialog (`InventoryUseConfirmModal`, `ConfirmationModal size="md"`) uses design-system `<Select>` and `<Input>` primitives instead of raw HTML form controls.
   - `InventoryQueuePickerModal` (`size="md"`, `bodyClassName="flex flex-col overflow-y-hidden"`, aligned 1:1 with `RewardQueueModal`) adopts `headerIconVariant="plain"`, `ArrowRight` quick-pick control, `.app-card` rows, and `APP_ACTION_SECONDARY` / `hover:bg-primary-dark`.
   - `MysteryBoxRouletteModal` (`size="lg"`) preserves the horizontal RNG roulette wheel and batch-open workflow with an opaque winning `RouletteTrackCard` (zero translucent amber wash), un-nested batch-won `<li>` rows inside modal cards, removing radial background orbs, `bg-linear-*`, `shadow-glow-*`, `Sparkles` (replaced by `Trophy`, `Award`, and `Dices`), `scale-105`/`active:scale-95`, and `font-black`; keeps one `APP_ACTION_PRIMARY` per phase alongside flat `APP_ACTION_SECONDARY` / semantic controls.
   - Bilingual `pt-BR/inventory.json` and `en/inventory.json` maintain strict 250-key parity and zero emojis.
