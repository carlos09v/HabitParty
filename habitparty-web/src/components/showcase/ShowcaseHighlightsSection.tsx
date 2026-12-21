"use client";

import { Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { AchievementMedallion } from "@/components/showcase/AchievementMedallion";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import {
  getRarityTheme,
  MAX_SHOWCASE_HIGHLIGHTS,
} from "@/constants/achievements";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type {
  AchievementItemResponseDTO,
  ArtifactItemResponseDTO,
  ProfileHighlightResponseDTO,
  ShowcaseStatsResponseDTO,
  TaskStreakHighlightDTO,
} from "@/types/showcase";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";
import { resolveUserLevelState } from "@/utils/levels";
import { resolveHighlightSlotCard } from "@/utils/showcaseUtils";

interface ShowcaseHighlightsSectionProps {
  user: UserResponseDTO;
  stats: ShowcaseStatsResponseDTO;
  highlights: ProfileHighlightResponseDTO[];
  achievements: AchievementItemResponseDTO[];
  artifacts?: ArtifactItemResponseDTO[];
  taskStreaks?: TaskStreakHighlightDTO[];
  isVisitorMode: boolean;
  onOpenPicker: (slotIndex: number) => void;
  onPreloadPicker?: () => void;
}

export function ShowcaseHighlightsSection({
  user,
  stats,
  highlights,
  achievements,
  artifacts = [],
  taskStreaks = [],
  isVisitorMode,
  onOpenPicker,
  onPreloadPicker,
}: ShowcaseHighlightsSectionProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("showcase.highlights");
  const tRarities = useTranslations("showcase.rarities");
  const tCatalog = useTranslations("showcase.catalog");
  const tBadges = useTranslations("showcase.accountBadges");
  const tArtifacts = useTranslations("showcase.artifacts");
  const { isGamified } = useExperienceMode();

  const { currentXp, levelTitle } = resolveUserLevelState(
    user,
    locale,
    isGamified,
    stats.totalXp,
  );

  const slots = useMemo(
    () =>
      Array.from({ length: MAX_SHOWCASE_HIGHLIGHTS }, (_, index) => {
        const highlight =
          highlights.find((h) => h.displayOrder === index) || null;
        const resolved = resolveHighlightSlotCard(highlight, {
          achievements,
          artifacts,
          taskStreaks,
          stats,
          isGamified,
          levelTitle,
          currentXp,
          tCatalog,
          tBadges,
          tArtifacts,
          tHighlights: t,
        });
        return { index, highlight, resolved };
      }),
    [
      highlights,
      achievements,
      artifacts,
      taskStreaks,
      stats,
      isGamified,
      levelTitle,
      currentXp,
      tCatalog,
      tBadges,
      tArtifacts,
      t,
    ],
  );

  const visibleSlots = isVisitorMode
    ? slots.filter((s) => s.resolved !== null && s.highlight !== null)
    : slots;
  const hasAnyHighlight = visibleSlots.length > 0;

  return (
    <section className="@container flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <AppSectionHeader
          title={isGamified ? t("titleGamified") : t("titleEssential")}
          actions={
            !isVisitorMode ? (
              <button
                type="button"
                onClick={() => onOpenPicker(0)}
                onMouseEnter={onPreloadPicker}
                onFocus={onPreloadPicker}
                className={APP_ACTION_SECONDARY}
              >
                <SlidersHorizontal size={14} aria-hidden="true" />
                <span>{t("customizeButton")}</span>
              </button>
            ) : undefined
          }
        />
        <p className="text-body-s text-neutral-300">
          {isVisitorMode
            ? t("subtitleVisitor")
            : isGamified
              ? t("subtitleGamified")
              : t("subtitleEssential")}
        </p>
      </div>

      {isVisitorMode && !hasAnyHighlight ? (
        <div className="app-card rounded-2xl p-6 text-center text-body-s text-neutral-400">
          {t("emptyVisitorText")}
        </div>
      ) : (
        <div
          className={cn(
            "grid grid-cols-1 @xl:grid-cols-2 gap-3.5",
            isVisitorMode
              ? visibleSlots.length === 1
                ? "max-w-md"
                : visibleSlots.length === 2
                  ? "@xl:grid-cols-2 max-w-2xl"
                  : visibleSlots.length === 3
                    ? "@3xl:grid-cols-3"
                    : "@4xl:grid-cols-4"
              : "@4xl:grid-cols-4",
          )}
        >
          {visibleSlots.map(({ index, highlight, resolved }) => {
            if (!resolved || !highlight) {
              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => onOpenPicker(index)}
                  onMouseEnter={onPreloadPicker}
                  onFocus={onPreloadPicker}
                  className="group rounded-2xl border border-dashed border-neutral-600/80 dark:border-white/18 hover:border-primary/55 dark:hover:border-primary-light/55 bg-card/60 hover:bg-card dark:bg-white/[0.02] dark:hover:bg-white/[0.04] p-4 flex flex-col items-center justify-center text-center gap-2 min-h-[136px] transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <div className="w-9 h-9 rounded-lg bg-surface dark:bg-white/[0.05] group-hover:bg-primary/15 border border-neutral-700/75 dark:border-white/12 group-hover:border-primary/40 flex items-center justify-center text-neutral-400 group-hover:text-primary dark:group-hover:text-primary-light transition-colors">
                    <Plus size={17} aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-200 group-hover:text-neutral-50">
                      {t("emptySlotTitle")}{" "}
                      <span className="font-mono tabular-nums">
                        #{index + 1}
                      </span>
                    </p>
                    <p className="text-label-g text-neutral-400 mt-0.5 max-w-[180px]">
                      {t("emptySlotCta")}
                    </p>
                  </div>
                </button>
              );
            }

            const theme = getRarityTheme(resolved.rarity);

            const cardTopContent = (
              <div className="flex items-start justify-between gap-2 w-full min-w-0">
                <AchievementMedallion
                  iconKey={resolved.iconKey}
                  rarity={resolved.rarity}
                  size="md"
                  fallback={
                    highlight.highlightType === "ARTIFACT" ? "gem" : "trophy"
                  }
                />

                <div className="flex flex-col items-end gap-1 min-w-0">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-tiny font-semibold border text-right max-w-full",
                      theme.badgeBg,
                      theme.badgeText,
                      theme.badgeBorder,
                    )}
                  >
                    {t(`typeBadge.${highlight.highlightType}`)} •{" "}
                    {tRarities(resolved.rarity)}
                  </span>

                  {resolved.extraBadge && (
                    <span className="text-label-g font-mono font-semibold tabular-nums text-gold-ink dark:text-gold">
                      {resolved.extraBadge}
                    </span>
                  )}
                </div>
              </div>
            );

            if (isVisitorMode) {
              return (
                <article
                  key={`slot-${index}`}
                  className={cn(
                    "app-card rounded-2xl p-4 flex flex-col justify-between gap-3 min-h-[136px]",
                    theme.cardBorder,
                  )}
                >
                  {cardTopContent}
                  <div className="w-full text-left">
                    <h3 className="text-body-s font-bold text-neutral-50 line-clamp-1">
                      {resolved.title}
                    </h3>
                    <p className="text-label-g text-neutral-300 line-clamp-2 mt-0.5 leading-snug font-normal">
                      {resolved.subtitle}
                    </p>
                  </div>
                </article>
              );
            }

            return (
              <button
                key={`slot-${index}`}
                type="button"
                aria-label={t("editSlotAria", {
                  slot: index + 1,
                  title: resolved.title,
                })}
                onClick={() => onOpenPicker(index)}
                onMouseEnter={onPreloadPicker}
                onFocus={onPreloadPicker}
                className={cn(
                  "group app-card rounded-2xl p-4 flex flex-col justify-between gap-3 min-h-[136px] hover:border-primary/50 dark:hover:border-primary-light/50 transition-colors cursor-pointer text-left outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  theme.cardBorder,
                )}
              >
                {cardTopContent}
                <div className="w-full flex items-end justify-between gap-2 text-left">
                  <div className="min-w-0 flex-1">
                    <span className="block text-body-s font-bold text-neutral-50 line-clamp-1">
                      {resolved.title}
                    </span>
                    <span className="block text-label-g text-neutral-300 line-clamp-2 mt-0.5 leading-snug font-normal">
                      {resolved.subtitle}
                    </span>
                  </div>
                  <Pencil
                    size={13}
                    aria-hidden="true"
                    className="text-neutral-400 group-hover:text-primary dark:group-hover:text-primary-light shrink-0 mb-0.5 transition-colors"
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
