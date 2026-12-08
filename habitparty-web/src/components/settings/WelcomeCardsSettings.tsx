"use client";

import {
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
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
      <div className="rounded-xl border border-primary/30 dark:border-gold/25 bg-card dark:bg-surface/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs dark:shadow-none">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-primary/10 dark:bg-gold/15 border border-primary/25 dark:border-gold/30 text-primary dark:text-gold flex items-center justify-center shrink-0">
            <Compass size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex flex-col gap-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-body-m font-bold text-neutral-100">
                {t("onboardingGuide.title")}
              </h3>
              {onboardingGuide && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-tiny font-bold border",
                    isGuideCompleted
                      ? "bg-emerald-500/15 border-emerald-500/35 text-success-300 dark:text-emerald-300"
                      : isGuideVisibleOnDashboard
                        ? "bg-primary/10 dark:bg-gold/15 border-primary/25 dark:border-gold/30 text-primary-dark dark:text-gold"
                        : "bg-amber-500/10 border-amber-500/30 text-gold-ink dark:text-amber-300",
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

        <div className="flex items-center gap-2 shrink-0 min-h-8">
          {onboardingGuide &&
            (isGuideVisibleOnDashboard && !isGuideCompleted ? (
              <button
                type="button"
                disabled={isUpdatingGuide}
                onClick={() => handleGuideAction("hide")}
                className="w-full sm:w-auto justify-center px-3 py-1.5 rounded-lg text-xs font-bold bg-surface hover:bg-neutral-800/80 dark:bg-white/5 dark:hover:bg-white/10 text-neutral-200 border border-neutral-700 dark:border-white/15 transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                <EyeOff size={13} aria-hidden="true" />
                <span>{t("onboardingGuide.hideBtn")}</span>
              </button>
            ) : isGuideCompleted ? (
              <button
                type="button"
                disabled={isUpdatingGuide}
                onClick={() => handleGuideAction("reset")}
                className="w-full sm:w-auto justify-center px-3 py-1.5 rounded-lg text-xs font-bold bg-primary/15 hover:bg-primary/25 text-primary-dark border border-primary/30 dark:bg-gold/20 dark:hover:bg-gold/30 dark:text-gold dark:border-gold/35 transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t("onboardingGuide.resetBtn")}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isUpdatingGuide}
                onClick={() => handleGuideAction("show")}
                className="w-full sm:w-auto justify-center px-3 py-1.5 rounded-lg text-xs font-bold bg-primary/15 hover:bg-primary/25 text-primary-dark border border-primary/30 dark:bg-gold/20 dark:hover:bg-gold/30 dark:text-gold dark:border-gold/35 transition-colors cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t("onboardingGuide.reactivateBtn")}</span>
              </button>
            ))}
        </div>
      </div>

      {/* Barra de Status e Ação Rápida (reserva altura estável antes da hidratação para evitar CLS) */}
      <div
        className={cn(
          "rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors p-4 min-h-14",
          !mounted
            ? "bg-surface/40 border-neutral-700/60 dark:border-white/10 text-neutral-400"
            : hiddenCount > 0
              ? "bg-amber-500/10 border-amber-500/30 text-gold-ink dark:text-amber-300"
              : "bg-gold/10 border-gold/30 text-gold-ink dark:text-gold",
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          {!mounted ? (
            <Sparkles size={20} className="shrink-0 opacity-60" />
          ) : hiddenCount > 0 ? (
            <EyeOff
              size={20}
              className="shrink-0 text-gold-ink dark:text-amber-400"
            />
          ) : (
            <Sparkles
              size={20}
              className="shrink-0 text-gold-ink dark:text-gold"
            />
          )}
          <div className="text-sm min-w-0">
            <span className="font-bold">{t("statusLabel")}</span>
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
            className="w-full sm:w-auto justify-center px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-gold-ink border-amber-500/35 dark:bg-amber-400/20 dark:hover:bg-amber-400/30 dark:text-amber-200 border dark:border-amber-400/30 transition-colors cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <RotateCcw size={13} />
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
                "rounded-xl border transition-colors flex flex-col justify-between gap-3.5 p-4",
                isHidden
                  ? "bg-card dark:bg-surface/30 border-amber-500/40 dark:border-amber-500/30 shadow-xs dark:shadow-[0_0_12px_rgba(245,158,11,0.06)]"
                  : "bg-card dark:bg-surface/50 border-neutral-700 dark:border-white/10 hover:border-primary/40 dark:hover:border-white/20 shadow-2xs dark:shadow-none",
              )}
            >
              {/* Header do Mini Card: Ícone + Rota + Switch de Visibilidade */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={cn(
                      "w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 transition-colors",
                      isHidden
                        ? "bg-amber-500/10 border-amber-500/30 text-gold-ink dark:text-amber-400"
                        : "bg-surface border-neutral-700 dark:border-white/10 text-amber-800 dark:text-gold",
                    )}
                  >
                    <Icon size={18} />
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
                        <EyeOff size={12} />
                        <span className="hidden sm:inline">
                          {t("hiddenBadge")}
                        </span>
                      </>
                    ) : (
                      <>
                        <Eye size={12} />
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
                <p className="text-xs font-semibold text-gold-ink dark:text-gold/90 truncate">
                  &ldquo;{getItemText(card.key, "title")}&rdquo;
                </p>
                <p className="text-xs text-neutral-300 leading-relaxed">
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
