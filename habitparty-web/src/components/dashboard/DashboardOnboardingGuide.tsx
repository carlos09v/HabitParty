"use client";

import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import {
  syncDashboardFilterUrl,
  useDashboardFilterStore,
} from "@/store/dashboardFilterStore";
import { useUserStore } from "@/store/userStore";
import type {
  DashboardFocusRecordSummary,
  DashboardTransactionSummary,
  DashboardUserSummary,
} from "@/types/dashboard";
import type { Task } from "@/types/task";
import type { OnboardingGuideState, OnboardingGuideStep } from "@/types/user";
import { cn } from "@/utils";
import { TASK_COMPLETION_TRANSACTION_TYPES } from "@/utils/dashboardMetrics";
import { scrollToDashboardTasksPanel } from "@/utils/dashboardScroll";
import { parseServerDate } from "@/utils/date";
import {
  countCompletedOnboardingGuideSteps,
  isOnboardingGuideComplete,
  markOnboardingGuideStepIfPending,
  patchOnboardingGuide,
  REQUIRED_ONBOARDING_GUIDE_STEPS,
} from "@/utils/onboardingGuideClient";

interface DashboardOnboardingGuideProps {
  user: DashboardUserSummary | null;
  tasks: Task[];
  transactions: DashboardTransactionSummary[];
  focusRecords: DashboardFocusRecordSummary[];
  hasColumns: boolean;
  onCreateFirstColumn: () => void;
}

function isTimestampAfterMs(
  raw: string | null | undefined,
  thresholdMs: number,
): boolean {
  if (!raw) return false;
  const parsed = parseServerDate(raw);
  return parsed !== null && parsed.getTime() > thresholdMs;
}

function isPositiveTaskCompletionTransaction(
  tx: DashboardTransactionSummary,
): boolean {
  return (
    !tx.isReversal &&
    (tx.xpAmount ?? 0) >= 0 &&
    Boolean(tx.transactionType) &&
    TASK_COMPLETION_TRANSACTION_TYPES.has(tx.transactionType ?? "")
  );
}

/**
 * Barra segmentada inline (usa apenas `<span>` para manter HTML válido dentro de `<button>`).
 */
function StepProgressSegments({
  completedCount,
  className,
}: {
  completedCount: number;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 shrink-0", className)}
      aria-hidden="true"
    >
      {REQUIRED_ONBOARDING_GUIDE_STEPS.map((stepId, idx) => {
        const isDone = idx < completedCount;
        const isCurrent = idx === completedCount;
        return (
          <span
            key={stepId}
            className={cn(
              "h-1.5 w-5 sm:w-6 rounded-full transition-colors duration-200",
              isDone
                ? "bg-emerald-500 dark:bg-emerald-400"
                : isCurrent
                  ? "bg-primary/55 dark:bg-gold/65"
                  : "bg-neutral-700/70 dark:bg-white/15",
            )}
          />
        );
      })}
    </span>
  );
}

/**
 * Wrapper leve que evita assinar seletores extras, varrer arrays ou rodar efeitos
 * quando o guia "Primeiros Passos" não existe ou já foi dispensado (95%+ das sessões).
 */
export function DashboardOnboardingGuide(props: DashboardOnboardingGuideProps) {
  const userId = props.user?.id ?? null;
  const isSameStoreUser = useUserStore((s) =>
    Boolean(s.user?.id && userId && s.user.id === userId),
  );
  const storeGuide = useUserStore((s) => s.user?.onboardingGuide);

  const effectiveGuide: OnboardingGuideState | null | undefined =
    isSameStoreUser
      ? (storeGuide ?? props.user?.onboardingGuide)
      : props.user?.onboardingGuide;

  if (!effectiveGuide || effectiveGuide.dismissed) {
    return null;
  }

  return (
    <DashboardOnboardingGuideContent
      {...props}
      effectiveGuide={effectiveGuide}
      isSameStoreUser={isSameStoreUser}
    />
  );
}

interface DashboardOnboardingGuideContentProps
  extends DashboardOnboardingGuideProps {
  effectiveGuide: OnboardingGuideState;
  isSameStoreUser: boolean;
}

function DashboardOnboardingGuideContent({
  tasks,
  transactions,
  focusRecords,
  hasColumns,
  onCreateFirstColumn,
  effectiveGuide,
  isSameStoreUser,
}: DashboardOnboardingGuideContentProps) {
  const t = useTranslations("dashboard.onboardingGuide");
  const { isGamified } = useExperienceMode();

  const storeTodayTaskCompleted = useUserStore((s) => s.todayTaskCompleted);
  const storeTodayFocusMinutes = useUserStore((s) => s.todayFocusMinutes);
  const setStoreFilter = useDashboardFilterStore((s) => s.setFilter);
  const setSearchQuery = useDashboardFilterStore((s) => s.setSearchQuery);
  const resetAdvancedFilters = useDashboardFilterStore(
    (s) => s.resetAdvancedFilters,
  );

  const completedSteps = effectiveGuide.completedSteps;
  const completedSet = useMemo(
    () => new Set<OnboardingGuideStep>(completedSteps ?? []),
    [completedSteps],
  );

  const totalRequired = REQUIRED_ONBOARDING_GUIDE_STEPS.length;
  const completedCount = countCompletedOnboardingGuideSteps(effectiveGuide);
  const isCompleted = isOnboardingGuideComplete(effectiveGuide);
  const isCollapsed = Boolean(effectiveGuide.collapsed);

  const resetThresholdMs = useMemo(() => {
    if (!effectiveGuide.resetAt) return null;
    const parsed = parseServerDate(effectiveGuide.resetAt);
    return parsed ? parsed.getTime() : null;
  }, [effectiveGuide.resetAt]);

  const hasEvidenceOfTaskCompletion = useMemo(() => {
    if (isCompleted || completedSet.has("COMPLETE_FIRST_TASK")) return false;

    if (resetThresholdMs !== null) {
      if (
        transactions.some(
          (tx) =>
            isPositiveTaskCompletionTransaction(tx) &&
            isTimestampAfterMs(tx.createdAt, resetThresholdMs),
        )
      ) {
        return true;
      }
      return tasks.some((task) =>
        isTimestampAfterMs(task.lastCompletedAt, resetThresholdMs),
      );
    }

    if (isSameStoreUser && storeTodayTaskCompleted) return true;
    if (transactions.some(isPositiveTaskCompletionTransaction)) {
      return true;
    }
    return tasks.some(
      (task) =>
        Boolean(task.completed) ||
        (task.positiveCount ?? 0) > 0 ||
        Boolean(task.lastCompletedAt),
    );
  }, [
    isCompleted,
    completedSet,
    resetThresholdMs,
    isSameStoreUser,
    storeTodayTaskCompleted,
    transactions,
    tasks,
  ]);

  const hasEvidenceOfFocusCompletion = useMemo(() => {
    if (isCompleted || completedSet.has("COMPLETE_FIRST_FOCUS")) return false;

    if (resetThresholdMs !== null) {
      return focusRecords.some(
        (rec) =>
          !rec.inventoryItemId &&
          isTimestampAfterMs(rec.endTime ?? rec.startTime, resetThresholdMs),
      );
    }

    if (isSameStoreUser && storeTodayFocusMinutes > 0) return true;
    return focusRecords.some((rec) => !rec.inventoryItemId);
  }, [
    isCompleted,
    completedSet,
    resetThresholdMs,
    isSameStoreUser,
    storeTodayFocusMinutes,
    focusRecords,
  ]);

  // Reconcilia passos reais de domínio assim que a store do usuário estiver hidratada
  useEffect(() => {
    if (!isSameStoreUser || isCompleted) return;
    if (
      hasEvidenceOfTaskCompletion &&
      !completedSet.has("COMPLETE_FIRST_TASK")
    ) {
      markOnboardingGuideStepIfPending("COMPLETE_FIRST_TASK");
    }
    if (
      hasEvidenceOfFocusCompletion &&
      !completedSet.has("COMPLETE_FIRST_FOCUS")
    ) {
      markOnboardingGuideStepIfPending("COMPLETE_FIRST_FOCUS");
    }
  }, [
    isSameStoreUser,
    isCompleted,
    hasEvidenceOfTaskCompletion,
    hasEvidenceOfFocusCompletion,
    completedSet,
  ]);

  const handleToggleCollapse = useCallback(() => {
    const nextCollapsed = !isCollapsed;
    void patchOnboardingGuide({ collapsed: nextCollapsed }).then((res) => {
      if (!res.success) {
        toast.error(res.error || t("updateError"));
      }
    });
  }, [isCollapsed, t]);

  const handleDismiss = useCallback(
    (showRestoreHint: boolean) => {
      void patchOnboardingGuide({ dismissed: true }).then((res) => {
        if (res.success) {
          if (showRestoreHint) {
            toast.info(t("dismissToast"));
          }
        } else {
          toast.error(res.error || t("updateError"));
        }
      });
    },
    [t],
  );

  const handleGoToTasks = useCallback(() => {
    setSearchQuery("");
    resetAdvancedFilters({ preservePreferences: true });
    setStoreFilter("today");
    syncDashboardFilterUrl("today", null);
    scrollToDashboardTasksPanel({ focusQuickAdd: tasks.length === 0 });
  }, [resetAdvancedFilters, setSearchQuery, setStoreFilter, tasks.length]);

  const steps: Array<{
    id: OnboardingGuideStep;
    index: number;
    title: string;
    description: string;
    ctaLabel: string;
    href?: string;
    onClick?: () => void;
  }> = [
    {
      id: "COMPLETE_FIRST_TASK",
      index: 1,
      title: hasColumns
        ? t("steps.completeFirstTask.title")
        : t("steps.completeFirstTask.emptyColumnsTitle"),
      description: hasColumns
        ? isGamified
          ? t("steps.completeFirstTask.descGamified")
          : t("steps.completeFirstTask.descProductivity")
        : t("steps.completeFirstTask.emptyColumnsDesc"),
      ctaLabel: hasColumns
        ? t("steps.completeFirstTask.cta")
        : t("steps.completeFirstTask.emptyColumnsCta"),
      onClick: hasColumns ? handleGoToTasks : onCreateFirstColumn,
    },
    {
      id: "COMPLETE_FIRST_FOCUS",
      index: 2,
      title: t("steps.completeFirstFocus.title"),
      description: isGamified
        ? t("steps.completeFirstFocus.descGamified")
        : t("steps.completeFirstFocus.descProductivity"),
      ctaLabel: t("steps.completeFirstFocus.cta"),
      href: "/focus?from=dashboard",
    },
    {
      id: "CREATE_FIRST_REWARD",
      index: 3,
      title: t("steps.createFirstReward.title"),
      description: isGamified
        ? t("steps.createFirstReward.descGamified")
        : t("steps.createFirstReward.descProductivity"),
      ctaLabel: t("steps.createFirstReward.cta"),
      href: "/rewards?create=true",
    },
    {
      id: "EXPLORE_KANBAN",
      index: 4,
      title: t("steps.exploreKanban.title"),
      description: t("steps.exploreKanban.desc"),
      ctaLabel: t("steps.exploreKanban.cta"),
      href: "/tasks",
    },
  ];

  const nextPendingStepObj =
    steps.find((step) => !completedSet.has(step.id)) ?? null;
  const nextPendingStepId = nextPendingStepObj?.id ?? null;

  // Banner de conclusão sólido quando o usuário completa 4/4 e ainda não dispensou
  if (isCompleted) {
    return (
      <section
        aria-label={t("ariaLabel")}
        className="w-full shrink-0 rounded-2xl border border-neutral-700 dark:border-emerald-500/35 border-l-4 border-l-emerald-500 dark:border-l-emerald-400 bg-card shadow-xs dark:shadow-card-deep px-4 py-3.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-success-300 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Trophy size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-neutral-50 leading-tight">
                  {t("completedTitle")}
                </h2>
                <span className="text-xs font-bold text-success-300 dark:text-emerald-400 tabular-nums">
                  {t("progressPill", {
                    completed: totalRequired,
                    total: totalRequired,
                  })}
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-0.5 leading-snug">
                {isGamified
                  ? t("completedSubtitleGamified")
                  : t("completedSubtitleProductivity")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleDismiss(false)}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 pointer-coarse:min-h-10 rounded-xl text-xs font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-neutral-900 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <Check size={14} strokeWidth={2.75} aria-hidden="true" />
            <span>{t("completedCloseBtn")}</span>
          </button>
        </div>
      </section>
    );
  }

  // Barra recolhida sólida com prévia inline da próxima etapa (HTML estritamente válido dentro de <button>)
  if (isCollapsed) {
    return (
      <section
        aria-label={t("ariaLabel")}
        className="w-full shrink-0 rounded-xl border border-neutral-700 dark:border-primary/35 bg-card shadow-xs dark:shadow-card-deep px-3 py-2"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleToggleCollapse}
            aria-expanded={false}
            aria-label={t("expandAria")}
            className="flex items-center justify-between gap-3 min-w-0 flex-1 min-h-9 pointer-coarse:min-h-10 px-1.5 py-1 rounded-lg text-left cursor-pointer hover:bg-surface/60 dark:hover:bg-card-hover/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring group"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs sm:text-sm font-extrabold text-neutral-50 shrink-0">
                {t("title")}
              </span>
              <StepProgressSegments
                completedCount={completedCount}
                className="hidden @sm:inline-flex"
              />
              <span className="text-xs font-bold text-neutral-400 tabular-nums shrink-0">
                {t("progressPill", {
                  completed: completedCount,
                  total: totalRequired,
                })}
              </span>
              {nextPendingStepObj && (
                <span className="hidden @lg:inline-flex items-center gap-1.5 min-w-0 text-xs text-neutral-300 truncate">
                  <span className="text-neutral-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-semibold text-neutral-400 shrink-0">
                    {t("nextStepPrefix")}
                  </span>
                  <span className="truncate font-semibold text-neutral-100">
                    {nextPendingStepObj.title}
                  </span>
                </span>
              )}
            </span>

            <span className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-300 group-hover:text-primary dark:group-hover:text-gold shrink-0 transition-colors">
              <span className="hidden sm:inline">{t("expandBtn")}</span>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleDismiss(true)}
            aria-label={t("dismissAria")}
            title={t("dismissBtn")}
            className="w-8 h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg inline-flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-surface dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t("ariaLabel")}
      className="w-full shrink-0 rounded-2xl border border-neutral-700 dark:border-primary/35 bg-card shadow-xs dark:shadow-card-deep overflow-hidden"
    >
      {/* Cabeçalho enxuto em 1 linha: Título + 4 segmentos de progresso + Controles */}
      <div className="px-4 py-2.5 border-b border-neutral-700/70 dark:border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-wrap">
          <h2 className="text-sm font-extrabold text-neutral-50 tracking-tight leading-none">
            {t("title")}
          </h2>

          <div
            role="progressbar"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={totalRequired}
            aria-label={t("progressAria", {
              completed: completedCount,
              total: totalRequired,
            })}
            className="inline-flex items-center gap-2 shrink-0"
          >
            <StepProgressSegments completedCount={completedCount} />
            <span className="text-xs font-bold text-neutral-400 tabular-nums">
              {t("progressPill", {
                completed: completedCount,
                total: totalRequired,
              })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <Link
            href="/help"
            aria-label={t("helpAria")}
            title={t("helpAria")}
            className="w-8 h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg inline-flex items-center justify-center text-neutral-400 hover:text-primary dark:hover:text-gold hover:bg-surface dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <HelpCircle size={15} aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleToggleCollapse}
            aria-expanded={true}
            aria-label={t("collapseAria")}
            title={t("collapseBtn")}
            className="w-8 h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg inline-flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-surface dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <ChevronUp size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleDismiss(true)}
            aria-label={t("dismissAria")}
            title={t("dismissBtn")}
            className="w-8 h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 rounded-lg inline-flex items-center justify-center text-neutral-400 hover:text-neutral-100 hover:bg-surface dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Checklist interativo de 4 etapas (linha inteira clicável + foco progressivo na próxima etapa) */}
      <ol className="divide-y divide-neutral-700/60 dark:divide-white/8 m-0 p-0 list-none">
        {steps.map((step) => {
          const done = completedSet.has(step.id);
          const isNext = !done && nextPendingStepId === step.id;

          if (done) {
            return (
              <li key={step.id} className="px-4 py-2.5 flex items-center gap-3">
                <span
                  className="w-5 h-5 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 text-success-300 dark:text-emerald-400 flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <Check size={12} strokeWidth={3} />
                </span>
                <span className="text-xs sm:text-body-s font-semibold text-neutral-400 line-through decoration-emerald-500/50 leading-snug">
                  {step.title}
                </span>
                <span className="sr-only"> ({t("stepDoneBadge")})</span>
              </li>
            );
          }

          const rowClassName = cn(
            "group w-full text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring",
            isNext
              ? "flex flex-col @lg:flex-row @lg:items-center justify-between gap-3 px-4 py-3.5 bg-surface/60 hover:bg-surface dark:bg-card-hover/80 dark:hover:bg-card-hover border-l-[3px] border-l-primary dark:border-l-gold"
              : "flex items-center justify-between gap-3 px-4 py-2.5 min-h-11 hover:bg-surface/50 dark:hover:bg-card-hover/55",
          );

          const rowContent = isNext ? (
            <>
              <span className="flex items-start gap-3 min-w-0 flex-1">
                <span
                  className="w-6 h-6 rounded-full bg-primary text-white dark:bg-gold dark:text-on-gold flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 mt-0.5 shadow-2xs"
                  aria-hidden="true"
                >
                  {step.index}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-neutral-50 leading-snug">
                    {step.title}
                  </span>
                  <span className="block text-xs text-neutral-300 leading-relaxed mt-0.5">
                    {step.description}
                  </span>
                </span>
              </span>

              <span className="inline-flex items-center justify-center gap-1.5 self-start @lg:self-center shrink-0 px-3.5 py-2 pointer-coarse:min-h-10 rounded-xl text-xs font-extrabold bg-primary text-white group-hover:bg-primary-dark dark:bg-gold dark:text-on-gold dark:group-hover:bg-gold-hover transition-colors shadow-xs dark:shadow-glow-gold-xs ml-9 @lg:ml-0">
                <span>{step.ctaLabel}</span>
                <ArrowRight
                  size={13}
                  className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-3 min-w-0 flex-1">
                <span
                  className="w-6 h-6 rounded-full border border-neutral-600 dark:border-white/20 text-neutral-300 group-hover:border-primary dark:group-hover:border-gold group-hover:text-primary dark:group-hover:text-gold flex items-center justify-center text-xs font-bold tabular-nums shrink-0 transition-colors"
                  aria-hidden="true"
                >
                  {step.index}
                </span>
                <span className="text-xs sm:text-body-s font-semibold text-neutral-200 group-hover:text-neutral-50 transition-colors leading-snug">
                  {step.title}
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 shrink-0 text-xs font-semibold text-neutral-400 group-hover:text-primary dark:group-hover:text-gold transition-colors">
                <span className="hidden @md:inline">{step.ctaLabel}</span>
                <ArrowRight
                  size={14}
                  className="transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
                  aria-hidden="true"
                />
              </span>
            </>
          );

          return (
            <li key={step.id}>
              {step.href ? (
                <Link href={step.href} className={rowClassName}>
                  {rowContent}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={step.onClick}
                  className={rowClassName}
                >
                  {rowContent}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
