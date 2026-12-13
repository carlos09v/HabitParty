"use client";

import { ChevronDown, PieChart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { getFocusIcon } from "@/constants/focusIcons";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { FocusActivity } from "@/types/focus";
import { cn } from "@/utils";
import { formatFocusMinutes } from "@/utils/focusFormatters";

type DistributionPeriod = "HOJE" | "SEMANA" | "TOTAL";

interface FocusActivityDistributionProps {
  activities: FocusActivity[];
  todayDurationByActivityId: Record<string, number>;
  weekDurationByActivityId: Record<string, number>;
  totalDurationByActivityId: Record<string, number>;
  selectedActivityId?: string | null;
  onSelectActivity?: (activityId: string | null) => void;
  collapsible?: boolean;
}

const SECONDARY_BAR_COLORS = [
  "bg-indigo-600 dark:bg-indigo-400",
  "bg-emerald-600 dark:bg-emerald-400",
  "bg-sky-600 dark:bg-sky-400",
  "bg-fuchsia-600 dark:bg-fuchsia-400",
  "bg-orange-600 dark:bg-orange-400",
] as const;

export function FocusActivityDistribution({
  activities,
  todayDurationByActivityId,
  weekDurationByActivityId,
  totalDurationByActivityId,
  selectedActivityId = null,
  onSelectActivity,
  collapsible = true,
}: FocusActivityDistributionProps) {
  const t = useTranslations("focus.activityDistribution");
  const { isGamified } = useExperienceMode();
  const [period, setPeriod] = useState<DistributionPeriod>("SEMANA");
  const [isExpanded, setIsExpanded] = useState(!collapsible);

  const activityById = useMemo(
    () => new Map(activities.map((act) => [act.id, act])),
    [activities],
  );

  const activeDurationMap =
    period === "HOJE"
      ? todayDurationByActivityId
      : period === "SEMANA"
        ? weekDurationByActivityId
        : totalDurationByActivityId;

  const hasAnyDataAcrossPeriods = useMemo(() => {
    const hasPositive = (m: Record<string, number>) =>
      Object.values(m).some((v) => v > 0);
    return (
      hasPositive(todayDurationByActivityId) ||
      hasPositive(weekDurationByActivityId) ||
      hasPositive(totalDurationByActivityId)
    );
  }, [
    todayDurationByActivityId,
    weekDurationByActivityId,
    totalDurationByActivityId,
  ]);

  const rows = useMemo(() => {
    const entries = Object.entries(activeDurationMap)
      .filter(([, mins]) => mins > 0)
      .map(([activityId, minutes]) => {
        const act = activityById.get(activityId);
        return {
          activityId,
          name: act?.name ?? t("deletedActivity"),
          icon: act?.icon ?? "book",
          minutes,
          exists: Boolean(act),
        };
      })
      .sort((a, b) => b.minutes - a.minutes);

    const totalMinutes = entries.reduce((sum, item) => sum + item.minutes, 0);
    const barPalette = [
      isGamified ? "bg-amber-500 dark:bg-gold" : "bg-info",
      ...SECONDARY_BAR_COLORS,
    ];
    return {
      totalMinutes,
      items: entries.map((entry, idx) => ({
        ...entry,
        percent:
          totalMinutes > 0
            ? Math.max(1, Math.round((entry.minutes / totalMinutes) * 100))
            : 0,
        colorClass: barPalette[idx % barPalette.length],
      })),
    };
  }, [activeDurationMap, activityById, isGamified, t]);

  if (collapsible && !hasAnyDataAcrossPeriods) {
    return null;
  }

  const showContent = !collapsible || isExpanded;
  const topItem = rows.items[0] ?? null;

  return (
    <div className="app-card rounded-xl shrink-0 overflow-hidden">
      {collapsible ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-neutral-50/5 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <PieChart
              size={13}
              className="text-primary dark:text-primary-light shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-neutral-50 truncate">
              {t("title")}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isExpanded && topItem && (
              <span className="font-mono text-label-g font-semibold text-neutral-300 truncate max-w-32 tabular-nums">
                {topItem.name} · {topItem.percent}%
              </span>
            )}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={cn(
                "text-neutral-400 transition-transform duration-200 shrink-0",
                isExpanded && "rotate-180",
              )}
            />
          </div>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <PieChart
              size={14}
              className="text-primary dark:text-primary-light shrink-0"
              aria-hidden="true"
            />
            <h3 className="text-body-s font-bold text-neutral-50 truncate">
              {t("title")}
            </h3>
          </div>
          <span className="font-mono text-label-g font-semibold text-neutral-300 tabular-nums shrink-0">
            {formatFocusMinutes(rows.totalMinutes)}
          </span>
        </div>
      )}

      {showContent && (
        <div
          className={cn(
            "flex flex-col gap-2.5 px-3.5 pb-3.5",
            collapsible
              ? "pt-2 border-t border-neutral-700/70 dark:border-white/9"
              : "pt-1",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className={APP_SEGMENT_CONTAINER}>
              {(
                [
                  { id: "HOJE", label: t("today") },
                  { id: "SEMANA", label: t("week") },
                  { id: "TOTAL", label: t("total") },
                ] as const
              ).map((tab) => {
                const active = period === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriod(tab.id)}
                    className={cn(
                      "px-2 py-0.5 rounded-md text-label-g transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      active ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {collapsible && (
              <span className="font-mono text-label-g font-semibold text-neutral-300 tabular-nums">
                {formatFocusMinutes(rows.totalMinutes)}
              </span>
            )}
          </div>

          {rows.items.length === 0 ? (
            <p className="text-label-g text-neutral-400 text-center py-2">
              {t("emptyPeriod")}
            </p>
          ) : (
            <div
              className={cn(
                "flex flex-col gap-2",
                collapsible &&
                  "max-h-40 overflow-y-auto custom-scrollbar pr-0.5",
              )}
            >
              {rows.items.map((item) => {
                const IconComp = getFocusIcon(item.icon);
                const isSelected = selectedActivityId === item.activityId;
                const canFilter = Boolean(onSelectActivity && item.exists);

                return (
                  <button
                    key={item.activityId}
                    type="button"
                    disabled={!canFilter}
                    onClick={() =>
                      canFilter &&
                      onSelectActivity?.(isSelected ? null : item.activityId)
                    }
                    title={canFilter ? t("filterActivityTitle") : undefined}
                    className={cn(
                      "w-full flex flex-col gap-1 text-left rounded-lg p-1.5 -mx-1 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      canFilter && "hover:bg-neutral-50/5 cursor-pointer",
                      isSelected &&
                        "bg-primary/10 dark:bg-primary/18 ring-1 ring-primary/50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-label-g">
                      <span className="inline-flex items-center gap-1.5 min-w-0 font-semibold text-neutral-100">
                        <IconComp
                          size={12}
                          className="text-neutral-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="font-mono text-neutral-200 font-semibold tabular-nums shrink-0">
                        {formatFocusMinutes(item.minutes)}{" "}
                        <span className="text-neutral-400 font-normal">
                          ({item.percent}%)
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-neutral-700/60 dark:bg-white/10 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-[width] duration-300",
                          item.colorClass,
                        )}
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
