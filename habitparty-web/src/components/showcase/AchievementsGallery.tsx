"use client";

import { ArrowUpDown, Award, Flame } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { AchievementCard } from "@/components/showcase/AchievementCard";
import { AchievementMedallion } from "@/components/showcase/AchievementMedallion";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterTabStrip } from "@/components/ui/FilterTabStrip";
import { Pagination } from "@/components/ui/Pagination";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import {
  ACHIEVEMENT_CATEGORIES,
  ACHIEVEMENT_RARITIES,
  ACHIEVEMENTS_PER_PAGE,
} from "@/constants/achievements";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import {
  type ShowcaseRarityFilter,
  useShowcaseGalleryFilter,
} from "@/hooks/useShowcaseGalleryFilter";
import type {
  AchievementCategory,
  AchievementItemResponseDTO,
  AchievementRarity,
  ProfileHighlightResponseDTO,
} from "@/types/showcase";
import { cn } from "@/utils/cn";
import { resolveAchievementCopy } from "@/utils/showcaseUtils";

interface AchievementsGalleryProps {
  achievements: AchievementItemResponseDTO[];
  highlights: ProfileHighlightResponseDTO[];
  isVisitorMode: boolean;
  canViewStats?: boolean;
  isPanelActive?: boolean;
  onPinAchievement: (achievement: AchievementItemResponseDTO) => void;
  onUnpinAchievement?: (achievement: AchievementItemResponseDTO) => void;
}

type StatusFilter = "ALL" | "UNLOCKED" | "LOCKED";
type CategoryFilter = "ALL" | AchievementCategory;
type AchievementSortMode = "DEFAULT" | "CLOSEST" | "RECENT" | "RARITY";

const CATEGORY_FILTER_TABS: CategoryFilter[] = [
  "ALL",
  ...ACHIEVEMENT_CATEGORIES,
];

const RARITY_ORDER: Record<AchievementRarity, number> = {
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
};

export function AchievementsGallery({
  achievements,
  highlights,
  isVisitorMode,
  canViewStats = true,
  isPanelActive = true,
  onPinAchievement,
  onUnpinAchievement,
}: AchievementsGalleryProps) {
  const t = useTranslations("showcase.gallery");
  const tCategories = useTranslations("showcase.categories");
  const tRarities = useTranslations("showcase.rarities");
  const tCatalog = useTranslations("showcase.catalog");
  const { isGamified } = useExperienceMode();

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortMode, setSortMode] = useState<AchievementSortMode>("DEFAULT");
  const [pageState, setPageState] = useState({
    page: 1,
    visitorMode: isVisitorMode,
  });

  const currentPage =
    pageState.visitorMode === isVisitorMode ? pageState.page : 1;
  const setCurrentPage = (page: number) =>
    setPageState({ page, visitorMode: isVisitorMode });

  const {
    rarityFilter,
    setRarityFilter,
    searchQuery,
    setSearchQuery,
    isPinned,
    rarityOptions,
  } = useShowcaseGalleryFilter({
    highlights,
    highlightType: "ACHIEVEMENT",
    rarities: ACHIEVEMENT_RARITIES,
    rarityAllLabel: t("rarityFilterAll"),
    getRarityLabel: (rarity) => tRarities(rarity),
  });

  const totalUnlockedCount = useMemo(
    () => achievements.filter((a) => a.unlocked).length,
    [achievements],
  );

  const almostThereItems = useMemo(() => {
    if (isVisitorMode) return [];
    return achievements
      .filter(
        (ach) =>
          !ach.unlocked &&
          !ach.isSecret &&
          ach.progressPercent >= 50 &&
          ach.progressPercent < 100,
      )
      .sort(
        (a, b) => b.progressPercent - a.progressPercent || b.points - a.points,
      )
      .slice(0, 3);
  }, [achievements, isVisitorMode]);

  const baseCategoryAchievements = useMemo(() => {
    return achievements.filter((ach) => {
      if (categoryFilter !== "ALL" && ach.category !== categoryFilter) {
        return false;
      }
      if (rarityFilter !== "ALL" && ach.rarity !== rarityFilter) {
        return false;
      }
      return true;
    });
  }, [achievements, categoryFilter, rarityFilter]);

  const unlockedCount = useMemo(
    () => baseCategoryAchievements.filter((a) => a.unlocked).length,
    [baseCategoryAchievements],
  );
  const totalCategoryCount = baseCategoryAchievements.length;
  const lockedCount = totalCategoryCount - unlockedCount;

  const searchHaystackById = useMemo(() => {
    const secretHaystack = t("secretTitle").toLowerCase();
    const map = new Map<string, string>();
    for (const ach of achievements) {
      if (ach.isSecret && !ach.unlocked) {
        map.set(ach.id, secretHaystack);
      } else {
        const { title, description } = resolveAchievementCopy(
          ach,
          isGamified,
          tCatalog,
        );
        map.set(ach.id, `${title}\n${description}`.toLowerCase());
      }
    }
    return map;
  }, [achievements, isGamified, t, tCatalog]);

  const effectiveSortMode: AchievementSortMode =
    isVisitorMode && sortMode === "CLOSEST" ? "DEFAULT" : sortMode;

  const filteredAchievements = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = baseCategoryAchievements.filter((ach) => {
      if (isVisitorMode && !ach.unlocked) {
        return false;
      }
      if (!isVisitorMode) {
        if (statusFilter === "UNLOCKED" && !ach.unlocked) {
          return false;
        }
        if (statusFilter === "LOCKED" && ach.unlocked) {
          return false;
        }
      }
      if (query) {
        return searchHaystackById.get(ach.id)?.includes(query) ?? false;
      }
      return true;
    });

    if (effectiveSortMode === "DEFAULT") {
      return filtered;
    }

    return filtered.sort((a, b) => {
      if (effectiveSortMode === "CLOSEST") {
        // Prioriza conquistas bloqueadas não-secretas mais próximas de 100%
        const aLockedProgress = !a.unlocked && !a.isSecret ? 1 : 0;
        const bLockedProgress = !b.unlocked && !b.isSecret ? 1 : 0;
        if (aLockedProgress !== bLockedProgress) {
          return bLockedProgress - aLockedProgress;
        }
        if (!a.unlocked && !b.unlocked) {
          if (b.progressPercent !== a.progressPercent) {
            return b.progressPercent - a.progressPercent;
          }
        }
        return b.points - a.points;
      }

      if (effectiveSortMode === "RECENT") {
        const aTime = a.unlockedAt ? Date.parse(a.unlockedAt) : 0;
        const bTime = b.unlockedAt ? Date.parse(b.unlockedAt) : 0;
        if (aTime !== bTime) return bTime - aTime;
        return Number(b.unlocked) - Number(a.unlocked);
      }

      // RARITY
      const rarityDiff =
        (RARITY_ORDER[b.rarity] ?? 0) - (RARITY_ORDER[a.rarity] ?? 0);
      if (rarityDiff !== 0) return rarityDiff;
      if (b.points !== a.points) return b.points - a.points;
      return Number(b.unlocked) - Number(a.unlocked);
    });
  }, [
    baseCategoryAchievements,
    statusFilter,
    searchQuery,
    isVisitorMode,
    searchHaystackById,
    effectiveSortMode,
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAchievements.length / ACHIEVEMENTS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAchievements = useMemo(
    () =>
      filteredAchievements.slice(
        (safePage - 1) * ACHIEVEMENTS_PER_PAGE,
        safePage * ACHIEVEMENTS_PER_PAGE,
      ),
    [filteredAchievements, safePage],
  );

  const statusOptions = useMemo(
    () => [
      {
        value: "ALL" as const,
        label: t("statusFilter.ALL", { count: totalCategoryCount }),
      },
      {
        value: "UNLOCKED" as const,
        label: t("statusFilter.UNLOCKED", { count: unlockedCount }),
      },
      {
        value: "LOCKED" as const,
        label: t("statusFilter.LOCKED", { count: lockedCount }),
      },
    ],
    [t, totalCategoryCount, unlockedCount, lockedCount],
  );

  const sortOptions = useMemo(
    () => [
      { value: "DEFAULT", label: t("sortOptions.DEFAULT") },
      ...(!isVisitorMode
        ? [{ value: "CLOSEST", label: t("sortOptions.CLOSEST") }]
        : []),
      { value: "RECENT", label: t("sortOptions.RECENT") },
      { value: "RARITY", label: t("sortOptions.RARITY") },
    ],
    [t, isVisitorMode],
  );

  const showAlmostThereStrip =
    !isVisitorMode &&
    almostThereItems.length > 0 &&
    categoryFilter === "ALL" &&
    rarityFilter === "ALL" &&
    statusFilter === "ALL" &&
    effectiveSortMode === "DEFAULT" &&
    searchQuery.trim().length === 0;

  const categoryFilterOptions = useMemo(
    () =>
      CATEGORY_FILTER_TABS.map((cat) => ({
        id: cat,
        label: tCategories(
          (isGamified ? `${cat}.gamified` : `${cat}.essential`) as never,
        ),
      })),
    [tCategories, isGamified],
  );

  return (
    <section className="@container flex flex-col gap-3.5">
      {/* HEADER */}
      <div className="flex flex-col gap-1">
        <AppSectionHeader
          title={isGamified ? t("titleGamified") : t("titleEssential")}
        />
        <p className="text-body-s text-neutral-300">
          {isVisitorMode
            ? t("subtitleVisitor", {
                unlocked: totalUnlockedCount,
                total: achievements.length,
              })
            : isGamified
              ? t("subtitleGamified", { total: achievements.length })
              : t("subtitleEssential", { total: achievements.length })}
        </p>
      </div>

      {/* QUASE LÁ (DESTAQUE MOTIVACIONAL DE PRÓXIMAS CONQUISTAS) */}
      {showAlmostThereStrip && (
        <div
          className={cn(
            "app-card rounded-2xl p-4 flex flex-col gap-3",
            isGamified
              ? "border-amber-500/35 dark:border-gold/30"
              : "border-info/35 dark:border-info/30",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Flame
                size={15}
                className={cn(
                  "shrink-0",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "text-xs font-bold",
                  isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                )}
              >
                {t("almostThereTitle")}
              </span>
              <span className="text-xs text-neutral-400 hidden sm:inline">
                • {t("almostThereSubtitle")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 @xl:grid-cols-3 gap-2.5">
            {almostThereItems.map((ach) => {
              const { title } = resolveAchievementCopy(
                ach,
                isGamified,
                tCatalog,
              );
              return (
                <button
                  key={ach.code}
                  type="button"
                  onClick={() => {
                    setStatusFilter("LOCKED");
                    setSortMode("CLOSEST");
                    setSearchQuery(title);
                    setCurrentPage(1);
                  }}
                  className="flex items-center gap-3 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] hover:border-primary/50 dark:hover:border-primary-light/50 p-2.5 text-left transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <AchievementMedallion
                    iconKey={ach.iconName}
                    rarity={ach.rarity}
                    unlocked={false}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-neutral-100 truncate">
                        {title}
                      </span>
                      <span
                        className={cn(
                          "text-label-g font-mono font-semibold tabular-nums shrink-0",
                          isGamified
                            ? "text-gold-ink dark:text-gold"
                            : "text-info",
                        )}
                      >
                        {ach.progressPercent}%
                      </span>
                    </div>
                    <ProgressBar
                      as="span"
                      decorative
                      percent={ach.progressPercent}
                      className="h-1.5 mt-1.5 bg-neutral-700/75 dark:bg-white/[0.08]"
                      fillClassName={
                        isGamified ? "bg-amber-500 dark:bg-gold" : "bg-info"
                      }
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* CATEGORY FILTERS */}
      <FilterTabStrip
        options={categoryFilterOptions}
        value={categoryFilter}
        onChange={(next) => {
          setCategoryFilter(next);
          setCurrentPage(1);
        }}
        ariaLabel={t("categoryFilterAria")}
        className="w-full sm:w-fit"
      />

      {/* FILTER BAR: SEARCH + STATUS + RARITY + SORT */}
      <FilterBar
        search={{
          value: searchQuery,
          onChange: (val) => {
            setSearchQuery(val);
            setCurrentPage(1);
          },
          placeholder: t("searchPlaceholder"),
        }}
        middleActions={
          !isVisitorMode ? (
            <SegmentedControl
              ariaLabel={t("statusFilterAria")}
              options={statusOptions}
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setCurrentPage(1);
              }}
              size="sm"
              className="w-full md:w-auto"
            />
          ) : undefined
        }
        rightActions={
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <div className="w-full sm:w-44">
              <Select
                compact
                variant="filter"
                active={rarityFilter !== "ALL"}
                className="w-full"
                icon={
                  <Award
                    size={14}
                    className="text-neutral-300"
                    aria-hidden="true"
                  />
                }
                options={rarityOptions}
                value={rarityFilter}
                onChange={(val) => {
                  setRarityFilter((val || "ALL") as ShowcaseRarityFilter);
                  setCurrentPage(1);
                }}
                aria-label={t("rarityFilterAll")}
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                compact
                variant="filter"
                active={effectiveSortMode !== "DEFAULT"}
                className="w-full"
                icon={
                  <ArrowUpDown
                    size={14}
                    className="text-neutral-300"
                    aria-hidden="true"
                  />
                }
                options={sortOptions}
                value={effectiveSortMode}
                onChange={(val) => {
                  setSortMode((val || "DEFAULT") as AchievementSortMode);
                  setCurrentPage(1);
                }}
                aria-label={t("sortLabel")}
              />
            </div>
          </div>
        }
      />

      {isPanelActive && (
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {t("resultsStatus", { count: filteredAchievements.length })}
        </p>
      )}

      {/* GRID OF ACHIEVEMENT CARDS */}
      {filteredAchievements.length === 0 ? (
        <div className="app-card rounded-2xl border-dashed p-6 sm:p-10 text-center text-body-s text-neutral-400">
          {isVisitorMode ? t("emptyVisitorGallery") : t("emptySearch")}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4">
            {paginatedAchievements.map((ach) => (
              <AchievementCard
                key={ach.code}
                achievement={ach}
                isPinnedInShowcase={isPinned(ach.id, ach.code)}
                isVisitorMode={isVisitorMode}
                canViewStats={canViewStats}
                onPinToShowcase={onPinAchievement}
                onUnpinFromShowcase={onUnpinAchievement}
              />
            ))}
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={filteredAchievements.length}
              itemsPerPage={ACHIEVEMENTS_PER_PAGE}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      )}
    </section>
  );
}
