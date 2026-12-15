# Surface Brief: `/profile` & `/profile/[username]` (`ProfileShowcasePage` & `PublicProfilePage`)

- **Impeccable Modes:** `Operate` (`/profile`) & `Read` (`/profile/[username]`)
- **Status:** Verified Operate / Read baseline.
- **Primary Job:** Curate personal showcases (`Highlights`, bio, unlocked avatar frames, PNG social cards), inspect lifetime progression (`XP`/`Points` pyramid, effort simulator, tier achievements), inspect achievements/artifacts collections, manage friendships (`@username` / `HP-XXXXXX`), and view annual/seasonal retrospectives without vibe-coded SaaS glow chrome.

## Structural Anatomy

1. **Shell, Skeleton & Error States (`ProfileShowcasePage`, `PublicProfilePage`, `ProfileSkeleton`, `ShowcaseErrorCard`, `PrivateProfileNotice`, `LockedSectionNotice`):**
   - Renders inside `PageWrapper` (`p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`, `max-w-7xl`) paired with synchronous `ProfileSkeleton` (`profile/loading.tsx` and `profile/[username]/loading.tsx`) mirroring the Hero `.app-card`, segmented tabs bar, 4 highlight slots, unified 4-cell metrics matrix, and card grid (`0` full-screen spinner fallbacks on tab loads via `ShowcaseTabPanelFallback`).
   - Recoverable errors (`role="alert"` + `RetryRefreshButton`), private profile notices, and privacy-locked tabs (`Lock` icon, `PrivateProfileNotice`, `LockedSectionNotice`) use flat `.app-card rounded-2xl`, `.display-heading`, and `APP_ACTION_PRIMARY` / `APP_ACTION_SECONDARY`.
2. **Hero Identity, Progress Strip & Bio (`ShowcaseHeroHeader`, `ShowcaseBioEditor`, `ShowcaseLevelProgressPanel`, `PublicFriendActionButtons`):**
   - `ShowcaseHeroHeader`: flat `.app-card rounded-2xl` (zero `radial-gradient` corner orbs, `shadow-card-deep`, or `Sparkles`). Applies the **One CTA Rule** (`APP_ACTION_PRIMARY` strictly for `shareCardButton`, `APP_ACTION_SECONDARY` for Frame/Preview/Visitor actions, `APP_SEGMENT_*` for Visitor mode audience toggle). Clean `FounderBadge` and `UserStatusBadges` (`Shield` / `UserIcon` replacing `Sparkles`).
   - Preserves collectible Avatar Frames (`constants/avatarFrames.ts`) and Canvas-generated PNG cards (`utils/profile-card/*`) as intentional domain rewards.
   - `ShowcaseLevelProgressPanel`: unifies Achievement Points and Rank/XP bar into **one** `.app-card rounded-xl` split by crisp `divide-y` / `divide-x` hairlines (`border-neutral-700/70 dark:border-white/[0.09]`), Dual-Mode solid fills (`bg-amber-500 dark:bg-gold` in Adventure vs. `bg-info` in Essential), `.metric-value`, and `outline-hidden`.
3. **Segmented Navigation & Overview (`ShowcaseTabs`, `ShowcaseContainer`, `ShowcaseOverviewLayout`, `ShowcaseHighlightsSection`, `ShowcaseStatsGridView`):**
   - `ShowcaseTabs` migrates the horizontal tablist to `APP_SEGMENT_CONTAINER` / `APP_SEGMENT_ACTIVE` / `APP_SEGMENT_INACTIVE` (`bg-primary text-on-primary`, `CalendarRange` icon for Retrospective).
   - `ShowcaseStatsGridView` groups all profile telemetry metrics (`Total XP`, `Coins`/`Credits`, streaks, completed quests) inside **one** `.app-card rounded-2xl` matrix with internal hairline dividers and `tabular-nums`, avoiding repetitive floating Bento mini-cards.
   - `ShowcaseContainer` keeps seasonal retrospective callout as a flat `.app-card` + `APP_ACTION_VIP`.
4. **Achievements, Artifacts & Medallions (`AchievementsGallery`, `AchievementCard`, `ArtifactsGallery`, `AchievementMedallion`, `AchievementIcon`, `GalleryPinButton`, `AchievementUnlockToastRenderer`):**
   - Removes `cardGlow`, `medallionGlow`, `accentGradient`, specular `bg-gradient-to-b` shine overlays, `shadow-glow-*`, `drop-shadow-*`, `font-black`, and arbitrary pixel font sizes (`text-[9..11px]`). Replaces UI fallback `"sparkles"` icon with `"gem"` (preserving historical DB icon key lookup in `ACHIEVEMENT_ICON_MAP` and `"trending-up"` on `LEVEL_RANK`).
   - Category/collection filters use `FilterTabStrip` / `APP_SEGMENT_*`; pinned highlight actions use semantic borders without glow.
   - `AchievementUnlockToastRenderer` displays flat `.app-card`-aligned toast panels (`1px` tier tint border, zero specular gradient shine).
5. **Progression Pyramid & Friends (`ProgressionTab`, `ProgressionSummaryCards`, `PyramidLadder`, `PyramidTierRow`, `TierInspectorCard`, `EffortSimulatorCard`, `XpSourcesGuideTooltip`, `FriendsNetworkPanel`):**
   - `ProgressionSummaryCards` & `EffortSimulatorCard` use unified `.app-card` hairline grids (Dual-Mode fills, `tabular-nums`, zero `Sparkles` or `font-black`). `showcase.json` copy (`pt-BR` & `en`) removes decorative emojis (`🪙`, `💡`).
   - `FriendsNetworkPanel`, `FriendSearchSection`, `FriendRequestsSection`, `AcceptedFriendsGrid`, and `FriendIdentityCell` standardize `<Input>`, `AppSectionHeader`, `APP_ACTION_SECONDARY`, inline `bg-primary` search submit, and semantic emerald/rose request actions.
6. **Showcase Pickers & Modals (`AvatarFramePickerModal`, `ShowcaseHighlightPickerModal`, `HighlightSlotSelectorBar`, `picker/*`, `ProfilePreviewCardModal`):**
   - `BaseModal` with `headerIconVariant="plain"`, analogous `border-primary bg-primary/[0.08]` selected slots, `APP_SEGMENT_*` category pills, `APP_ACTION_PRIMARY` save CTA, `APP_ACTION_SECONDARY` cancel/reset actions, and crisp `font-mono tabular-nums` item metrics.
