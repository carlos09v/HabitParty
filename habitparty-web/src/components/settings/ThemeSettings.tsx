"use client";

import {
  Check,
  Compass,
  Crown,
  Lock,
  Moon,
  ScrollText,
  Shield,
  Sun,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type ReactNode, startTransition, useEffect } from "react";
import { toast } from "sonner";
import { APP_ACTION_VIP } from "@/components/ui/appActionStyles";
import {
  DEFAULT_THEME_ID,
  getThemeDefinition,
  STANDARD_THEMES,
  type ThemeDefinition,
  VIP_THEMES,
} from "@/constants/themes";
import { useThemeMode } from "@/hooks/useThemeMode";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import type { ThemeId } from "@/types/ui";
import { cn } from "@/utils/cn";

const THEME_ICONS: Record<ThemeId, ReactNode> = {
  dark: <Moon size={16} aria-hidden="true" />,
  light: <Sun size={16} aria-hidden="true" />,
  "dark-knight": <Shield size={16} aria-hidden="true" />,
  "solar-parchment": <ScrollText size={16} aria-hidden="true" />,
  "cyberpunk-neon": <Zap size={16} aria-hidden="true" />,
  "forest-ranger": <Compass size={16} aria-hidden="true" />,
  "royal-gold": <Crown size={16} aria-hidden="true" />,
};

const STATUS_KEY_BY_THEME: Record<
  ThemeId,
  | "statusDark"
  | "statusLight"
  | "statusDark-knight"
  | "statusSolar-parchment"
  | "statusCyberpunk-neon"
  | "statusForest-ranger"
  | "statusRoyal-gold"
> = {
  dark: "statusDark",
  light: "statusLight",
  "dark-knight": "statusDark-knight",
  "solar-parchment": "statusSolar-parchment",
  "cyberpunk-neon": "statusCyberpunk-neon",
  "forest-ranger": "statusForest-ranger",
  "royal-gold": "statusRoyal-gold",
};

interface ThemePreviewCardProps {
  definition: ThemeDefinition;
  title: string;
  description: string;
  polarityLabel: string;
  badgeLabel?: string;
  lockedAriaLabel: string;
  isSelected: boolean;
  isLocked: boolean;
  onSelect: (id: ThemeId) => void;
}

function ThemePreviewCard({
  definition,
  title,
  description,
  polarityLabel,
  badgeLabel,
  lockedAriaLabel,
  isSelected,
  isLocked,
  onSelect,
}: ThemePreviewCardProps) {
  const { swatches, polarity } = definition;
  const isLightPreview = polarity === "light";

  return (
    <button
      type="button"
      onClick={() => onSelect(definition.id)}
      aria-current={isSelected ? "true" : undefined}
      className={cn(
        "group relative flex flex-col gap-3 rounded-xl border p-3.5 text-left transition-[border-color,background-color] cursor-pointer min-w-0",
        "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
        isSelected
          ? "border-primary bg-primary/[0.07] dark:bg-primary/15 dark:border-primary-light/60"
          : isLocked
            ? "border-neutral-700/75 dark:border-white/10 bg-surface/40 hover:border-neutral-500 dark:hover:border-white/25"
            : "border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] hover:border-neutral-500 dark:hover:border-white/25",
      )}
    >
      {/* Mini Paleta Visual */}
      <div
        aria-hidden="true"
        className={cn(
          "w-full rounded-lg border p-2.5 flex items-center justify-between gap-2",
          isLightPreview ? "border-stone-900/15" : "border-zinc-100/12",
        )}
        style={{ backgroundColor: swatches.background }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={cn(
              "h-6 w-10 rounded-md border flex items-center px-1.5 gap-1 shrink-0",
              isLightPreview ? "border-stone-900/12" : "border-zinc-100/12",
            )}
            style={{ backgroundColor: swatches.card }}
          >
            <span
              className="h-1.5 w-3.5 rounded-full"
              style={{ backgroundColor: swatches.primary }}
            />
            <span
              className="h-1.5 w-2 rounded-full"
              style={{ backgroundColor: swatches.gold }}
            />
          </div>
          <div className="flex items-center gap-1">
            {(["background", "card", "primary", "accent", "gold"] as const).map(
              (role) => (
                <span
                  key={`${definition.id}-${role}`}
                  className={cn(
                    "w-2.5 h-2.5 rounded-full ring-1 shrink-0",
                    isLightPreview ? "ring-stone-900/18" : "ring-zinc-100/20",
                  )}
                  style={{ backgroundColor: swatches[role] }}
                />
              ),
            )}
          </div>
        </div>

        <span
          className={cn(
            "w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors",
            isSelected
              ? "bg-primary text-on-primary"
              : isLightPreview
                ? "bg-stone-900/10 text-stone-800"
                : "bg-zinc-100/12 text-zinc-100",
          )}
        >
          {isSelected ? (
            <Check size={14} strokeWidth={2.75} aria-hidden="true" />
          ) : (
            THEME_ICONS[definition.id]
          )}
        </span>
      </div>

      {/* Título + Badges + Descrição */}
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
          <span className="text-sm font-bold text-neutral-50 wrap-break-word min-w-0">
            {title}
          </span>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 text-tiny font-semibold px-1.5 py-0.5 rounded-md border border-neutral-600/80 bg-surface text-neutral-300 dark:border-zinc-100/12 dark:bg-zinc-100/5">
              {isLightPreview ? (
                <Sun size={10} aria-hidden="true" />
              ) : (
                <Moon size={10} aria-hidden="true" />
              )}
              {polarityLabel}
            </span>

            {badgeLabel && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 text-tiny font-semibold px-2 py-0.5 rounded-md border shrink-0",
                  definition.isPremium
                    ? isLocked
                      ? "bg-amber-500/12 text-gold-ink dark:bg-gold/10 dark:text-gold border-amber-500/30 dark:border-gold/30"
                      : "bg-amber-500/15 text-gold-ink dark:bg-gold/20 dark:text-gold border-amber-500/40 dark:border-gold/45"
                    : definition.isDefault
                      ? "bg-primary/12 text-primary dark:bg-primary/20 dark:text-primary-light border-primary/30"
                      : "bg-success-500/12 text-success-300 border-success-500/30",
                )}
              >
                {isLocked && <Lock size={10} aria-hidden="true" />}
                {badgeLabel}
              </span>
            )}
          </div>
        </div>

        {isLocked && <span className="sr-only">{lockedAriaLabel}</span>}

        <p
          className={cn(
            "text-xs leading-relaxed line-clamp-2",
            isLocked ? "text-neutral-300" : "text-neutral-400",
          )}
        >
          {description}
        </p>
      </div>
    </button>
  );
}

interface ThemeSettingsProps {
  initialTheme?: ThemeId | null;
  initialIsPremium?: boolean;
}

export function ThemeSettings({
  initialTheme = null,
  initialIsPremium = false,
}: ThemeSettingsProps = {}) {
  const t = useTranslations("settings.theme");
  const router = useRouter();
  const { theme: storeTheme, setTheme, mounted, hydrated } = useThemeMode();
  const storeIsPremium = useUserStore((s) => s.is_Premium);
  const storeHasUser = useUserStore((s) => Boolean(s.user));
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  useEffect(() => {
    if (useUIStore.getState().consumeAppearanceCacheStale()) {
      startTransition(() => {
        router.refresh();
      });
    }
  }, [router]);

  const isClientReady = mounted || hydrated;
  const theme: ThemeId = isClientReady
    ? storeTheme
    : (initialTheme ?? DEFAULT_THEME_ID);
  const isPremium =
    isClientReady && storeHasUser ? storeIsPremium : initialIsPremium;

  const handleSelectTheme = (themeId: ThemeId) => {
    const def = getThemeDefinition(themeId);
    if (def.isPremium && !isPremium) {
      toast.info(t("lockedToast"));
      openUpgradeModal();
      return;
    }
    if (theme !== themeId) {
      setTheme(themeId);
    }
  };

  const renderThemeCards = (
    items: readonly ThemeDefinition[],
    isVipGrid: boolean,
  ) =>
    items.map((item) => (
      <ThemePreviewCard
        key={item.id}
        definition={item}
        title={t(item.id)}
        description={t(`${item.id}Desc`)}
        polarityLabel={
          item.polarity === "light" ? t("polarityLight") : t("polarityDark")
        }
        badgeLabel={
          isVipGrid
            ? t("vipBadge")
            : item.isDefault
              ? t("defaultBadge")
              : t("freeBadge")
        }
        isSelected={theme === item.id}
        isLocked={isVipGrid && !isPremium}
        lockedAriaLabel={t("vipLockedAria")}
        onSelect={handleSelectTheme}
      />
    ));

  return (
    <div className="@container flex flex-col gap-6">
      {/* BLOCO 1: TEMAS GRATUITOS (2 ESCUROS + 2 CLAROS) */}
      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-bold text-neutral-50">
          {t("standardSectionTitle")}
        </h3>
        <fieldset className="border-0 p-0 m-0 min-w-0">
          <legend className="sr-only">{t("standardSectionTitle")}</legend>
          <div className="grid grid-cols-1 @xl:grid-cols-2 gap-3.5">
            {renderThemeCards(STANDARD_THEMES, false)}
          </div>
        </fieldset>
      </div>

      <div className="h-px w-full bg-neutral-700/70 dark:bg-white/[0.09]" />

      {/* BLOCO 2: TEMAS ATMOSFÉRICOS VIP */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-xl bg-amber-500/12 dark:bg-gold/12 border border-amber-500/35 dark:border-gold/30 flex items-center justify-center text-gold-ink dark:text-gold shrink-0 mt-0.5">
              <Crown size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-neutral-50">
                  {t("vipSectionTitle")}
                </h3>
                <span className="text-label-g font-semibold px-2 py-0.5 rounded bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/35">
                  {t("vipBadge")}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                {t("vipSectionDesc")}
              </p>
            </div>
          </div>

          {!isPremium && (
            <button
              type="button"
              onClick={openUpgradeModal}
              className={cn(
                APP_ACTION_VIP,
                "shrink-0 self-start sm:self-center",
              )}
            >
              {t("unlockVip")}
            </button>
          )}
        </div>

        <fieldset className="border-0 p-0 m-0 min-w-0">
          <legend className="sr-only">{t("vipSectionTitle")}</legend>
          <div className="grid grid-cols-1 @xl:grid-cols-2 @3xl:grid-cols-3 gap-3.5">
            {renderThemeCards(VIP_THEMES, true)}
          </div>
        </fieldset>
      </div>

      {/* BANNER INFORMATIVO DE TEMA ATIVO */}
      <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] p-3.5 flex items-center gap-3 text-xs">
        <span className="size-7 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
          {THEME_ICONS[theme]}
        </span>
        <p className="text-neutral-200 leading-relaxed">
          <strong className="text-neutral-50 font-semibold">
            {t("statusActiveLabel")}
          </strong>
          {t(STATUS_KEY_BY_THEME[theme])}
        </p>
      </div>
    </div>
  );
}
