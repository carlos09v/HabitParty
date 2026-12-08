"use client";

import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Gift,
  HelpCircle,
  KanbanSquare,
  ListPlus,
  MailCheck,
  MailWarning,
  Sparkles,
  Timer,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ResendVerificationButton } from "@/components/auth/ResendVerificationButton";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useExperienceMode } from "@/hooks/useExperienceMode";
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
  user,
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

  const storeEmailVerified = useUserStore((s) => s.user?.emailVerified);
  const storeEmail = useUserStore((s) => s.user?.email);
  const storeTodayTaskCompleted = useUserStore((s) => s.todayTaskCompleted);
  const storeTodayFocusMinutes = useUserStore((s) => s.todayFocusMinutes);

  const effectiveEmailVerified = isSameStoreUser
    ? (storeEmailVerified ?? user?.emailVerified)
    : user?.emailVerified;
  const effectiveEmail = isSameStoreUser
    ? (storeEmail ?? user?.email)
    : user?.email;

  // Mantém o passo opcional de e-mail visível nesta visita caso tenha começado pendente e seja confirmado ao vivo
  const [startedWithUnverifiedEmail, setStartedWithUnverifiedEmail] = useState(
    () => effectiveEmailVerified === false,
  );
  useEffect(() => {
    if (effectiveEmailVerified === false) {
      setStartedWithUnverifiedEmail(true);
    }
  }, [effectiveEmailVerified]);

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
            !tx.isReversal &&
            Boolean(tx.transactionType) &&
            TASK_COMPLETION_TRANSACTION_TYPES.has(tx.transactionType ?? "") &&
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
    if (
      transactions.some(
        (tx) =>
          !tx.isReversal &&
          Boolean(tx.transactionType) &&
          TASK_COMPLETION_TRANSACTION_TYPES.has(tx.transactionType ?? ""),
      )
    ) {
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

  // Reconcilia passos reais de domínio (tarefa concluída e foco registrado) automaticamente via fila serializada
  useEffect(() => {
    if (isCompleted) return;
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
    isCompleted,
    hasEvidenceOfTaskCompletion,
    hasEvidenceOfFocusCompletion,
    completedSet,
  ]);

  const handleToggleCollapse = useCallback(() => {
    const nextCollapsed = !isCollapsed;
    void patchOnboardingGuide({ collapsed: nextCollapsed }).then((res) => {
      if (!res.success && res.error) {
        toast.error(res.error);
      }
    });
  }, [isCollapsed]);

  const handleDismiss = useCallback(
    (showRestoreHint: boolean) => {
      if (showRestoreHint) {
        toast.info(t("dismissToast"));
      }
      void patchOnboardingGuide({ dismissed: true }).then((res) => {
        if (!res.success && res.error) {
          toast.error(res.error);
        }
      });
    },
    [t],
  );

  const progressPercent = Math.round((completedCount / totalRequired) * 100);
  const nextPendingStep = REQUIRED_ONBOARDING_GUIDE_STEPS.find(
    (step) => !completedSet.has(step),
  );

  // Banner celebratório compacto quando o usuário completa 4/4 e ainda não fechou
  if (isCompleted) {
    return (
      <section
        aria-label={t("ariaLabel")}
        className="w-full shrink-0 rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.07] dark:bg-emerald-500/10 px-4 py-3.5 shadow-xs dark:shadow-none"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-success-300 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Trophy size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-neutral-100 leading-tight">
                  {t("completedTitle")}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-tiny font-bold bg-emerald-500/15 border border-emerald-500/30 text-success-300 dark:text-emerald-300 tabular-nums">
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
            className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/20 hover:bg-emerald-500/30 text-success-300 dark:text-emerald-200 border border-emerald-500/35 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <CheckCircle2 size={14} aria-hidden="true" />
            <span>{t("completedCloseBtn")}</span>
          </button>
        </div>
      </section>
    );
  }

  // Barra recolhida (1 linha compacta com controle único de expansão + botão de dispensar)
  if (isCollapsed) {
    return (
      <section
        aria-label={t("ariaLabel")}
        className="w-full shrink-0 rounded-xl border border-primary/25 dark:border-gold/25 bg-card dark:bg-white/[0.03] px-3.5 py-2.5 shadow-xs dark:shadow-none"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleToggleCollapse}
            aria-expanded={false}
            className="flex items-center justify-between gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-lg py-0.5 pr-1 hover:bg-surface/60 dark:hover:bg-white/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring group"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-primary/10 dark:bg-gold/15 border border-primary/25 dark:border-gold/30 text-primary dark:text-gold flex items-center justify-center shrink-0">
                <Compass size={15} aria-hidden="true" />
              </span>
              <span className="text-xs sm:text-sm font-bold text-neutral-100 truncate">
                {t("title")}
              </span>
              <span className="px-2 py-0.5 rounded-full text-tiny font-bold bg-primary/10 dark:bg-gold/15 border border-primary/25 dark:border-gold/30 text-primary-dark dark:text-gold tabular-nums shrink-0">
                {t("progressPill", {
                  completed: completedCount,
                  total: totalRequired,
                })}
              </span>
              <span className="hidden @md:block w-24 shrink-0">
                <ProgressBar
                  decorative
                  percent={progressPercent}
                  className="h-1.5 bg-neutral-700/60 dark:bg-white/10"
                  fillClassName="bg-linear-to-r from-primary to-gold-graphic"
                />
              </span>
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-neutral-300 group-hover:text-neutral-100 shrink-0">
              <span className="hidden sm:inline">{t("expandBtn")}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleDismiss(true)}
            aria-label={t("dismissAria")}
            title={t("dismissBtn")}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-surface/80 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const showEmailStep =
    effectiveEmailVerified === false || startedWithUnverifiedEmail;
  const isEmailConfirmed = effectiveEmailVerified === true;

  const steps: Array<{
    id: OnboardingGuideStep;
    index: number;
    title: string;
    description: string;
    ctaLabel: string;
    icon: typeof CheckCircle2;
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
      icon: hasColumns ? CheckCircle2 : ListPlus,
      onClick: hasColumns ? scrollToDashboardTasksPanel : onCreateFirstColumn,
    },
    {
      id: "COMPLETE_FIRST_FOCUS",
      index: 2,
      title: t("steps.completeFirstFocus.title"),
      description: isGamified
        ? t("steps.completeFirstFocus.descGamified")
        : t("steps.completeFirstFocus.descProductivity"),
      ctaLabel: t("steps.completeFirstFocus.cta"),
      icon: Timer,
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
      icon: Gift,
      href: "/rewards?create=true",
    },
    {
      id: "EXPLORE_KANBAN",
      index: 4,
      title: t("steps.exploreKanban.title"),
      description: t("steps.exploreKanban.desc"),
      ctaLabel: t("steps.exploreKanban.cta"),
      icon: KanbanSquare,
      href: "/tasks",
    },
  ];

  return (
    <section
      aria-label={t("ariaLabel")}
      className="w-full shrink-0 rounded-2xl border border-primary/25 dark:border-gold/25 bg-card dark:bg-white/[0.03] shadow-xs dark:shadow-none overflow-hidden"
    >
      {/* Cabeçalho + Progresso */}
      <div className="px-4 pt-3.5 pb-3 border-b border-neutral-700/60 dark:border-white/10 bg-primary/[0.03] dark:bg-gold/[0.03]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-primary/10 dark:bg-gold/15 border border-primary/25 dark:border-gold/30 text-primary dark:text-gold flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles size={16} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-neutral-100 leading-tight">
                  {t("title")}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-tiny font-bold bg-primary/10 dark:bg-gold/15 border border-primary/25 dark:border-gold/30 text-primary-dark dark:text-gold tabular-nums">
                  {t("progressPill", {
                    completed: completedCount,
                    total: totalRequired,
                  })}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5 leading-snug">
                {isGamified ? t("subtitleGamified") : t("subtitleProductivity")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-neutral-400 hover:text-neutral-100 hover:bg-surface/80 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              aria-expanded={true}
              title={t("collapseBtn")}
            >
              <span className="hidden sm:inline">{t("collapseBtn")}</span>
              <ChevronUp size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleDismiss(true)}
              aria-label={t("dismissAria")}
              title={t("dismissBtn")}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-surface/80 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>

        <ProgressBar
          decorative
          percent={progressPercent}
          className="h-1.5 mt-2.5 bg-neutral-700/60 dark:bg-white/10"
          fillClassName="bg-linear-to-r from-primary to-gold-graphic"
        />
      </div>

      {/* Grade dos 4 Passos Principais + 5º Passo Opcional de E-mail */}
      <div className="p-3.5 sm:p-4 flex flex-col gap-3">
        <ol className="grid grid-cols-1 @xl:grid-cols-2 gap-2.5">
          {steps.map((step) => {
            const StepIcon = step.icon;
            const done = completedSet.has(step.id);
            const isNext = !done && nextPendingStep === step.id;

            const ctaClassName = cn(
              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              isNext
                ? "bg-primary/15 hover:bg-primary/25 text-primary-dark dark:bg-gold/20 dark:hover:bg-gold/30 dark:text-gold border border-primary/30 dark:border-gold/35"
                : "bg-surface/80 hover:bg-surface text-neutral-200 dark:bg-white/5 dark:hover:bg-white/10 border border-neutral-700/80 dark:border-white/10",
            );

            return (
              <li
                key={step.id}
                className={cn(
                  "rounded-xl border p-3 flex items-start gap-3 transition-colors",
                  done
                    ? "bg-emerald-500/[0.05] dark:bg-emerald-500/[0.07] border-emerald-500/30"
                    : isNext
                      ? "bg-surface/65 dark:bg-white/[0.04] border-primary/35 dark:border-gold/35"
                      : "bg-surface/40 dark:bg-white/[0.02] border-neutral-700/70 dark:border-white/10",
                )}
              >
                <div
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-extrabold tabular-nums border",
                    done
                      ? "bg-emerald-500/20 border-emerald-500/40 text-success-300 dark:text-emerald-400"
                      : isNext
                        ? "bg-primary/15 dark:bg-gold/20 border-primary/35 dark:border-gold/40 text-primary-dark dark:text-gold"
                        : "bg-surface dark:bg-white/5 border-neutral-700 dark:border-white/15 text-neutral-400",
                  )}
                  aria-hidden="true"
                >
                  {done ? <Check size={13} strokeWidth={2.75} /> : step.index}
                </div>

                <div className="min-w-0 flex-1 flex flex-col gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <StepIcon
                        size={14}
                        aria-hidden="true"
                        className={cn(
                          "shrink-0",
                          done
                            ? "text-success-300 dark:text-emerald-400"
                            : isNext
                              ? "text-primary dark:text-gold"
                              : "text-neutral-400",
                        )}
                      />
                      <h3
                        className={cn(
                          "text-xs sm:text-sm font-bold leading-snug truncate",
                          done
                            ? "text-neutral-300 line-through decoration-emerald-500/60"
                            : "text-neutral-100",
                        )}
                      >
                        {step.title}
                      </h3>
                    </div>
                    <p
                      className={cn(
                        "text-xs leading-relaxed mt-0.5",
                        done ? "text-neutral-400" : "text-neutral-300",
                      )}
                    >
                      {step.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    {done ? (
                      <span className="inline-flex items-center gap-1 text-tiny font-bold text-success-300 dark:text-emerald-400">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        <span>{t("stepDoneBadge")}</span>
                      </span>
                    ) : step.href ? (
                      <Link href={step.href} className={ctaClassName}>
                        <span>{step.ctaLabel}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={step.onClick}
                        className={ctaClassName}
                      >
                        <span>{step.ctaLabel}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>

        {/* 5º Passo Opcional: Confirmação de E-mail (visível apenas quando e-mail ainda não confirmado) */}
        {showEmailStep && (
          <div
            className={cn(
              "rounded-xl border border-dashed p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors",
              isEmailConfirmed
                ? "bg-emerald-500/[0.06] border-emerald-500/35"
                : "bg-amber-500/[0.06] dark:bg-gold/[0.06] border-amber-500/35 dark:border-gold/30",
            )}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={cn(
                  "w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border",
                  isEmailConfirmed
                    ? "bg-emerald-500/20 border-emerald-500/40 text-success-300 dark:text-emerald-400"
                    : "bg-amber-500/15 dark:bg-gold/15 border-amber-500/35 dark:border-gold/35 text-gold-ink dark:text-gold",
                )}
                aria-hidden="true"
              >
                {isEmailConfirmed ? (
                  <MailCheck size={15} />
                ) : (
                  <MailWarning size={15} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={cn(
                      "text-xs sm:text-sm font-bold leading-snug",
                      isEmailConfirmed
                        ? "text-neutral-300 line-through decoration-emerald-500/60"
                        : "text-neutral-100",
                    )}
                  >
                    {t("steps.verifyEmail.title")}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md text-tiny font-bold uppercase tracking-wide bg-surface dark:bg-white/10 border border-neutral-700/70 dark:border-white/15 text-neutral-300">
                    {t("optionalBadge")}
                  </span>
                  {isEmailConfirmed && (
                    <span className="inline-flex items-center gap-1 text-tiny font-bold text-success-300 dark:text-emerald-400">
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>{t("steps.verifyEmail.confirmedBadge")}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed mt-0.5">
                  {isEmailConfirmed
                    ? t("steps.verifyEmail.confirmedDesc")
                    : isGamified
                      ? t("steps.verifyEmail.descGamified")
                      : t("steps.verifyEmail.descProductivity")}
                </p>
              </div>
            </div>

            {!isEmailConfirmed && (
              <div className="shrink-0 sm:self-center">
                <ResendVerificationButton email={effectiveEmail} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rodapé leve com link para Central de Ajuda */}
      <div className="px-4 py-2 border-t border-neutral-700/50 dark:border-white/8 bg-surface/35 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-neutral-400">{t("footerNote")}</span>
        <Link
          href="/help"
          className="inline-flex items-center gap-1.5 font-semibold text-primary-dark dark:text-gold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring rounded"
        >
          <HelpCircle size={13} aria-hidden="true" />
          <span>{t("footerHelpLink")}</span>
        </Link>
      </div>
    </section>
  );
}
