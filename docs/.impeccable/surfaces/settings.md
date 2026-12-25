# Surface Brief: `/settings` (`SettingsPage`)

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline.
- **Primary Job:** Configure account identity, subscription billing, routine preferences, language/date/timezone formatting, 7-theme appearance, procedural focus/UI audio, privacy visibility, and irreversible account resets/deletion.

## Structural Anatomy

1. **Shell, Skeleton & Tabbed Section Framing (`SettingsPage`, `SettingsSkeleton`, `SettingsNavTabs`, `SettingsCard`, `SettingsSaveButton`):**
   - Renders inside `PageWrapper` (`max-w-4xl`, `p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4`) with structural `SettingsSkeleton` mirroring the header, segmented tab bar, profile card, and preference panels.
   - Header uses `.display-heading` H1 (`0` drop shadows), `.editorial-prose` `max-w-[68ch]` subtitle, and hairline bottom separator.
   - `SettingsNavTabs` renders a scrollable `APP_SEGMENT_CONTAINER` / `APP_SEGMENT_ACTIVE` / `APP_SEGMENT_INACTIVE` strip guarded by `SettingsDirtyContext`, using `bg-gold-warm` unsaved dots and `motion-safe:animate-spin` transition feedback.
   - Each `SettingsCard` uses opaque flat `.app-card rounded-2xl` (including `variant="danger"`, border-only `border-danger-500/35` with zero translucent red wash) with hairline header divider and semantic card icon tint (`Crown` -> `text-gold-ink dark:text-gold`, `RotateCcw` -> `text-gold-ink dark:text-amber-400`, `AlertTriangle` -> `text-danger-500 dark:text-rose-400`, other tabs `text-neutral-300`); inner sub-panels avoid nested `.app-card` by using calm `bg-surface/55 dark:bg-white/[0.025]` hairline boxes; `SettingsSaveButton` enforces `APP_ACTION_PRIMARY` with `motion-safe:animate-spin`.
2. **Profile & Subscription (`ProfileHeaderCard`, `SubscriptionSettingsCard`, `ProfileForm`):**
   - `ProfileHeaderCard`: `.app-card rounded-2xl`, avatar overlay (`md:hidden pointer-coarse:flex`) free of scale jump/drop-shadow, hairline `divide-x` stat strip (`Award` + monospace `tabular-nums` Coins/Credits and XP/Points with Dual-Mode parity), `APP_ACTION_SECONDARY` showcase link using `<ArrowRight />` for internal `/profile?from=settings` navigation, and clean dashed photo upload dropzone (`outline-hidden`, `motion-safe:animate-pulse`).
   - `SubscriptionSettingsCard`: un-nested `bg-surface/55` tier panel inside `SettingsCard` with softened `border-primary/35 dark:border-gold/35` for Pro, replacing `Sparkles` with `CreditCard` and removing `bg-linear-r`/`shadow-glow-gold-xs`, using `APP_ACTION_VIP` for upgrade and clean `APP_ACTION_SECONDARY` buttons for billing portal/perks.
   - `ProfileForm`: standardized inputs, `Select`, `DatePicker`, monospace `text-label-g` char counter, hairline footer divider.
3. **Preferences, Formatting & Timezone (`SettingsOptionGrid`, `RoutinePreferencesCard`, `ExperienceModeMiniPreview`, `TimezoneSettings`, `TimezoneSelectDropdown`):**
   - `SettingsOptionGrid` renders accessible native radio grids with analogous `border-primary bg-primary/[0.08]` selected state, `text-label-g` badges, `Info` info notices replacing `Sparkles`, and zero `uppercase tracking-wider` or gold glow shadows.
   - `RoutinePreferencesCard` uses analogous `primary` highlights for custom focus goals and primary goal toggles (`text-label-g`, `danger-500` validation).
   - `TimezoneSettings` & `TimezoneSelectDropdown` pair a `Globe` status card, `APP_ACTION_SECONDARY` browser-timezone detector, and an `.app-card` keyboard listbox with analogous `primary` active rows and monospace UTC offsets.
4. **Appearance & Procedural Audio (`ThemeSettings`, `UiStyleSettings`, `WelcomeCardsSettings`, `SoundNotificationSettings`, `PomodoroAlarmSection`, `AmbientSoundSection`, `VolumeRangeSlider`):**
   - `ThemeSettings` & `UiStyleSettings` preserve all 7 dark/light theme color swatches and visual styles intact inside un-nested `bg-surface/55` inner panels, removing `shadow-glow-gold-xs`, `group-hover:scale-[1.01]`, `font-black`, `text-[10px]`, and `uppercase tracking-wider`, switching selection ownership to `--color-primary` and VIP unlock triggers to `APP_ACTION_VIP`.
   - `WelcomeCardsSettings` uses un-nested `bg-surface/55` onboarding guide/status panels (`border-neutral-600/80 dark:border-amber-400/30` when hidden) with `Eye`/`EyeOff` icons and `APP_ACTION_SECONDARY` restore/toggle buttons (zero `Sparkles` or arbitrary `dark:shadow-[...]`).
   - `SoundNotificationSettings`, `PomodoroAlarmSection`, `AmbientSoundSection`, and `VolumeRangeSlider` use neutral icon boxes (`bg-surface text-neutral-300 border-neutral-700/75`), un-nested inner panels (avoiding `opacity-55` dimming on disabled alarm sections), standardized sliders (`accent-primary`, `font-mono tabular-nums`), `APP_ACTION_SECONDARY` test/preview buttons (`Play` replacing `Sparkles`), `APP_ACTION_VIP` ambient unlock, analogous `primary` tone/ambient tiles, and `motion-safe:animate-pulse` active indicators.
5. **Privacy & Security (`PrivacySettingsCard`, `FriendCodeCard`, `ChangePasswordCard`, `AccountResetCard`, `DangerZoneCard`):**
   - `PrivacySettingsCard` & `FriendCodeCard` use `.app-card`, `APP_ACTION_SECONDARY` copy/regenerate triggers, and light-safe amber verification callout.
   - `ChangePasswordCard`, `AccountResetCard`, and `DangerZoneCard` separate OAuth password setup (`APP_ACTION_PRIMARY`) from reset/deletion warnings using semantic `amber-500` and `danger-500` hairline containers (`text-label-g` badges, `outline-hidden` focus rings), with zero decorative emojis (`founderRenewBadge` cleaned in both `pt-BR` and `en` `settings.json`).
