import { closestCenter, DndContext } from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToWindowEdges,
} from "@dnd-kit/modifiers";
import { rectSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { Crown, Plus, Target, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo, useCallback, useMemo } from "react";
import { reorderFocusActivities } from "@/actions/focusActions";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
  APP_META_TEXT,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import {
  MAX_FOCUS_ACTIVITIES_FREE,
  MAX_FOCUS_ACTIVITIES_PREMIUM,
} from "@/constants/focusRules";
import { useReorderableList } from "@/hooks/useReorderableList";
import type { FocusActivity, FocusColumnOption } from "@/types/focus";
import { cn } from "@/utils";
import { SortableFocusActivityCard } from "./SortableFocusActivityCard";

const DND_MODIFIERS = [restrictToParentElement, restrictToWindowEdges];

interface FocusActivitiesSectionProps {
  activities: FocusActivity[];
  columnOptions?: FocusColumnOption[];
  todayDurationByActivityId?: Record<string, number>;
  isPremium?: boolean;
  activeTargetId?: string;
  isTimerActive?: boolean;
  isTimerRunning?: boolean;
  onToggleTimer?: () => void;
  selectedActivityId?: string | null;
  onSelectActivity?: (activityId: string | null) => void;
  onToggleActivityFilter?: (activityId: string | null) => void;
  onStartFocus: (activity: FocusActivity) => void;
  onOpenCreateModal: () => void;
  onOpenUpgradeModal: () => void;
  onContextMenu: (e: React.MouseEvent, activity: FocusActivity) => void;
}

export const FocusActivitiesSection = memo(function FocusActivitiesSection({
  activities,
  columnOptions = [],
  todayDurationByActivityId,
  isPremium = false,
  activeTargetId,
  isTimerActive = false,
  isTimerRunning = false,
  onToggleTimer,
  selectedActivityId,
  onSelectActivity,
  onToggleActivityFilter,
  onStartFocus,
  onOpenCreateModal,
  onOpenUpgradeModal,
  onContextMenu,
}: FocusActivitiesSectionProps) {
  const t = useTranslations("focus.activities");
  const maxActivities = isPremium
    ? MAX_FOCUS_ACTIVITIES_PREMIUM
    : MAX_FOCUS_ACTIVITIES_FREE;
  const isLimitReached = activities.length >= maxActivities;

  const handleReorderServer = useCallback(
    async (updates: { id: string; newIndex: number }[]) => {
      return reorderFocusActivities(
        updates.map((u) => ({ id: u.id, orderIndex: u.newIndex })),
      );
    },
    [],
  );

  const {
    items: orderedActivities,
    sensors,
    handleDragEnd,
  } = useReorderableList<FocusActivity>({
    initialItems: activities,
    onReorderServerAction: handleReorderServer,
    maxUnlockedCount: isPremium ? undefined : MAX_FOCUS_ACTIVITIES_FREE,
  });

  const unlockedActivityIds = useMemo(
    () =>
      (isPremium
        ? orderedActivities
        : orderedActivities.slice(0, MAX_FOCUS_ACTIVITIES_FREE)
      ).map((act) => act.id),
    [orderedActivities, isPremium],
  );

  const canReorder = unlockedActivityIds.length > 1;

  const selectedActivity = useMemo(
    () =>
      selectedActivityId
        ? orderedActivities.find((act) => act.id === selectedActivityId) || null
        : null,
    [orderedActivities, selectedActivityId],
  );

  const handleSelectCard = useCallback(
    (act: FocusActivity) => {
      onSelectActivity?.(act.id);
    },
    [onSelectActivity],
  );

  const handleToggleFilter = useCallback(
    (act: FocusActivity) => {
      onToggleActivityFilter?.(act.id);
    },
    [onToggleActivityFilter],
  );

  const linkedColumnNamesByActivityId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const col of columnOptions) {
      if (
        !col.linkedFocusActivityId ||
        col.includeInFocus === false ||
        col.isVisible === false
      ) {
        continue;
      }
      const list = map.get(col.linkedFocusActivityId) ?? [];
      if (col.name) {
        list.push(col.name);
      }
      map.set(col.linkedFocusActivityId, list);
    }
    return map;
  }, [columnOptions]);

  const planName = isPremium ? t("planPremium") : t("planFree");
  const createButtonAria = isLimitReached
    ? isPremium
      ? t("maxLimitReachedTitle", { max: maxActivities })
      : t("goPremiumButton")
    : t("newActivityButton");

  const renderCards = () => (
    <div className="relative grid grid-cols-1 md:grid-cols-2 gap-2.5 p-0.5">
      {orderedActivities.map((act, index) => {
        const isLocked = !isPremium && index >= maxActivities;
        const isActTarget = Boolean(isTimerActive && activeTargetId === act.id);
        const isActStaged = Boolean(
          !isTimerActive && activeTargetId === act.id,
        );
        const isActRunning = Boolean(isActTarget && isTimerRunning);
        const isActFiltered = selectedActivityId === act.id;
        const todayMinutes = todayDurationByActivityId?.[act.id] ?? 0;
        const linkedColumnNames = linkedColumnNamesByActivityId.get(act.id);

        return (
          <SortableFocusActivityCard
            key={act.id}
            variant="activity"
            activity={act}
            linkedColumnNames={linkedColumnNames}
            todayMinutes={todayMinutes}
            isLocked={isLocked}
            dragDisabled={!canReorder}
            onLockedClick={onOpenUpgradeModal}
            isActiveTarget={isActTarget}
            isStagedTarget={isActStaged}
            isTimerRunning={isActRunning}
            onToggleTimer={onToggleTimer}
            isSelected={isActFiltered}
            onSelect={handleSelectCard}
            onToggleFilter={
              onToggleActivityFilter ? handleToggleFilter : undefined
            }
            onStartFocus={onStartFocus}
            onContextMenu={onContextMenu}
          />
        );
      })}
    </div>
  );

  return (
    <section
      id="focus-activities-section"
      className="flex flex-col gap-3 w-full"
      aria-label={t("sectionAria")}
    >
      {/* Header com Título, Contador, Escopo, Filtro e Botão de Criar */}
      <AppSectionHeader
        title={t("title")}
        titleId="focus-activities-title"
        actions={
          <button
            type="button"
            onClick={isLimitReached ? onOpenUpgradeModal : onOpenCreateModal}
            disabled={isLimitReached && isPremium}
            aria-label={createButtonAria}
            className={cn(
              isLimitReached && !isPremium
                ? APP_ACTION_VIP
                : APP_ACTION_SECONDARY,
              "min-h-8 pointer-coarse:min-h-9",
            )}
            title={
              isLimitReached
                ? isPremium
                  ? t("maxLimitReachedTitle", { max: maxActivities })
                  : t("upgradeLimitTitle")
                : t("createActivityTitle")
            }
          >
            {isLimitReached && !isPremium ? (
              <>
                <Crown size={14} aria-hidden="true" className="shrink-0" />
                <span>{t("goPremiumButton")}</span>
              </>
            ) : (
              <>
                <Plus size={14} strokeWidth={2.25} aria-hidden="true" />
                <span className="hidden sm:inline">
                  {t("newActivityButton")}
                </span>
              </>
            )}
          </button>
        }
      >
        <span
          className={APP_SECTION_COUNT}
          title={
            isLimitReached
              ? t("limitReachedTitle", {
                  current: orderedActivities.length,
                  max: maxActivities,
                  plan: planName,
                })
              : t("limitUsedTitle", {
                  current: orderedActivities.length,
                  max: maxActivities,
                })
          }
        >
          {orderedActivities.length}/{maxActivities}
        </span>

        {isPremium && (
          <span className={APP_META_TEXT}>
            <Crown
              size={12}
              aria-hidden="true"
              className="text-gold-ink dark:text-gold shrink-0"
            />
            <span>{planName}</span>
          </span>
        )}

        {selectedActivity && (
          <div className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-0.5 rounded-full bg-primary/12 dark:bg-primary/20 border border-primary/45 dark:border-primary-light/45 text-xs text-primary dark:text-primary-light font-medium">
            <span className="text-label-g text-neutral-300 hidden sm:inline">
              {t("filteringLabel")}
            </span>
            <span className="font-semibold truncate max-w-[130px]">
              {selectedActivity.name}
            </span>
            <button
              type="button"
              onClick={() => onToggleActivityFilter?.(null)}
              className="min-w-6 min-h-6 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-full flex items-center justify-center hover:bg-primary/15 dark:hover:bg-primary-light/15 text-primary dark:text-primary-light transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              title={t("clearFilterTitle")}
              aria-label={t("clearFilterAria", {
                name: selectedActivity.name,
              })}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </div>
        )}
      </AppSectionHeader>

      {/* Lista de Atividades (DndContext permanece montado para evitar remount dos cards ao cruzar 1 <-> 2 itens) */}
      {orderedActivities.length === 0 ? (
        <div className="w-full flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30 py-7 px-5 gap-2.5">
          <Target
            size={20}
            aria-hidden="true"
            className="text-neutral-300 shrink-0"
          />
          <h3 className="text-body-s font-semibold text-neutral-100">
            {t("emptyState")}
          </h3>
          {!isLimitReached && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              className={cn(APP_ACTION_SECONDARY, "mt-0.5")}
            >
              <Plus size={14} strokeWidth={2.25} aria-hidden="true" />
              <span>{t("createFirstButton")}</span>
            </button>
          )}
        </div>
      ) : (
        <DndContext
          id="focus-activities-dnd-context"
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
          modifiers={DND_MODIFIERS}
          autoScroll={false}
        >
          <SortableContext
            items={canReorder ? unlockedActivityIds : []}
            strategy={rectSortingStrategy}
          >
            {renderCards()}
          </SortableContext>
        </DndContext>
      )}
    </section>
  );
});
