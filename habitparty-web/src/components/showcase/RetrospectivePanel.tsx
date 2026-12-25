"use client";

import {
  AlertTriangle,
  Award,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  CircleDashed,
  Download,
  Flame,
  Hourglass,
  Lock,
  RotateCw,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  getMyRetrospectiveAction,
  getPublicUserRetrospectiveAction,
} from "@/actions/socialActions";
import { ShowcaseTabPanelFallback } from "@/components/showcase/ShowcaseTabs";
import {
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import type { AppLocale } from "@/i18n/config";
import type { UserRetrospectiveData } from "@/types/social";
import { cn } from "@/utils/cn";
import { resolveRetrospectiveViewMeta } from "@/utils/showcaseUtils";

interface RetrospectivePanelProps {
  initialRetrospective: UserRetrospectiveData | null;
  isLoading?: boolean;
  loadError?: boolean;
  onRetry?: () => void;
  isGamified: boolean;
  isOwnProfile?: boolean;
  /** Quando true, usa o endpoint privado do usuário autenticado mesmo em pré-visualização de visitante. */
  useOwnEndpoint?: boolean;
  targetUsername?: string;
  onOpenExportModal?: (retro: UserRetrospectiveData) => void;
  onRetrospectiveChange?: (next: UserRetrospectiveData) => void;
}

export function RetrospectivePanel({
  initialRetrospective,
  isLoading = false,
  loadError = false,
  onRetry,
  isGamified,
  isOwnProfile = true,
  useOwnEndpoint,
  targetUsername,
  onOpenExportModal,
  onRetrospectiveChange,
}: RetrospectivePanelProps) {
  const locale = useLocale() as AppLocale;
  const format = useFormatter();
  const t = useTranslations("showcase.retrospective");
  const tError = useTranslations("showcase.errorState");
  const tRarities = useTranslations("showcase.rarities");
  const tCatalog = useTranslations("showcase.catalog");

  const [retro, setRetro] = useState<UserRetrospectiveData | null>(
    initialRetrospective,
  );
  const [isPending, startTransition] = useTransition();
  const shouldUseOwnEndpoint = useOwnEndpoint ?? isOwnProfile;

  useEffect(() => {
    setRetro(initialRetrospective);
  }, [initialRetrospective]);

  const handleSelectYear = (year: number) => {
    if (retro?.year === year) return;
    startTransition(async () => {
      const res = shouldUseOwnEndpoint
        ? await getMyRetrospectiveAction(year)
        : targetUsername
          ? await getPublicUserRetrospectiveAction(targetUsername, year)
          : { success: false as const, error: t("loadError") };

      if (!res.success) {
        toast.error(res.error || t("loadError"));
        return;
      }
      if (!res.data) {
        toast.error(t("loadError"));
        return;
      }
      setRetro(res.data);
      onRetrospectiveChange?.(res.data);
    });
  };

  if (isLoading) {
    return <ShowcaseTabPanelFallback />;
  }

  if (!retro) {
    if (isOwnProfile || loadError) {
      return (
        <section
          role="alert"
          className="rounded-2xl border border-danger-500/35 bg-danger-500/[0.06] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-body-s text-danger-500 dark:text-rose-300"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} className="shrink-0" aria-hidden="true" />
            <span>{t("loadError")}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className={cn(
                APP_ACTION_SECONDARY,
                "self-start sm:self-auto shrink-0",
              )}
            >
              <RotateCw size={13} aria-hidden="true" />
              <span>{tError("retry")}</span>
            </button>
          )}
        </section>
      );
    }

    return (
      <section className="app-card rounded-2xl p-5 flex items-center gap-3 text-body-s text-neutral-300">
        <Lock
          size={18}
          className="text-neutral-400 shrink-0"
          aria-hidden="true"
        />
        <span>{t("publicUnavailable")}</span>
      </section>
    );
  }

  const availableYears =
    retro.availableYears.length > 0 ? retro.availableYears : [retro.year];

  const {
    focusHours,
    bestMonthName,
    archetypeTitle,
    archetypeDesc,
    rarestTitle,
    rarestRarityLabel,
  } = resolveRetrospectiveViewMeta(retro, locale, isGamified, {
    tRetro: t,
    tCatalog,
    tRarities,
  });

  const metricCells = [
    {
      key: "activeDays",
      icon: CalendarDays,
      iconBox:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      label: t("metrics.activeDays"),
      value: format.number(retro.activeDays),
      sub: t("metrics.activeDaysSub"),
    },
    {
      key: "tasksCompleted",
      icon: isGamified ? Swords : CheckSquare,
      iconBox:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      label: t("metrics.tasksCompleted"),
      value: format.number(retro.tasksCompleted),
      sub: t("metrics.hardTasks", {
        count: format.number(retro.hardTasksCompleted),
      }),
    },
    {
      key: "focusHours",
      icon: Hourglass,
      iconBox:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      label: t("metrics.focusHours"),
      value: `${format.number(focusHours)}h`,
      sub: t("metrics.focusSessions", {
        sessions: format.number(retro.focusSessionsCount),
        pomodoros: format.number(retro.pomodorosCompleted),
      }),
    },
    {
      key: "xpEarned",
      icon: Zap,
      iconBox:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      label: isGamified
        ? t("metrics.xpEarned")
        : t("metrics.xpEarnedEssential"),
      value: format.number(retro.xpEarned),
      sub: isGamified
        ? t("metrics.coinsEarned", {
            coins: format.number(retro.coinsEarned),
          })
        : t("metrics.creditsEarned", {
            credits: format.number(retro.coinsEarned),
          }),
    },
    {
      key: "bestMonth",
      icon: Flame,
      iconBox:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      label: t("metrics.bestMonth"),
      value: bestMonthName || t("noBestMonth"),
      valueClass: "font-sans capitalize",
      sub: bestMonthName
        ? t("metrics.bestMonthSub", {
            count: format.number(retro.bestMonthTasksCount),
          })
        : undefined,
    },
    {
      key: "rarestTitle",
      icon: rarestTitle ? Trophy : Award,
      iconBox:
        "bg-surface dark:bg-white/[0.05] border-neutral-700/75 dark:border-white/10 text-neutral-300",
      label: t("metrics.rarestTitle"),
      value: rarestTitle || t("noRarestYet", { year: retro.year }),
      valueClass: "font-sans text-body-s leading-snug",
      sub: `${format.number(retro.achievementsUnlockedCount)} ${t("metrics.achievementsSub")}${rarestRarityLabel ? ` • ${rarestRarityLabel}` : ""}`,
    },
  ];

  return (
    <section className="flex flex-col gap-4">
      {/* Header & Year Selector */}
      <div className="app-card rounded-2xl p-4 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-subtitle-s font-bold tracking-[-0.01em] text-neutral-50">
                {isGamified
                  ? t("titleGamified", { year: retro.year })
                  : t("titleEssential", { year: retro.year })}
              </h2>
              {retro.inSeasonalWindow && retro.eligible && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-label-g font-semibold",
                    isGamified
                      ? "bg-amber-500/12 dark:bg-gold/12 border-amber-500/35 dark:border-gold/35 text-gold-ink dark:text-gold"
                      : "bg-sky-500/12 dark:bg-info/15 border-sky-500/35 dark:border-info/35 text-info",
                  )}
                >
                  <CalendarRange size={11} aria-hidden="true" />
                  <span>{t("seasonalBadge")}</span>
                </span>
              )}
            </div>
            <p className="text-xs text-neutral-400 mt-1">
              {t("subtitle", { timezone: retro.timezone })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {availableYears.length > 1 && (
              <fieldset
                className={cn(
                  APP_SEGMENT_CONTAINER,
                  "m-0 max-w-full overflow-x-auto horizontal-scroll-fade py-1 px-1",
                )}
              >
                <legend className="sr-only">{t("yearLabel")}</legend>
                {availableYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    aria-pressed={yr === retro.year}
                    disabled={isPending}
                    onClick={() => handleSelectYear(yr)}
                    className={cn(
                      "min-h-6 pointer-coarse:min-h-9 px-2.5 py-1 rounded-md text-xs font-mono tabular-nums transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      yr === retro.year
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    {yr}
                  </button>
                ))}
              </fieldset>
            )}

            {isOwnProfile && retro.eligible && onOpenExportModal && (
              <button
                type="button"
                onClick={() => onOpenExportModal(retro)}
                disabled={isPending}
                className={APP_ACTION_SECONDARY}
              >
                <Download size={14} aria-hidden="true" />
                <span>{t("downloadBanner", { year: retro.year })}</span>
              </button>
            )}
          </div>
        </div>

        {/* Eligible vs Gate Progress */}
        {!retro.eligible ? (
          <div className="rounded-xl border border-dashed border-neutral-600/80 dark:border-white/15 bg-surface/45 dark:bg-white/[0.02] p-5 flex flex-col gap-4">
            <div>
              <h3 className="text-body-s font-bold text-neutral-100">
                {t("ineligibleTitle", { year: retro.year })}
              </h3>
              <p className="text-xs text-neutral-400 mt-1 leading-relaxed">
                {t("ineligibleDesc", {
                  required: retro.criteriaRequired,
                  total: 3,
                })}
              </p>
            </div>

            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  met: retro.activeDays >= retro.minActiveDaysRequired,
                  label: t("gateDays", {
                    current: format.number(retro.activeDays),
                    required: format.number(retro.minActiveDaysRequired),
                  }),
                },
                {
                  met: retro.tasksCompleted >= retro.minTasksRequired,
                  label: t("gateTasks", {
                    current: format.number(retro.tasksCompleted),
                    required: format.number(retro.minTasksRequired),
                  }),
                },
                {
                  met: retro.focusMinutes >= retro.minFocusMinutesRequired,
                  label: t("gateFocus", {
                    current: format.number(retro.focusMinutes),
                    required: format.number(retro.minFocusMinutesRequired),
                  }),
                },
              ].map((gate) => (
                <li
                  key={gate.label}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold font-mono tabular-nums",
                    gate.met
                      ? "border-emerald-500/35 bg-emerald-500/10 text-success-300 dark:text-emerald-300"
                      : "border-neutral-700/75 dark:border-white/[0.1] bg-background/40 text-neutral-300",
                  )}
                >
                  {gate.met ? (
                    <CheckCircle2
                      size={15}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <CircleDashed
                      size={15}
                      className="shrink-0 text-neutral-500"
                      aria-hidden="true"
                    />
                  )}
                  <span>{gate.label}</span>
                </li>
              ))}
            </ul>

            <p className="text-label-g text-neutral-400">{t("windowNote")}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* Archetype Hero Strip */}
            <div
              className={cn(
                "rounded-xl border bg-surface/55 dark:bg-white/[0.025] p-4 flex items-start gap-3",
                isGamified
                  ? "border-amber-500/35 dark:border-gold/35"
                  : "border-info/35 dark:border-info/35",
              )}
            >
              <div className="w-10 h-10 rounded-lg bg-surface dark:bg-white/[0.05] border border-neutral-700/75 dark:border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
                <Award size={20} aria-hidden="true" />
              </div>
              <div>
                <span
                  className={cn(
                    "text-label-g font-semibold block",
                    isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                  )}
                >
                  {t("archetypeLabel")}
                </span>
                <h3 className="text-subtitle-s font-bold text-neutral-50 mt-0.5">
                  {archetypeTitle}
                </h3>
                <p className="editorial-prose max-w-[68ch] text-xs text-neutral-300 mt-0.5">
                  {archetypeDesc}
                </p>
              </div>
            </div>

            {/* 6 Metric Matrix inside unified hairline container */}
            <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/40 dark:bg-white/[0.02] overflow-hidden grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
              {metricCells.map((cell, index) => {
                const Icon = cell.icon;
                return (
                  <div
                    key={cell.key}
                    className={cn(
                      "p-4 flex items-start gap-3 border-neutral-700/70 dark:border-white/[0.09]",
                      index > 0 && "border-t",
                      index % 2 === 1 && "sm:border-l",
                      index === 1 && "sm:border-t-0",
                      index % 3 === 0 ? "xl:border-l-0" : "xl:border-l",
                      index < 3 && "xl:border-t-0",
                      index >= 3 && "xl:border-t",
                    )}
                  >
                    <div
                      className={cn(
                        "w-9 h-9 rounded-lg border flex items-center justify-center shrink-0",
                        cell.iconBox,
                      )}
                    >
                      <Icon size={17} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="metric-label text-neutral-300 block">
                        {cell.label}
                      </span>
                      <p
                        className={cn(
                          "metric-value text-lg text-neutral-50 line-clamp-2 wrap-break-word mt-1",
                          cell.valueClass,
                        )}
                      >
                        {cell.value}
                      </p>
                      {cell.sub && (
                        <p className="text-label-g text-neutral-400 mt-1 font-normal">
                          {cell.sub}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-label-g text-neutral-400">{t("windowNote")}</p>
          </div>
        )}
      </div>
    </section>
  );
}
