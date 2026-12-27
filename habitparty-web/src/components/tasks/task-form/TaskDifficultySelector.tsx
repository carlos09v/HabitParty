"use client";

import { Gauge, Sword, Swords } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Select } from "@/components/ui/Select";
import {
  DIFFICULTY_DOT_COLORS,
  DIFFICULTY_REWARDS,
  DIFFICULTY_SWORD_COLORS,
  TASK_DIFFICULTY_META,
  TASK_DIFFICULTY_OPTIONS,
} from "@/constants/task";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { TaskDifficultyOption } from "@/types/task";
import { cn } from "@/utils";
import { formatCoins } from "@/utils/economy";

const DIFFICULTY_RANK: Record<TaskDifficultyOption, number> = {
  TRIVIAL: 0,
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
};

interface TaskDifficultySelectorProps {
  value: TaskDifficultyOption;
  onChange: (value: TaskDifficultyOption) => void;
  minDifficulty?: TaskDifficultyOption;
  disabled?: boolean;
}

export function TaskDifficultySelector({
  value,
  onChange,
  minDifficulty,
  disabled = false,
}: TaskDifficultySelectorProps) {
  const t = useTranslations("tasks.taskModal.basicFields");
  const tOptions = useTranslations("tasks.options");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const minRank = minDifficulty ? DIFFICULTY_RANK[minDifficulty] : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <Select
        label={
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-body-s text-neutral-100 font-medium">
              {isGamified ? t("difficultyLabel") : t("effortLabel")}
            </span>
            <InfoTooltip
              title={
                isGamified
                  ? t("difficultyTooltipTitle")
                  : t("effortTooltipTitle")
              }
              icon={
                isGamified ? (
                  <Swords
                    size={14}
                    className="text-gold-ink dark:text-gold shrink-0"
                  />
                ) : (
                  <Gauge size={14} className="text-info shrink-0" />
                )
              }
              triggerLabel={t("stillInDoubt")}
              align="right"
              ariaLabel={
                isGamified ? t("difficultyTooltipAria") : t("effortTooltipAria")
              }
            >
              <p className="text-neutral-300 leading-relaxed text-label-g">
                {isGamified
                  ? t("difficultyTooltipIntro")
                  : t("effortTooltipIntro")}
              </p>

              <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
                {TASK_DIFFICULTY_OPTIONS.map((opt) => {
                  const meta = TASK_DIFFICULTY_META[opt.id];
                  const reward = DIFFICULTY_REWARDS[opt.id];
                  const coinsFormatted = formatCoins(reward.gold, { locale });
                  const DifficultyIcon =
                    opt.id === "MEDIUM" || opt.id === "HARD" ? Swords : Sword;
                  return (
                    <li key={opt.id} className="leading-relaxed">
                      <strong
                        className={cn(
                          "font-bold whitespace-nowrap",
                          meta.color,
                        )}
                      >
                        {isGamified ? (
                          <DifficultyIcon
                            size={12}
                            className={cn(
                              "inline -mt-0.5 mr-1",
                              DIFFICULTY_SWORD_COLORS[opt.id],
                            )}
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className={cn(
                              "inline-block size-2 rounded-full align-middle mr-1.5 -mt-0.5",
                              DIFFICULTY_DOT_COLORS[opt.id],
                            )}
                            aria-hidden="true"
                          />
                        )}
                        {tOptions(`difficulties.${opt.id}`)}:
                      </strong>{" "}
                      <span className="text-neutral-300">
                        <strong className="font-mono tabular-nums text-neutral-100">
                          +{reward.xp} {isGamified ? "XP" : "pts"} • +
                          {coinsFormatted}{" "}
                          <CoinIcon size={11} className="inline -mt-0.5" />
                        </strong>{" "}
                        — {t(`difficultyDescriptions.${opt.id}`)}
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div className="text-tiny text-neutral-300 bg-surface/80 dark:bg-white/[0.04] rounded-md p-2 border border-neutral-700/75 dark:border-white/10">
                <strong className="text-gold-ink dark:text-gold block mb-0.5">
                  {t("difficultyGuideTitle")}
                </strong>
                {t.rich("difficultyGuideTrivial", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                })}
                <br />
                {t.rich("difficultyGuideEasy", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                })}
                <br />
                {t.rich("difficultyGuideMedium", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                })}
                <br />
                {t.rich("difficultyGuideHard", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                })}
              </div>
            </InfoTooltip>
          </div>
        }
        options={TASK_DIFFICULTY_OPTIONS.filter((opt) =>
          minRank !== undefined ? DIFFICULTY_RANK[opt.id] >= minRank : true,
        ).map((opt) => {
          const DifficultyIcon =
            opt.id === "MEDIUM" || opt.id === "HARD" ? Swords : Sword;
          return {
            value: opt.id,
            label: tOptions(`difficulties.${opt.id}`),
            icon: isGamified ? (
              <DifficultyIcon
                size={14}
                className={cn(
                  "shrink-0",
                  DIFFICULTY_SWORD_COLORS[opt.id] || "text-neutral-400",
                )}
              />
            ) : (
              <span
                className={cn(
                  "w-2.5 h-2.5 rounded-full shrink-0",
                  DIFFICULTY_DOT_COLORS[opt.id] || "bg-neutral-400",
                )}
              />
            ),
          };
        })}
        value={value}
        onChange={(val) => onChange(val as TaskDifficultyOption)}
        disabled={disabled}
        compact
      />
      {minDifficulty && minRank !== undefined && minRank > 0 && (
        <p className="text-tiny text-warning-500 dark:text-warning-400 leading-snug px-0.5">
          {t(
            isGamified
              ? "difficultyMinHardcoreHint"
              : "difficultyMinStrictHint",
            { difficulty: tOptions(`difficulties.${minDifficulty}`) },
          )}
        </p>
      )}
      {value === "HARD" && (
        <p
          className={cn(
            "text-tiny rounded-lg border px-2.5 py-1.5 leading-snug",
            isGamified
              ? "text-gold-ink dark:text-amber-300/90 bg-amber-500/[0.08] border-amber-500/30 dark:border-gold/30"
              : "text-info bg-info/10 border-info/30",
          )}
        >
          {isGamified
            ? t("hardSplitHint", {
                xp: DIFFICULTY_REWARDS.HARD.xp,
                gold: formatCoins(DIFFICULTY_REWARDS.HARD.gold, { locale }),
              })
            : t("hardSplitHintProductivity", {
                xp: DIFFICULTY_REWARDS.HARD.xp,
                gold: formatCoins(DIFFICULTY_REWARDS.HARD.gold, { locale }),
              })}
        </p>
      )}
    </div>
  );
}
