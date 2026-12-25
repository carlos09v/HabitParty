"use client";

import { CheckCircle2, Compass, Eye, EyeOff, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { Switch } from "@/components/ui/Switch";
import { CONFIGURABLE_WELCOME_CARDS } from "@/constants/welcomeCards";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import { useWelcomeCards } from "@/store/welcomeCardsStore";
import type { WelcomeCardStorageKey } from "@/types/settings";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";
import {
  countCompletedOnboardingGuideSteps,
  isOnboardingGuideComplete,
  patchOnboardingGuide,
  REQUIRED_ONBOARDING_GUIDE_STEPS,
} from "@/utils/onboardingGuideClient";

interface WelcomeCardsSettingsProps {
  initialUser?: UserResponseDTO | null;
}

export function WelcomeCardsSettings({
  initialUser = null,
}: WelcomeCardsSettingsProps = {}) {
  const t = useTranslations("settings.welcomeCards");
  const { isGamified } = useExperienceMode();
  const [isUpdatingGuide, startGuideTransition] = useTransition();
  const resolvedUser = useResolvedUser(initialUser);
  const onboardingGuide = resolvedUser?.onboardingGuide ?? null;
  const {
    hiddenCards,
    isCardHidden,
    hideCard,
    showCard,
    showAllCards,
    mounted,
  } = useWelcomeCards();

  const totalGuideSteps = REQUIRED_ONBOARDING_GUIDE_STEPS.length;
  const completedGuideSteps =
    countCompletedOnboardingGuideSteps(onboardingGuide);
  const isGuideCompleted = isOnboardingGuideComplete(onboardingGuide);
  const isGuideDismissed = Boolean(onboardingGuide?.dismissed);
  const isGuideVisibleOnDashboard = Boolean(
    onboardingGuide && !isGuideDismissed,
  );

  const handleGuideAction = (mode: "show" | "reset" | "hide") => {
    const payload =
      mode === "reset"
        ? { reset: true }
        : mode === "show"
          ? { dismissed: false, collapsed: false }
          : { dismissed: true };

    startGuideTransition(async () => {
      try {
        const res = await patchOnboardingGuide(payload, { optimistic: false });
        if (res.success) {
          toast.success(
            mode === "hide"
              ? t("onboardingGuide.hideSuccess")
              : mode === "reset"
                ? t("onboardingGuide.resetSuccess")
                : t("onboardingGuide.showSuccess"),
          );
        } else {
          toast.error(res.error || t("onboardingGuide.updateError"));
        }
      } catch {
        toast.error(t("onboardingGuide.updateError"));
      }
    });
  };

  const getItemText = (
    key: WelcomeCardStorageKey,
    field: "title" | "pageName" | "description",
  ): string => {
    const modeKey = isGamified
      ? (`${field}Gamified` as const)
      : (`${field}Productivity` as const);
    const modePath = `items.${key}.${modeKey}` as Parameters<typeof t.has>[0];
    if (t.has(modePath)) {
      return t(modePath as Parameters<typeof t>[0]);
    }
    return t(`items.${key}.${field}`);
  };

  const hiddenCount = mounted
    ? hiddenCards.filter((key) =>
        CONFIGURABLE_WELCOME_CARDS.some((card) => card.key === key),
      ).length
    : 0;

  const totalCards = CONFIGURABLE_WELCOME_CARDS.length;

  const handleToggle = (
    key: WelcomeCardStorageKey,
    currentlyHidden: boolean,
  ) => {
    if (currentlyHidden) {
      showCard(key);
    } else {
      hideCard(key);
    }
  };

  const handleRestoreAll = () => {
    showAllCards();
    toast.success(t("restoreAllSuccess"));
  };

  return (
    <div className="@container flex flex-col gap-5">
      {/* Controle dedicado do Guia "Primeiros Passos" no Painel */}
      <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="size-9 rounded-lg bg-surface dark:bg-white/[0.05] border border-neutral-700/75 dark:border-white/10 text-neutral-300 flex items-center justify-center shrink-0">
            <Compass size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-body-m font-bold text-neutral-100">
                {t("onboardingGuide.title")}
              </h3>
              {onboardingGuide && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-tiny font-semibold font-mono tabular-nums border",
                    isGuideCompleted
                      ? "bg-emerald-500/12 border-emerald-500/30 text-success-300 dark:text-emerald-300"
                      : isGuideVisibleOnDashboard
                        ? "bg-primary/12 dark:bg-primary/20 border-primary/30 dark:border-primary-light/30 text-primary dark:text-primary-light"
                        : "bg-amber-500/12 border-amber-500/30 text-gold-ink dark:text-amber-300",
                  )}
                >
                  {isGuideCompleted ? (
                    <>
                      <CheckCircle2 size={11} aria-hidden="true" />
                      <span>{t("onboardingGuide.statusCompleted")}</span>
                    </>
                  ) : isGuideVisibleOnDashboard ? (
                    <span>
                      {t("onboardingGuide.statusInProgress", {
                        completed: completedGuideSteps,
                        total: totalGuideSteps,
                      })}
                    </span>
                  ) : (
                    <span>
                      {t("onboardingGuide.statusHidden", {
                        completed: completedGuideSteps,
                        total: totalGuideSteps,
                      })}
                    </span>
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {t("onboardingGuide.description")}
            </p>
          </div>
        </div>

        {onboardingGuide && (
          <div className="flex items-center gap-2 shrink-0 min-h-8">
            {isGuideVisibleOnDashboard && !isGuideCompleted ? (
              <button
                type="button"
                disabled={isUpdatingGuide}
                onClick={() => handleGuideAction("hide")}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center",
                )}
              >
                <EyeOff size={13} aria-hidden="true" />
                <span>{t("onboardingGuide.hideBtn")}</span>
              </button>
            ) : isGuideCompleted ? (
              <button
                type="button"
                disabled={isUpdatingGuide}
                onClick={() => handleGuideAction("reset")}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center",
                )}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t("onboardingGuide.resetBtn")}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isUpdatingGuide}
                onClick={() => handleGuideAction("show")}
                className={cn(
                  APP_ACTION_SECONDARY,
                  "w-full sm:w-auto justify-center",
                )}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t("onboardingGuide.reactivateBtn")}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Barra de Status e Ação Rápida (reserva altura estável antes da hidratação para evitar CLS) */}
      <div
        className={cn(
          "rounded-xl border bg-surface/55 dark:bg-white/[0.025] flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors p-3.5 sm:p-4 min-h-14",
          mounted && hiddenCount > 0
            ? "border-neutral-600/80 dark:border-amber-400/30"
            : "border-neutral-700/75 dark:border-white/[0.09]",
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          {!mounted ? (
            <Eye
              size={18}
              className="shrink-0 text-neutral-400"
              aria-hidden="true"
            />
          ) : hiddenCount > 0 ? (
            <EyeOff
              size={18}
              className="shrink-0 text-gold-ink dark:text-amber-300"
              aria-hidden="true"
            />
          ) : (
            <Eye
              size={18}
              className="shrink-0 text-primary dark:text-primary-light"
              aria-hidden="true"
            />
          )}
          <div
            aria-live="polite"
            className="text-xs sm:text-sm text-neutral-200 min-w-0 tabular-nums"
          >
            <span className="font-semibold">{t("statusLabel")}</span>
            {!mounted
              ? "—"
              : hiddenCount === 0
                ? t("allVisible")
                : t("statusSummary", {
                    count: hiddenCount,
                    total: totalCards,
                  })}
          </div>
        </div>

        {mounted && hiddenCount > 0 && (
          <button
            type="button"
            onClick={handleRestoreAll}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto justify-center shrink-0",
            )}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>{t("restoreAllBtn")}</span>
          </button>
        )}
      </div>

      {/* Grade de Cards Configuráveis */}
      <div className="grid grid-cols-1 @xl:grid-cols-2 gap-4">
        {CONFIGURABLE_WELCOME_CARDS.map((card) => {
          const Icon = card.icon;
          const isHidden = isCardHidden(card.key);

          return (
            <div
              key={card.key}
              className={cn(
                "rounded-xl border bg-surface/55 dark:bg-white/[0.025] transition-colors flex flex-col justify-between gap-3.5 p-4",
                isHidden
                  ? "border-neutral-600/80 dark:border-amber-400/35"
                  : "border-neutral-700/75 dark:border-white/[0.09]",
              )}
            >
              {/* Header do Mini Card: Ícone + Rota + Switch de Visibilidade */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "size-9 rounded-lg flex items-center justify-center border shrink-0 transition-colors",
                      isHidden
                        ? "bg-amber-500/10 border-amber-500/30 text-gold-ink dark:text-amber-400"
                        : "bg-surface border-neutral-700/75 dark:border-white/10 text-neutral-300",
                    )}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </div>

                  <div className="flex flex-col min-w-0">
                    <h3 className="text-body-m font-bold text-neutral-100 truncate">
                      {getItemText(card.key, "pageName")}
                    </h3>
                    <span className="text-tiny font-mono text-neutral-400">
                      {card.route}
                    </span>
                  </div>
                </div>

                {/* Switch de Ativação / Desativação */}
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={cn(
                      "text-tiny font-semibold flex items-center gap-1",
                      isHidden
                        ? "text-gold-ink dark:text-amber-400"
                        : "text-success-300 dark:text-emerald-400",
                    )}
                  >
                    {isHidden ? (
                      <>
                        <EyeOff size={12} aria-hidden="true" />
                        <span className="hidden sm:inline">
                          {t("hiddenBadge")}
                        </span>
                      </>
                    ) : (
                      <>
                        <Eye size={12} aria-hidden="true" />
                        <span className="hidden sm:inline">
                          {t("visibleBadge")}
                        </span>
                      </>
                    )}
                  </span>
                  <Switch
                    checked={!isHidden}
                    onCheckedChange={() => handleToggle(card.key, isHidden)}
                    size="sm"
                    aria-label={t("cardAria", {
                      pageName: getItemText(card.key, "pageName"),
                    })}
                  />
                </div>
              </div>

              {/* Informações do Banner */}
              <div className="flex flex-col gap-1">
                <p className="text-xs font-semibold text-neutral-100 truncate">
                  &ldquo;{getItemText(card.key, "title")}&rdquo;
                </p>
                <p className="editorial-prose text-xs text-neutral-300 leading-relaxed">
                  {getItemText(card.key, "description")}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
