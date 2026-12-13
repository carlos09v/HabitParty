import { Award } from "lucide-react";
import { useTranslations } from "next-intl";
import { AchievementMedallion } from "@/components/showcase/AchievementMedallion";
import type { RarityThemeTokens } from "@/constants/achievements";
import type { AchievementItemResponseDTO } from "@/types/showcase";
import { cn } from "@/utils/cn";

interface LinkedAchievementCardProps {
  achievement?: AchievementItemResponseDTO;
  theme: RarityThemeTokens | null;
  copy: { title: string; description: string } | null;
}

export function LinkedAchievementCard({
  achievement,
  theme,
  copy,
}: LinkedAchievementCardProps) {
  const t = useTranslations("showcase.progression.achievement");
  const tRarities = useTranslations("showcase.rarities");

  return (
    <section
      className={cn(
        "app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3",
        theme?.cardBorder,
      )}
    >
      <div className="flex items-center gap-2">
        <Award
          size={16}
          className="text-gold-ink dark:text-gold shrink-0"
          aria-hidden="true"
        />
        <h3 className="text-body-s font-bold text-neutral-50">{t("title")}</h3>
      </div>

      {achievement && theme && copy ? (
        <div className="flex items-start gap-3">
          <AchievementMedallion
            iconKey={achievement.iconName}
            rarity={achievement.rarity}
            unlocked={achievement.unlocked}
            size="md"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-neutral-100 truncate">
                {copy.title}
              </span>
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
            </div>

            <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
              {copy.description}
            </p>

            <div className="flex items-center justify-between gap-2 mt-2 text-label-g font-semibold">
              <span
                className={
                  achievement.unlocked
                    ? "text-success-300 dark:text-emerald-300"
                    : "text-neutral-400"
                }
              >
                {achievement.unlocked ? t("unlockedStatus") : t("lockedStatus")}
              </span>
              <span className="font-mono text-gold-ink dark:text-gold tabular-nums">
                {t("pointsValue", {
                  points: achievement.points,
                })}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-neutral-400 leading-relaxed">
          {t("noAchievementRank")}
        </p>
      )}
    </section>
  );
}
