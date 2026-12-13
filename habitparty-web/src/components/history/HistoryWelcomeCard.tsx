"use client";

import { Coins, History, Trophy, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { WelcomeCard } from "@/components/ui/WelcomeCard";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useWelcomeCards } from "@/store/welcomeCardsStore";
import type {
  HistoryDirectionFilter,
  HistoryPageSummary,
  HistoryTabId,
} from "@/types/history";
import type { WelcomeCardStat } from "@/types/ui";
import { cn } from "@/utils/cn";
import { formatCoins, getCachedNumberFormat } from "@/utils/economy";

interface HistoryWelcomeCardProps {
  summary: HistoryPageSummary;
  currentTab?: HistoryTabId;
  currentDirection?: HistoryDirectionFilter;
  hasRewardFilter?: boolean;
  /** Estado persistido no servidor para eliminar flash/CLS antes da hidratação do store. */
  initialHidden?: boolean;
}

export function HistoryWelcomeCard({
  summary,
  currentTab = "ALL",
  currentDirection = "ALL",
  hasRewardFilter = false,
  initialHidden = false,
}: HistoryWelcomeCardProps) {
  const tCard = useTranslations("history.welcomeCard");
  const t = useTranslations("history.welcomeCard.stats");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const { isCardHidden, mounted } = useWelcomeCards();

  const numberFmt = getCachedNumberFormat(locale);
  const formattedEarned = formatCoins(summary.goldEarned, { locale });
  const formattedSpent = formatCoins(summary.goldSpent, { locale });
  const formattedXpEarned = numberFmt.format(summary.xpEarned);
  const formattedXpLost = numberFmt.format(summary.xpLost);
  const formattedTotal = numberFmt.format(summary.totalCount);

  const highlightSpending =
    (currentTab === "SHOPPING" ||
      currentDirection === "OUT" ||
      hasRewardFilter) &&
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
          <h1 className="display-heading text-lg sm:text-subtitle-s font-bold text-neutral-50 tracking-[-0.02em] truncate">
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
        <div className="app-card rounded-xl inline-flex items-stretch divide-x divide-neutral-700/70 dark:divide-white/[0.09] overflow-hidden shrink-0 self-start sm:self-auto">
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
          <span className="inline-flex items-center gap-1 px-3 py-1.5 metric-value text-xs text-neutral-200">
            {formattedTotal}{" "}
            <span className="font-sans font-medium text-neutral-400">
              {summary.totalCount === 1
                ? t("transactionSingular")
                : t("transactionPlural")}
            </span>
          </span>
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
    {
      label: t("totalRecordsLabel"),
      value: `${formattedTotal} ${summary.totalCount === 1 ? t("transactionSingular") : t("transactionPlural")}`,
      icon: History,
      variant: "primary",
      hint: t("currentFiltersHint"),
    },
  ];

  return <WelcomeCard stats={stats} storageKey="history" />;
}
