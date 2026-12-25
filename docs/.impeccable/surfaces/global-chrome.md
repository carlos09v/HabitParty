# Surface Brief: Global Chrome, Navigation & Subscription Overlays

- **Impeccable Mode:** `Operate`
- **Status:** Verified Operate baseline.
- **Primary Job:** Deliver persistent workspace switching, navigation, inline Pomodoro/stopwatch telemetry, system banners/toasts, and billing/plan upgrade flows across authenticated surfaces without glow shadows, gradient bars, or competing CTAs.

## Structural Anatomy

1. **Navigation Shell & Workspace Management (`Sidebar`, `SidebarLink`, `WorkspaceSwitcher`, `CreateWorkspaceModal`, `DeleteWorkspaceModal`):**
   - Desktop renders a fixed `w-64` (`256px`) hairline-bordered left sidebar (`border-r`, `bg-card dark:bg-background`, zero backdrop blur); mobile uses `MobileHeader` + `SlideOverDrawer`.
   - `WorkspaceSwitcher` houses a hairline menu and uses `APP_ACTION_SECONDARY` / `APP_ACTION_VIP` triggers for adding or upgrading workspaces, opening native `<dialog>` `CreateWorkspaceModal` (`size="sm"`, `headerIconVariant="plain"`, `APP_ACTION_PRIMARY` submit + `APP_ACTION_SECONDARY` cancel) and `DeleteWorkspaceModal` (`ConfirmationModal size="sm"`, `variant="danger"`, safe-action `autoFocus` on Cancel).
   - `SidebarLink`, `SidebarNotificationsPopover`, `LanguageToggleBtn`, and `ThemeToggleBtn` replace glow shadows and hover scaling with crisp border/tint shifts (`outline-hidden`, `focus-visible:ring-2`).
2. **Sidebar Telemetry & Focus Widget (`SidebarUserProfile`, `SidebarFocusWidget`, `SidebarFocusWidgetBody`):**
   - `SidebarUserProfile` renders `<UserAvatar />`, achievement points pill (`Trophy`, `tabular-nums`, `text-gold-ink dark:text-gold`), level title, Essential/Adventure mode badge (`info` cyan vs. `gold-ink`/`gold`), `SubscriptionExpirationAlert`, and XP progress metrics.
   - `SidebarFocusWidgetBody` renders live focus/break telemetry (`SidebarFocusTimerClock` in `font-mono tabular-nums`), Play/Pause/Complete/Skip/PiP/Ambient controls, and dual-mode accent styling (`amber-500/gold` vs. `info`), free of `shadow-glow-*`, `shadow-card-deep`, and `font-black` over monospace digits.
3. **Top-Layer Notifications, Banners & Error Guardrails (`AppToaster`, `CookieConsentBanner`, `TopProgressBar`, `TimezoneMismatchBanner`, `(main)/error.tsx`):**
   - `AppToaster` mounts into a `[popover="manual"]` layer using Sonner with opaque hairline cards (`!bg-card dark:!bg-popover`, semantic border tints, Lucide icon tiles, and `motion-safe:animate-spin` loader).
   - `CookieConsentBanner` floats in an opaque `bg-card dark:bg-popover` hairline `rounded-2xl` container (`shadow-xl`), `APP_ICON_BUTTON` dismiss trigger, `ShieldCheck` badge, and single `APP_ACTION_PRIMARY` accept CTA.
   - `TopProgressBar` renders an accessible `h-0.5` indeterminate bar (`bg-primary dark:bg-gold`) driven by `useProgressStore`; `TimezoneMismatchBanner` flags browser timezone drift with `APP_ACTION_PRIMARY` sync CTA and `APP_ICON_BUTTON` dismiss.
   - `src/app/(app)/(main)/error.tsx` presents recoverable route errors inside `.app-card rounded-2xl` (`AlertTriangle`, `.display-heading`, `.editorial-prose`, `APP_ACTION_PRIMARY` retry + `APP_ACTION_SECONDARY` back to `/dashboard`).
4. **Subscription & Quota Upsell (`UpgradePremiumModal`, `LazyUpgradePremiumModal`, `SubscriptionExpirationAlert`, `SubscribeButton`, `UpgradeColumnLimitCard`):**
   - `UpgradePremiumModal` renders inside `<BaseModal size="lg">`, displays Founder cohort quota, selectable billing plans (`FOUNDER_ANNUAL`, `MONTHLY`, `ANNUAL`), locale-gated payment methods (`CREDIT_CARD`, plus `PIX` outside `en`), and enforces **The One CTA Rule** (`APP_ACTION_PRIMARY` checkout/Stripe portal CTA with `Zap`/`ExternalLink` and `motion-safe:animate-spin`, zero `Sparkles`, `font-black`, or `shadow-glow-*`).
   - `SubscriptionExpirationAlert` switches cleanly across `danger`, `warning`, and `amber/gold` flat hairline states using `AlertTriangle`/`Clock`/`Crown` (zero `Sparkles` or emojis); `SubscribeButton` uses `APP_ACTION_PRIMARY` / `APP_ACTION_VIP`; `UpgradeColumnLimitCard` reuses `ListCard` with flat hairline VIP hover/locked states.
