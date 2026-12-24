"use client";

import { CheckCircle2, Gem, Lock, Trophy } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { memo } from "react";
import { AchievementMedallion } from "@/components/showcase/AchievementMedallion";
import { GalleryPinButton } from "@/components/showcase/GalleryPinButton";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { getRarityTheme } from "@/constants/achievements";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { AchievementItemResponseDTO } from "@/types/showcase";
import { cn } from "@/utils/cn";
import { formatShortDate } from "@/utils/date";
import {
  resolveAchievementCopy,
  resolveArtifactCopy,
} from "@/utils/showcaseUtils";

interface AchievementCardProps {
  achievement: AchievementItemResponseDTO;
  isPinnedInShowcase: boolean;
  isVisitorMode: boolean;
  canViewStats?: boolean;
  onPinToShowcase: (achievement: AchievementItemResponseDTO) => void;
  onUnpinFromShowcase?: (achievement: AchievementItemResponseDTO) => void;
}

export const AchievementCard = memo(function AchievementCard({
  achievement,
  isPinnedInShowcase,
  isVisitorMode,
  canViewStats = true,
  onPinToShowcase,
  onUnpinFromShowcase,
}: AchievementCardProps) {
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();
  const userTimeZone = useUserStore((s) => s.user?.timezone);
  const t = useTranslations("showcase.gallery");
  const tRarities = useTranslations("showcase.rarities");
  const tCatalog = useTranslations("showcase.catalog");
  const tArtifacts = useTranslations("showcase.artifacts");
  const { isGamified } = useExperienceMode();

  const isSecretLocked = achievement.isSecret && !achievement.unlocked;
  const theme = getRarityTheme(achievement.rarity);

  const resolvedCopy = resolveAchievementCopy(
    achievement,
    isGamified,
    tCatalog,
  );
  const title = isSecretLocked ? t("secretTitle") : resolvedCopy.title;
  const description = isSecretLocked
    ? t("secretDescription")
    : resolvedCopy.description;

  const grantedArtifact =
    !isSecretLocked && achievement.grantedArtifact
      ? achievement.grantedArtifact
      : null;
  const grantedArtifactTheme = grantedArtifact
    ? getRarityTheme(grantedArtifact.rarity)
    : null;
  const grantedArtifactCopy = grantedArtifact
    ? resolveArtifactCopy(grantedArtifact, isGamified, tArtifacts)
    : null;

  const formattedUnlockDate = achievement.unlockedAt
    ? formatShortDate(achievement.unlockedAt, {
        includeYear: true,
        monthFormat: "short",
        locale,
        dateFormat,
        timeZone: userTimeZone,
      })
    : null;

  return (
    <article
      className={cn(
        "app-card rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition-colors",
        achievement.unlocked
          ? theme.cardBorder
          : "border-neutral-700/75 dark:border-white/[0.08] bg-surface/40 dark:bg-white/[0.02]",
      )}
    >
      {/* TOP ROW: ICON + RARITY + POINTS */}
      <div className="flex items-start justify-between gap-3">
        <AchievementMedallion
          iconKey={achievement.iconName}
          rarity={achievement.rarity}
          unlocked={achievement.unlocked}
          isSecretLocked={isSecretLocked}
          size="lg"
        />

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-tiny font-semibold border",
                theme.badgeBg,
                theme.badgeText,
                theme.badgeBorder,
              )}
            >
              {tRarities(achievement.rarity)}
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-tiny font-mono font-semibold tabular-nums bg-amber-500/12 dark:bg-gold/12 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/35">
              <Trophy size={10} aria-hidden="true" />
              {t("pointsBadge", { points: achievement.points })}
            </span>
          </div>

          {achievement.unlocked ? (
            <span className="inline-flex items-center gap-1 text-label-g font-semibold text-success-300 dark:text-emerald-400">
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>{t("unlockedBadge")}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-label-g font-medium text-neutral-400">
              <Lock size={11} aria-hidden="true" />
              <span>{t("lockedBadge")}</span>
            </span>
          )}
        </div>
      </div>

      {/* MIDDLE: TITLE + DESCRIPTION + LINKED RELIC */}
      <div className="flex-1 flex flex-col gap-2">
        <div>
          <h3
            className={cn(
              "text-body-m font-bold",
              achievement.unlocked ? "text-neutral-50" : "text-neutral-200",
            )}
          >
            {title}
          </h3>
          <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
            {description}
          </p>
        </div>

        {grantedArtifact && grantedArtifactTheme && grantedArtifactCopy && (
          <div
            className={cn(
              "inline-flex items-center gap-1.5 w-fit max-w-full px-2.5 py-1 rounded-lg border text-label-g font-semibold",
              grantedArtifactTheme.badgeBg,
              grantedArtifactTheme.badgeText,
              grantedArtifactTheme.badgeBorder,
            )}
          >
            <Gem size={11} className="shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t(
                achievement.unlocked ? "relicGrantedLabel" : "grantsRelicLabel",
                { name: grantedArtifactCopy.name },
              )}
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM: PROGRESS BAR OR UNLOCK DATE + PIN BUTTON */}
      <div className="pt-2.5 border-t border-neutral-700/70 dark:border-white/[0.08] flex flex-col gap-2">
        {!isSecretLocked && canViewStats && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-label-g font-medium">
              <span className="text-neutral-300 font-mono tabular-nums">
                {t("progressLabel", {
                  current: achievement.currentValue,
                  target: achievement.targetValue,
                })}
              </span>
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  achievement.unlocked
                    ? "text-gold-ink dark:text-gold"
                    : "text-neutral-400",
                )}
              >
                {achievement.progressPercent}%
              </span>
            </div>

            <ProgressBar
              percent={achievement.progressPercent}
              className="h-1.5 bg-neutral-700/75 dark:bg-white/[0.08]"
              fillClassName={cn(
                "rounded-full transition-transform duration-500",
                achievement.unlocked ? theme.progressFill : "bg-primary",
              )}
              ariaLabel={t("progressLabel", {
                current: achievement.currentValue,
                target: achievement.targetValue,
              })}
            />
          </div>
        )}

        {achievement.unlocked && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            {formattedUnlockDate ? (
              <span className="text-label-g text-neutral-400 font-mono tabular-nums">
                {t("unlockedOn", { date: formattedUnlockDate })}
              </span>
            ) : (
              <span />
            )}

            {!isVisitorMode && (
              <GalleryPinButton
                isPinned={isPinnedInShowcase}
                pinnedLabel={t("pinnedInShowcase")}
                pinLabel={t("pinToShowcase")}
                unpinLabel={t("unpinFromShowcase")}
                itemTitle={title}
                onPin={() => onPinToShowcase(achievement)}
                onUnpin={
                  onUnpinFromShowcase
                    ? () => onUnpinFromShowcase(achievement)
                    : undefined
                }
              />
            )}
          </div>
        )}
      </div>
    </article>
  );
});
