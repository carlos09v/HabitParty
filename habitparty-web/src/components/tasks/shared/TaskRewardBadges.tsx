"use client";

import { Flame, Sword, Swords, Zap } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import {
  DIFFICULTY_DOT_COLORS,
  DIFFICULTY_SWORD_COLORS,
  normalizeTaskDifficulty,
  normalizeTaskType,
  TASK_DIFFICULTY_META,
} from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { Task } from "@/types/task";
import { cn, formatCoins } from "@/utils";
import { isTaskCycleBasedStreak } from "@/utils/date";
import { computeTodoIncrementalRewardDelta } from "@/utils/taskEffortPolicy";

interface TaskRewardBadgesProps {
  task: Task;
  isCompact?: boolean;
  showStreak?: boolean;
  showRewards?: boolean;
  showDifficulty?: boolean;
  className?: string;
}

/**
 * Exibe as recompensas (XP/pts, Ouro/Créditos), indicador de esforço/dificuldade e Streak.
 * Regra: Ícone de streak (chama 🔥) é exibido em Tarefas Diárias (Daily) e Hábitos (Habit) com streak ativo (> 0).
 * No Modo Aventura (RPG), exibe o ícone de Espada da dificuldade; no Modo Essencial, exibe o indicador discreto em ponto.
 */
export function TaskRewardBadges({
  task,
  isCompact = false,
  showStreak = true,
  showRewards = false,
  showDifficulty = true,
  className,
}: TaskRewardBadgesProps) {
  const t = useTranslations("dashboard.taskShared");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const taskType = normalizeTaskType(task);
  const isTodo = taskType === "todo";
  const isHabit = taskType === "habit";
  const hasStreak =
    showStreak && !isTodo && typeof task.streak === "number" && task.streak > 0;
  if (!hasStreak && !showDifficulty && !showRewards) {
    return null;
  }
  const isCycleBasedStreak = isTaskCycleBasedStreak(task);

  const rawImportance = (
    task.importanceType ||
    task.importance ||
    "NORMAL"
  ).toUpperCase();
  const normalizedImportance: "LOW" | "NORMAL" | "HIGH" =
    rawImportance === "LOW" || rawImportance === "HIGH"
      ? rawImportance
      : "NORMAL";

  const normalizedDiff = isHabit
    ? normalizedImportance === "LOW"
      ? "TRIVIAL"
      : normalizedImportance === "HIGH"
        ? "HARD"
        : "MEDIUM"
    : normalizeTaskDifficulty(task.difficulty);
  const diffMeta =
    TASK_DIFFICULTY_META[normalizedDiff] || TASK_DIFFICULTY_META.MEDIUM;
  const DifficultySwordIcon = isHabit
    ? normalizedImportance === "HIGH"
      ? Swords
      : Sword
    : normalizedDiff === "MEDIUM" || normalizedDiff === "HARD"
      ? Swords
      : Sword;
  const diffLabel = isHabit
    ? t(`importances.${normalizedImportance}`)
    : t(`difficulties.${normalizedDiff}`);
  const gamifiedIndicatorTitle = isHabit
    ? t("badges.importanceTitle", { label: diffLabel })
    : t("badges.difficultyTitle", { label: diffLabel });

  const incrementalDelta =
    showRewards && isTodo && !task.completed
      ? computeTodoIncrementalRewardDelta(
          task,
          task.rewardXp ?? 0,
          task.rewardGold ?? 0,
        )
      : null;
  const displayedXp = incrementalDelta
    ? incrementalDelta.deltaXp
    : task.rewardXp;
  const displayedGold = incrementalDelta
    ? incrementalDelta.deltaCoins
    : task.rewardGold;
  const isIncrementalZeroDelta = Boolean(
    incrementalDelta &&
      incrementalDelta.deltaXp === 0 &&
      incrementalDelta.deltaCoins === 0,
  );

  return (
    <div
      className={cn(
        "flex items-center shrink-0",
        isCompact ? "gap-1 text-label-s" : "gap-1.5 text-tiny",
        className,
      )}
    >
      {/* Indicador de Dificuldade/Importância: Espada no modo Gamificado ou Ponto Luminoso no modo Produtividade */}
      {showDifficulty &&
        (isGamified ? (
          <span
            className={cn(
              "flex items-center gap-0.5 font-medium",
              DIFFICULTY_SWORD_COLORS[normalizedDiff] || diffMeta.color,
            )}
            title={gamifiedIndicatorTitle}
          >
            <DifficultySwordIcon
              size={isCompact ? 10 : 12}
              className="shrink-0"
            />
          </span>
        ) : (
          <span
            className="flex items-center gap-1 font-medium text-neutral-400"
            title={t("badges.effortTitle", { label: diffLabel })}
          >
            <span
              className={cn(
                "rounded-full shrink-0",
                isCompact ? "w-1.5 h-1.5" : "w-2 h-2",
                DIFFICULTY_DOT_COLORS[normalizedDiff],
              )}
            />
          </span>
        ))}

      {/* Streak (Chama - Exibido para Diárias e Hábitos) */}
      {hasStreak &&
        (() => {
          const current = task.streak ?? 0;
          const highest = Math.max(task.highestStreak ?? 0, current);
          const titleKey =
            highest > current
              ? isCycleBasedStreak
                ? "badges.streakCyclesWithRecordTitle"
                : "badges.streakWithRecordTitle"
              : isCycleBasedStreak
                ? "badges.streakCyclesTitle"
                : "badges.streakTitle";
          return (
            <span
              className="flex items-center gap-0.5 font-mono text-warning-400 dark:text-warning-500 font-semibold leading-none tabular-nums whitespace-nowrap"
              title={t(titleKey, { count: current, highest })}
            >
              <Flame
                size={isCompact ? 9 : 11}
                className="fill-current shrink-0"
              />
              <span>
                {task.streak}
                {isCycleBasedStreak ? "x" : "d"}
              </span>
            </span>
          );
        })()}

      {/* XP / Pontos e Ouro / Créditos (com suporte ao delta incremental em Afazeres reabertos) */}
      {showRewards && isIncrementalZeroDelta && incrementalDelta ? (
        <span
          className="px-1.5 py-0.5 rounded bg-surface/80 dark:bg-white/5 border border-neutral-700/60 dark:border-white/10 text-neutral-400 font-medium leading-none"
          title={t(
            isGamified
              ? "badges.reopenedAlreadyPaidTitle"
              : "badges.reopenedAlreadyPaidTitleProductivity",
            {
              xp: incrementalDelta.claimedXp,
              coins: formatCoins(incrementalDelta.claimedCoins, { locale }),
            },
          )}
        >
          {isGamified
            ? t("badges.reopenedAlreadyPaidShort")
            : t("badges.reopenedAlreadyPaidShortProductivity")}
        </span>
      ) : (
        <>
          {showRewards && displayedXp !== undefined && (
            <span
              className="flex items-center gap-0.5 font-mono tabular-nums text-magenta dark:text-fuchsia-300 font-medium"
              title={
                incrementalDelta
                  ? t(
                      isGamified
                        ? "badges.reopenedDeltaXpTitle"
                        : "badges.reopenedDeltaPointsTitle",
                      {
                        xp: displayedXp,
                        claimedXp: incrementalDelta.claimedXp,
                      },
                    )
                  : isGamified
                    ? t("badges.rewardXpTitle", { xp: displayedXp })
                    : t("badges.rewardPointsTitle", { xp: displayedXp })
              }
            >
              {isGamified && (
                <Zap
                  size={isCompact ? 8 : 10}
                  className="shrink-0"
                  aria-hidden="true"
                />
              )}
              +{displayedXp}
              {!isCompact && (isGamified ? " XP" : " pts")}
            </span>
          )}

          {showRewards && displayedGold !== undefined && (
            <span
              className={cn(
                "flex items-center gap-0.5 font-mono tabular-nums font-medium",
                isGamified ? "text-gold-ink dark:text-gold" : "text-info",
              )}
              title={
                incrementalDelta
                  ? t(
                      isGamified
                        ? "badges.reopenedDeltaGoldTitle"
                        : "badges.reopenedDeltaCreditsTitle",
                      {
                        gold: formatCoins(displayedGold, { locale }),
                        claimedCoins: formatCoins(
                          incrementalDelta.claimedCoins,
                          { locale },
                        ),
                      },
                    )
                  : isGamified
                    ? t("badges.rewardGoldTitle", {
                        gold: formatCoins(displayedGold, { locale }),
                      })
                    : t("badges.rewardCreditsTitle", {
                        gold: formatCoins(displayedGold, { locale }),
                      })
              }
            >
              <CoinIcon size={isCompact ? 9 : 11} />+
              {formatCoins(displayedGold, { locale })}
            </span>
          )}
        </>
      )}
    </div>
  );
}
