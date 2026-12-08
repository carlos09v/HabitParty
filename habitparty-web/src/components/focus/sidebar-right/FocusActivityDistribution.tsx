"use client";

import { ChevronDown, PieChart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { getFocusIcon } from "@/constants/focusIcons";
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

const BAR_COLORS = [
  "bg-gold-graphic",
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
    return {
      totalMinutes,
      items: entries.map((entry, idx) => ({
        ...entry,
        percent:
          totalMinutes > 0
            ? Math.max(1, Math.round((entry.minutes / totalMinutes) * 100))
            : 0,
        colorClass: BAR_COLORS[idx % BAR_COLORS.length],
      })),
    };
  }, [activeDurationMap, activityById, t]);

  if (collapsible && !hasAnyDataAcrossPeriods) {
    return null;
  }

  const showContent = !collapsible || isExpanded;
  const topItem = rows.items[0] ?? null;

  return (
    <div className="rounded-xl border border-neutral-700/80 dark:border-primary/25 bg-card dark:bg-surface/45 shrink-0 overflow-hidden">
      {collapsible ? (
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-surface-hover/50 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <PieChart
              size={13}
              className="text-gold-ink dark:text-gold shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-neutral-100 truncate">
              {t("title")}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isExpanded && topItem && (
              <span className="text-[11px] font-semibold text-neutral-400 truncate max-w-32 tabular-nums">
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
              className="text-gold-ink dark:text-gold shrink-0"
              aria-hidden="true"
            />
            <h3 className="text-body-s font-bold text-neutral-100 truncate">
              {t("title")}
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-neutral-400 tabular-nums shrink-0">
            {formatFocusMinutes(rows.totalMinutes)}
          </span>
        </div>
      )}

      {showContent && (
        <div
          className={cn(
            "flex flex-col gap-2.5 px-3.5 pb-3.5",
            collapsible
              ? "pt-1 border-t border-neutral-700/60 dark:border-white/10"
              : "pt-1",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-surface dark:bg-surface/80 border border-neutral-700/80 dark:border-white/10">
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
                      "px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer",
                      active
                        ? "bg-gold text-on-gold font-bold"
                        : "text-neutral-400 hover:text-neutral-200",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {collapsible && (
              <span className="text-[11px] font-semibold text-neutral-400 tabular-nums">
                {formatFocusMinutes(rows.totalMinutes)}
              </span>
            )}
          </div>

          {rows.items.length === 0 ? (
            <p className="text-[11px] text-neutral-400 text-center py-2">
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
                      "w-full flex flex-col gap-1 text-left rounded-lg p-1.5 -mx-1 transition-colors",
                      canFilter &&
                        "hover:bg-surface-hover/60 dark:hover:bg-white/5 cursor-pointer",
                      isSelected && "bg-gold/10 ring-1 ring-gold/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 min-w-0 font-semibold text-neutral-200">
                        <IconComp
                          size={12}
                          className="text-neutral-400 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="text-neutral-300 font-bold tabular-nums shrink-0">
                        {formatFocusMinutes(item.minutes)}{" "}
                        <span className="text-neutral-400 font-normal">
                          ({item.percent}%)
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-neutral-800/80 dark:bg-white/10 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-300",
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
