# Surface Brief: `/firstStep` (`FirstStepWizard`)

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline.
- **Primary Job:** Onboard newly verified users through a fast 3-step workspace calibration (`Context & Usage Mode`, `Identity & Mode: Essential vs. Adventure`, `Rhythm, Theme, Workspace & Starter Pack`) using real-time starter plan generation with zero decorative noise.

## Structural Anatomy

1. **Shell, Header & Skeleton (`OnboardingLayout`, `OnboardingSkeleton`, `OnboardingSignOutButton`):**
   - [`src/app/(app)/(onboarding)/layout.tsx`](file:///home/carlosvinicius/github-projects/HabitParty/habitparty-web/src/app/(app)/(onboarding)/layout.tsx) provides a scrollable `min-h-[100dvh]` frame with subtle `.cosmic-ambient-onboarding` ambience, `<SkipLink />`, `<BrandLogo />`, restrained hairline header pill (`headerBadge • quickSetupHint`), `<LanguageToggleBtn variant="icon" />`, `<ThemeToggleBtn variant="icon" />`, and `OnboardingSignOutButton`.
   - [`src/app/(app)/(onboarding)/loading.tsx`](file:///home/carlosvinicius/github-projects/HabitParty/habitparty-web/src/app/(app)/(onboarding)/loading.tsx) renders synchronous `OnboardingSkeleton` with `<RouteLoadingAnnouncement route="onboarding" />`, mirroring the editorial header, 3-step indicator bar, and `.app-card` wizard grid to prevent CLS (`0` `<RouteLoading />` spinners).
2. **3-Step Wizard Frame & Stepper (`FirstStepWizard`, `OnboardingStepHeader`):**
   - Pairs an editorial top header (`.display-heading` + subtitle + `font-mono tabular-nums` step counter) and 3 accessible step indicators with a single flat `.app-card rounded-2xl` form panel.
   - `OnboardingStepHeader` renders a primary circle step number (`font-mono text-xs font-semibold tabular-nums`), bold step title (`text-lg sm:text-xl`), and `ONBOARDING_FOCUS_RING` for programmatic focus management across steps (`tabIndex={-1}`).
   - Footer controls enforce **The One CTA Rule**: `Back` wears `APP_ACTION_SECONDARY`, while `Next` and final `Submit` wear `APP_ACTION_PRIMARY` (`min-h-[48px]`, `Rocket` icon or `motion-safe:animate-spin` `Loader2` during submission).
3. **Tokenized Selection Primitives (`onboardingStyles.ts`, `OnboardingSelectableCard`, `UsageModeSelector`, `ExperienceModeSelector`, `ProfileContextStep`):**
   - All selectable cards, stacked tiles, and chips consume `ONBOARDING_FOCUS_RING`, `ONBOARDING_CARD_SELECTED` (`bg-primary/[0.08] border-primary/70 dark:bg-primary/20`), `ONBOARDING_CARD_IDLE`, `ONBOARDING_CARD_DISABLED` (avoiding text opacity fading so contrast stays `>= 4.5:1`), `ONBOARDING_CHIP_SELECTED`, and `ONBOARDING_CHIP_IDLE` across the 4 Free onboarding themes (`dark`, `light`, `dark-knight`, `solar-parchment`).
   - `ExperienceModeSelector` compares Essential vs. Adventure modes cleanly using `ExperienceModeMiniPreview` and crisp `CheckCircle2` lists (`0` `Sparkles`, `shadow-glow-*`, `hover:scale-*`, or decorative emojis).
4. **Rhythm, Theme, Workspace & Starter Pack (`RhythmAndThemeStep`, `WorkspaceSetupCard`, `StarterPackCard`):**
   - `RhythmAndThemeStep` groups daily focus goal, peak period, discipline style, UI sound toggle (`Volume2` / `VolumeX`), and the 4 Free theme swatches inside flat fieldsets with `ONBOARDING_FOCUS_RING`.
   - `WorkspaceSetupCard` and `StarterPackCard` let users name their initial workspace, inspect `buildStarterPackPlan(...)` recommendations, start blank, or toggle starter items (`checkbox-custom` without glow shadows + domain Lucide icons) before submitting `completeFirstStepOnboardingAction`.
