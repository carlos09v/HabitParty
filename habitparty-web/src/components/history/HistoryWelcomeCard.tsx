"use client";

import { Coins, EyeOff, History, Timer, Trophy, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useWelcomeCards } from "@/store/welcomeCardsStore";
import type {
  HistoryDirectionFilter,
  HistoryEventTypeFilter,
  HistoryPageSummary,
  HistoryTabId,
} from "@/types/history";
import type { WelcomeCardStat } from "@/types/ui";
import { cn } from "@/utils/cn";
import { formatCoins, getCachedNumberFormat } from "@/utils/economy";
import { formatFocusMinutes } from "@/utils/focusFormatters";

interface HistoryWelcomeCardProps {
  summary: HistoryPageSummary;
  currentTab?: HistoryTabId;
  currentDirection?: HistoryDirectionFilter;
  currentEventType?: HistoryEventTypeFilter;
  hasRewardFilter?: boolean;
  isHiddenView?: boolean;
  /** Estado persistido no servidor para eliminar flash/CLS antes da hidratação do store. */
  initialHidden?: boolean;
}

export function HistoryWelcomeCard({
  summary,
  currentTab = "ALL",
  currentDirection = "ALL",
  currentEventType = "ALL",
  hasRewardFilter = false,
  isHiddenView = false,
  initialHidden = false,
}: HistoryWelcomeCardProps) {
  const tCard = useTranslations("history.welcomeCard");
  const t = useTranslations("history.welcomeCard.stats");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const { isCardHidden, mounted } = useWelcomeCards();

  const numberFmt = getCachedNumberFormat(locale);
  const formattedTotal = numberFmt.format(summary.totalCount);

  if (isHiddenView) {
    return (
      <header className="app-card rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="size-8 rounded-lg bg-surface border border-neutral-700/75 dark:bg-white/6 dark:border-white/12 flex items-center justify-center shrink-0 text-neutral-300 mt-0.5">
            <EyeOff size={15} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="display-heading text-base sm:text-subtitle-s font-bold text-neutral-50 tracking-tight truncate">
              {tCard("hiddenTitle")}
            </h1>
            <p className="editorial-prose text-xs text-neutral-300 mt-0.5">
              {isGamified
                ? tCard("hiddenSubtitleGamified")
                : tCard("hiddenSubtitleProductivity")}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-neutral-700/75 dark:bg-white/6 dark:border-white/12 metric-value text-xs text-neutral-200 shrink-0 self-start sm:self-auto">
          {formattedTotal}{" "}
          <span className="font-sans font-medium text-neutral-400">
            {summary.totalCount === 1 ? t("hiddenSingular") : t("hiddenPlural")}
          </span>
        </span>
      </header>
    );
  }

  const formattedEarned = formatCoins(summary.goldEarned, { locale });
  const formattedSpent = formatCoins(summary.goldSpent, { locale });
  const formattedXpEarned = numberFmt.format(summary.xpEarned);
  const formattedXpLost = numberFmt.format(summary.xpLost);
  const showFocusTime =
    (currentTab === "FOCUS" || currentEventType === "FOCUS_COMPLETED") &&
    summary.totalDurationMinutes > 0;
  const formattedFocusDuration = showFocusTime
    ? formatFocusMinutes(summary.totalDurationMinutes)
    : null;

  const highlightSpending =
    (currentTab === "SHOPPING" ||
      currentDirection === "OUT" ||
      hasRewardFilter ||
      summary.goldEarned === 0) &&
    summary.goldSpent > 0;

  const highlightXpLoss =
    (currentDirection === "OUT" || summary.xpEarned === 0) &&
    summary.xpLost > 0;

  const isHidden = mounted ? isCardHidden("history") : Boolean(initialHidden);
  const ExperienceIcon = isGamified ? Trophy : Zap;

  // Quando o card de boas-vindas foi ocultado pelo usuário, evita construir o array `stats`
  // e mantém um cabeçalho <h1> compacto com resumo hairline em monospace tabular.
  if (isHidden) {
    return (
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-1">
        <div className="min-w-0">
          <h1 className="display-heading text-lg sm:text-subtitle-s font-bold text-neutral-50 tracking-tight truncate">
            {isGamified
              ? tCard("compactTitleGamified")
              : tCard("compactTitleProductivity")}
          </h1>
          <p className="editorial-prose text-xs text-neutral-300 mt-0.5">
            {isGamified
              ? tCard("compactSubtitleGamified")
              : tCard("compactSubtitleProductivity")}
          </p>
        </div>
        <div className="app-card rounded-xl inline-flex items-stretch divide-x divide-neutral-700/70 dark:divide-white/9 overflow-hidden shrink-0 self-start sm:self-auto">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 metric-value text-xs",
              highlightSpending
                ? "text-danger-500 dark:text-rose-400"
                : isGamified
                  ? "text-gold-ink dark:text-gold"
                  : "text-info dark:text-sky-300",
            )}
          >
            <Coins size={13} aria-hidden="true" className="shrink-0" />
            {highlightSpending ? `−${formattedSpent}` : `+${formattedEarned}`}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 px-3 py-1.5 metric-value text-xs",
              highlightXpLoss
                ? "text-danger-500 dark:text-rose-400"
                : isGamified
                  ? "text-magenta dark:text-fuchsia-300"
                  : "text-info dark:text-sky-300",
            )}
          >
            <ExperienceIcon size={13} aria-hidden="true" className="shrink-0" />
            {highlightXpLoss ? `−${formattedXpLost}` : `+${formattedXpEarned}`}{" "}
            {isGamified ? "XP" : "pts"}
          </span>
          {formattedFocusDuration ? (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 metric-value text-xs",
                isGamified
                  ? "text-gold-ink dark:text-gold"
                  : "text-info dark:text-sky-300",
              )}
            >
              <Timer size={13} aria-hidden="true" className="shrink-0" />
              {formattedFocusDuration}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 metric-value text-xs text-neutral-200">
              {formattedTotal}{" "}
              <span className="font-sans font-medium text-neutral-400">
                {summary.totalCount === 1
                  ? t("transactionSingular")
                  : t("transactionPlural")}
              </span>
            </span>
          )}
        </div>
      </header>
    );
  }

  const stats: WelcomeCardStat[] = [
    {
      label: highlightSpending
        ? isGamified
          ? t("coinsSpentPrimaryLabel")
          : t("coinsSpentPrimaryLabelProductivity")
        : isGamified
          ? t("coinsInPeriodLabel")
          : t("coinsInPeriodLabelProductivity"),
      value: highlightSpending
        ? isGamified
          ? t("coinsSpentValue", { amount: formattedSpent })
          : t("coinsSpentValueProductivity", { amount: formattedSpent })
        : isGamified
          ? t("coinsValue", { amount: formattedEarned })
          : t("coinsValueProductivity", { amount: formattedEarned }),
      icon: Coins,
      variant: highlightSpending ? "warning" : isGamified ? "gold" : "info",
      hint: highlightSpending
        ? summary.goldEarned > 0
          ? isGamified
            ? t("coinsEarnedSubHint", { amount: formattedEarned })
            : t("coinsEarnedSubHintProductivity", { amount: formattedEarned })
          : t("currentFiltersHint")
        : summary.goldSpent > 0
          ? isGamified
            ? t("coinsSpentHint", { amount: formattedSpent })
            : t("coinsSpentHintProductivity", { amount: formattedSpent })
          : isGamified
            ? t("coinsEarnedHint")
            : t("coinsEarnedHintProductivity"),
    },
    {
      label: highlightXpLoss
        ? isGamified
          ? t("xpLostPrimaryLabel")
          : t("xpLostPrimaryLabelProductivity")
        : isGamified
          ? t("xpInPeriodLabel")
          : t("xpInPeriodLabelProductivity"),
      value: highlightXpLoss
        ? isGamified
          ? t("xpLostValue", { amount: formattedXpLost })
          : t("xpLostValueProductivity", { amount: formattedXpLost })
        : isGamified
          ? t("xpValue", { amount: formattedXpEarned })
          : t("xpValueProductivity", { amount: formattedXpEarned }),
      icon: ExperienceIcon,
      variant: highlightXpLoss ? "warning" : isGamified ? "primary" : "info",
      hint: highlightXpLoss
        ? summary.xpEarned > 0
          ? isGamified
            ? t("xpEarnedSubHint", { amount: formattedXpEarned })
            : t("xpEarnedSubHintProductivity", { amount: formattedXpEarned })
          : t("currentFiltersHint")
        : summary.xpLost > 0
          ? isGamified
            ? t("xpLostHint", { amount: formattedXpLost })
            : t("xpLostHintProductivity", { amount: formattedXpLost })
          : isGamified
            ? t("xpEarnedHint")
            : t("xpEarnedHintProductivity"),
    },
    formattedFocusDuration
      ? {
          label: t("focusTimeLabel"),
          value: formattedFocusDuration,
          icon: Timer,
          variant: isGamified ? "gold" : "info",
          hint: t("focusTimeHint", { count: summary.totalCount }),
        }
      : {
          label: t("totalRecordsLabel"),
          value: `${formattedTotal} ${summary.totalCount === 1 ? t("transactionSingular") : t("transactionPlural")}`,
          icon: History,
          variant: "primary",
          hint: t("currentFiltersHint"),
        },
  ];

  return <WelcomeCard stats={stats} storageKey="history" />;
}
