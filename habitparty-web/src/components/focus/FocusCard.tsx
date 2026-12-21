import {
  Backpack,
  Check,
  Columns3,
  ExternalLink,
  Filter,
  GripVertical,
  ListChecks,
  Loader2,
  Lock,
  MoreVertical,
  Package,
  Pause,
  Play,
  Ticket,
  Timer,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { type CSSProperties, type HTMLAttributes, memo } from "react";
import { getFocusIcon } from "@/constants/focusIcons";
import { PACKAGE_LEVEL_COLOR } from "@/constants/reward";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import type { FocusActivity } from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import {
  cn,
  openContextMenuFromButton,
  STOP_DRAG_PROPAGATION_PROPS,
} from "@/utils";
import {
  formatBackpackItemRemainingTime,
  formatFocusMinutes,
  isBackpackItemTimeDepleted,
} from "@/utils/focusFormatters";
import {
  BACKEND_TO_UI_PACKAGE,
  getRewardIcon,
  toPackageMessageKey,
} from "@/utils/rewardMapper";
import { toSafeExternalUrl } from "@/utils/url";

export interface FocusCardBaseProps {
  isActiveTarget?: boolean;
  isTimerRunning?: boolean;
  onToggleTimer?: () => void;
  onLockedClick?: () => void;
  isDragging?: boolean;
  sortableRef?: (node: HTMLElement | null) => void;
  sortableActivatorRef?: (node: HTMLElement | null) => void;
  sortableStyle?: CSSProperties;
  sortableAttributes?: HTMLAttributes<HTMLElement>;
  sortableListeners?: HTMLAttributes<HTMLElement>;
}

export interface FocusActivityCardVariantProps extends FocusCardBaseProps {
  variant: "activity";
  activity: FocusActivity;
  linkedColumnNames?: string[];
  todayMinutes?: number;
  isStagedTarget?: boolean;
  isSelected?: boolean;
  isLocked?: boolean;
  onSelect?: (activity: FocusActivity) => void;
  onToggleFilter?: (activity: FocusActivity) => void;
  onStartFocus: (activity: FocusActivity) => void;
  onContextMenu: (e: React.MouseEvent, activity: FocusActivity) => void;
}

export interface FocusBackpackCardVariantProps extends FocusCardBaseProps {
  variant: "backpack";
  item: InventoryItemResponseDTO;
  isSelected?: boolean;
  isConsuming?: boolean;
  onSelect?: (item: InventoryItemResponseDTO) => void;
  onStartFocus: (item: InventoryItemResponseDTO) => void;
  onContextMenu: (e: React.MouseEvent, item: InventoryItemResponseDTO) => void;
  onConsume?: (item: InventoryItemResponseDTO) => void;
}

export type FocusCardProps =
  | FocusActivityCardVariantProps
  | FocusBackpackCardVariantProps;

/**
 * Card Unificado de Foco para Atividades e Itens da Mochila.
 * Usa o padrão de stretched button (`before:absolute before:inset-0`) + alça de drag dedicada
 * para eliminar `nested-interactive`, preservando teclado 100% nativo e desacoplando `@dnd-kit`.
 */
export const FocusCard = memo(function FocusCard(props: FocusCardProps) {
  const t = useTranslations("focus.card");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const {
    isActiveTarget = false,
    isTimerRunning = false,
    onToggleTimer,
    isDragging = false,
    sortableRef,
    sortableActivatorRef,
    sortableStyle,
    sortableAttributes,
    sortableListeners,
  } = props;

  const isActivity = props.variant === "activity";
  const activity = isActivity ? props.activity : null;
  const linkedColumnNames = isActivity ? (props.linkedColumnNames ?? []) : [];
  const linkedColumnsCount =
    linkedColumnNames.length > 0
      ? linkedColumnNames.length
      : (activity?.linkedColumnIds?.length ?? 0);
  const todayMinutes = isActivity ? (props.todayMinutes ?? 0) : 0;
  const isStagedTarget = isActivity ? Boolean(props.isStagedTarget) : false;
  const isLocked = isActivity ? Boolean(props.isLocked) : false;
  const item = !isActivity ? props.item : null;
  const isConsuming = !isActivity ? Boolean(props.isConsuming) : false;
  const isSelected = Boolean(props.isSelected);
  const isDraggable = isActivity && !isLocked && Boolean(sortableListeners);

  const IconComponent = isActivity
    ? getFocusIcon(activity?.icon)
    : item?.rewardIcon
      ? getRewardIcon(item.rewardIcon, item.rewardType)
      : isGamified
        ? Backpack
        : Package;

  const uiPackageLevel = item?.rewardPackageLevel
    ? BACKEND_TO_UI_PACKAGE[item.rewardPackageLevel]
    : undefined;
  const packageBadgeColor = uiPackageLevel
    ? PACKAGE_LEVEL_COLOR[toPackageMessageKey(uiPackageLevel)]
    : null;
  const isTimeDepleted = isBackpackItemTimeDepleted(item?.remainingSeconds);

  const title = isActivity
    ? activity?.name || ""
    : item?.rewardName || t("defaultItemName");

  const handleCardClick = () => {
    if (isLocked) {
      props.onLockedClick?.();
      return;
    }
    if (isActivity && props.onSelect && activity) {
      props.onSelect(activity);
    } else if (!isActivity && item) {
      if (isTimeDepleted) {
        if (!isConsuming) {
          props.onConsume?.(item);
        }
      } else if (props.onSelect) {
        props.onSelect(item);
      }
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isActivity && activity) {
      props.onContextMenu(e, activity);
    } else if (!isActivity && item) {
      props.onContextMenu(e, item);
    }
  };

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isLocked) {
      props.onLockedClick?.();
      return;
    }
    if (isActiveTarget && onToggleTimer) {
      if (isActivity && activity) {
        useFocusTimerStore.getState().syncTargetMetadata({
          id: activity.id,
          name: activity.name,
          icon: activity.icon,
          targetMinutes: activity.targetTimeMinutes,
          recordType: activity.recordType,
        });
      } else if (!isActivity && item) {
        useFocusTimerStore.getState().syncTargetMetadata({
          id: item.inventoryItemId,
          name: item.rewardName,
          icon: item.rewardIcon,
        });
      }
      onToggleTimer();
    } else {
      if (isActivity && activity) {
        props.onStartFocus(activity);
      } else if (!isActivity && item) {
        props.onStartFocus(item);
      }
    }
  };

  return (
    <article
      ref={sortableRef}
      style={sortableStyle}
      data-focus-card="true"
      data-selected={isSelected}
      onContextMenu={handleContextMenu}
      className={cn(
        "app-card group relative flex items-center justify-between rounded-xl transition-[border-color,background-color,opacity,transform] duration-150 select-none p-3.5 sm:p-4 gap-3 focus-within:ring-2 focus-within:ring-focus-ring/45",
        isSelected
          ? "bg-primary/8 dark:bg-primary/15 border-primary/65 dark:border-primary-light/60 colorful:bg-primary/14 colorful:dark:bg-primary/22 colorful:shadow-sm"
          : isActiveTarget
            ? isGamified
              ? "border-amber-500/55 dark:border-gold/50 bg-amber-500/6 dark:bg-gold/7 colorful:shadow-sm"
              : "border-sky-600/55 dark:border-info/50 bg-sky-500/6 dark:bg-info/7 colorful:shadow-sm"
            : isStagedTarget
              ? "border-neutral-500/80 dark:border-white/24 bg-card-hover/65 dark:bg-surface/75 colorful:border-primary/40 colorful:dark:border-primary-light/35"
              : isLocked
                ? "bg-surface/65 dark:bg-surface/40 border-neutral-700/75 dark:border-white/10 opacity-90 hover:opacity-100 hover:border-amber-500/45 dark:hover:border-gold/40"
                : "hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/20 colorful:hover:border-primary/45 colorful:dark:hover:border-primary-light/40",
        isDragging &&
          "transition-none! opacity-80 border-primary/60 dark:border-primary-light/60 shadow-xl z-50 will-change-transform",
      )}
    >
      {/* Esquerda: Alça de Drag dedicada + Botão Stretched de Seleção */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
        {isDraggable && (
          <button
            ref={sortableActivatorRef}
            type="button"
            {...sortableAttributes}
            {...sortableListeners}
            aria-label={t("reorderActivityAria", { title })}
            className="relative z-10 min-w-6 min-h-8 pointer-coarse:min-w-9 pointer-coarse:min-h-9 -ml-1.5 flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 cursor-grab active:cursor-grabbing shrink-0 touch-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring transition-colors"
          >
            <GripVertical size={14} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={handleCardClick}
          aria-label={
            isLocked
              ? t("lockedActivityAria", { title })
              : isActivity
                ? t("selectActivityAria", { title })
                : t("selectItemAria", { title })
          }
          className="cursor-pointer rounded-xl focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring before:content-[''] before:absolute before:inset-0 before:rounded-xl"
        />

        <div className="pointer-events-none flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 text-left">
          <div
            className={cn(
              "rounded-lg flex items-center justify-center shrink-0 border transition-colors size-10",
              isActiveTarget
                ? isGamified
                  ? "bg-amber-500/12 border-amber-500/45 text-gold-ink dark:bg-gold/15 dark:border-gold/45 dark:text-gold"
                  : "bg-sky-500/12 border-sky-600/45 text-sky-700 dark:bg-info/15 dark:border-info/45 dark:text-info"
                : isSelected
                  ? "bg-primary/15 border-primary/45 text-primary dark:text-primary-light"
                  : isLocked
                    ? "bg-surface dark:bg-white/5 border-neutral-700/75 dark:border-white/12 text-neutral-400"
                    : "bg-surface/80 dark:bg-white/6 border-neutral-700/75 dark:border-white/12 text-neutral-300 group-hover:text-neutral-50 group-hover:border-neutral-500 dark:group-hover:border-white/25 colorful:bg-primary/10 colorful:dark:bg-primary/18 colorful:border-primary/25 colorful:dark:border-primary-light/25 colorful:text-primary colorful:dark:text-primary-light",
            )}
          >
            <IconComponent size={20} aria-hidden="true" />
          </div>

          <div className="flex flex-col min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
              <h3 className="font-semibold text-neutral-50 truncate max-w-full text-body-s sm:text-body-m">
                {title}
              </h3>

              {isLocked && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/12 text-gold-ink border border-amber-500/35 dark:bg-gold/15 dark:text-gold dark:border-gold/35 text-label-g font-semibold shrink-0">
                  <Lock size={10} aria-hidden="true" />
                  {t("pausedBadge")}
                </span>
              )}

              {uiPackageLevel && packageBadgeColor && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-label-g font-semibold border shrink-0",
                    packageBadgeColor,
                  )}
                >
                  {item?.rewardPackageLevel
                    ? t(`packageLevels.${item.rewardPackageLevel}`)
                    : uiPackageLevel}
                </span>
              )}

              {isActiveTarget && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-label-g font-semibold shrink-0",
                    isGamified
                      ? "bg-amber-500/12 border-amber-500/40 text-gold-ink dark:bg-gold/15 dark:border-gold/40 dark:text-gold"
                      : "bg-sky-500/12 border-sky-600/40 text-sky-700 dark:bg-info/15 dark:border-info/40 dark:text-info",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      isGamified ? "bg-amber-500 dark:bg-gold" : "bg-info",
                      isTimerRunning && "motion-safe:animate-pulse",
                    )}
                  />
                  {t("inTimerBadge")}
                </span>
              )}
            </div>

            {/* Subtítulo / Detalhe de Tempo */}
            {isActivity ? (
              <div
                className={cn(
                  "flex flex-wrap items-center gap-x-2 gap-y-0.5 text-tiny mt-0.5",
                  isSelected || isActiveTarget
                    ? "text-neutral-200"
                    : "text-neutral-400",
                )}
              >
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Timer
                    size={12}
                    aria-hidden="true"
                    className="text-neutral-400"
                  />
                  {activity?.recordType === "POMO"
                    ? t("pomodoroDuration", {
                        minutes: activity?.targetTimeMinutes || 35,
                      })
                    : t("freeStopwatch")}
                </span>
                {todayMinutes > 0 && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-px rounded bg-emerald-500/12 border border-emerald-500/30 text-success-300 dark:text-emerald-300 font-mono font-semibold tabular-nums">
                    {t("todayDurationBadge", {
                      duration: formatFocusMinutes(todayMinutes),
                    })}
                  </span>
                )}
                {linkedColumnsCount > 0 && (
                  <span
                    title={
                      linkedColumnNames.length > 0
                        ? t("linkedListsTitle", {
                            lists: linkedColumnNames.join(", "),
                          })
                        : undefined
                    }
                    className="inline-flex items-center gap-1 px-1.5 py-px rounded bg-primary/10 dark:bg-white/6 border border-primary/25 dark:border-white/12 text-primary dark:text-neutral-200 font-medium"
                  >
                    <Columns3
                      size={10}
                      aria-hidden="true"
                      className="shrink-0"
                    />
                    {linkedColumnNames.length > 0 && (
                      <span className="sr-only">
                        {t("linkedListsTitle", {
                          lists: linkedColumnNames.join(", "),
                        })}
                      </span>
                    )}
                    <span
                      aria-hidden={linkedColumnNames.length > 0 || undefined}
                    >
                      {t("linkedListsBadge", { count: linkedColumnsCount })}
                    </span>
                  </span>
                )}
              </div>
            ) : item?.remainingSeconds !== undefined &&
              item?.remainingSeconds !== null ? (
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 font-mono font-semibold text-tiny tabular-nums leading-none",
                    isTimeDepleted
                      ? "text-success-300 dark:text-emerald-400"
                      : isGamified
                        ? "text-gold-ink dark:text-gold"
                        : "text-sky-700 dark:text-info",
                  )}
                >
                  <Timer size={11} aria-hidden="true" className="shrink-0" />
                  {formatBackpackItemRemainingTime(
                    item.remainingSeconds,
                    locale,
                  )}
                </span>
                {item.selectedQueueTitle && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary/10 border border-primary/25 text-primary dark:text-primary-light text-tiny font-semibold truncate max-w-44">
                    <ListChecks
                      size={10}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.selectedQueueTitle}</span>
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="inline-flex items-center gap-1 text-tiny text-neutral-400 leading-none">
                  <Ticket size={11} aria-hidden="true" />
                  {t("activeCoupon")}
                </span>
                {item?.selectedQueueTitle && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary/10 border border-primary/25 text-primary dark:text-primary-light text-tiny font-semibold truncate max-w-44">
                    <ListChecks
                      size={10}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.selectedQueueTitle}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Direita: Ações elevadas acima do stretched button (z-10) */}
      <div className="relative z-10 flex items-center gap-1.5 shrink-0">
        {!isActivity && toSafeExternalUrl(item?.selectedQueueUrl) && (
          <a
            href={toSafeExternalUrl(item?.selectedQueueUrl) ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => e.stopPropagation()}
            title={item?.selectedQueueUrl ?? undefined}
            aria-label={t("openQueueLinkAria", {
              title: item?.selectedQueueTitle ?? title,
            })}
            className="flex items-center justify-center rounded-lg border border-transparent text-primary dark:text-primary-light hover:bg-primary/15 min-w-8 min-h-8 pointer-coarse:min-w-9 pointer-coarse:min-h-9 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        )}
        {isActivity && activity && props.onToggleFilter && (
          <button
            type="button"
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => {
              e.stopPropagation();
              props.onToggleFilter?.(activity);
            }}
            aria-pressed={isSelected}
            aria-label={
              isSelected
                ? t("clearMetricsFilterAria", { title })
                : t("filterMetricsAria", { title })
            }
            title={
              isSelected
                ? t("clearMetricsFilterTitle")
                : t("filterMetricsTitle")
            }
            className={cn(
              "flex items-center justify-center rounded-lg border transition-colors cursor-pointer min-w-8 min-h-8 pointer-coarse:min-w-9 pointer-coarse:min-h-9 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isSelected
                ? "bg-primary text-on-primary border-primary"
                : "border-transparent text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6",
            )}
          >
            <Filter size={14} aria-hidden="true" />
          </button>
        )}

        {!isActivity && isTimeDepleted ? (
          <button
            type="button"
            disabled={isConsuming}
            aria-busy={isConsuming}
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => {
              e.stopPropagation();
              if (item && !isConsuming) {
                props.onConsume?.(item);
              }
            }}
            aria-label={t("completeItemAria", { title })}
            title={t("completeItemTitle")}
            className="flex items-center justify-center rounded-lg border transition-colors cursor-pointer bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-neutral-950 dark:border-emerald-400 disabled:opacity-65 disabled:cursor-not-allowed min-w-9 min-h-9 pointer-coarse:min-w-10 pointer-coarse:min-h-10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {isConsuming ? (
              <Loader2
                size={18}
                aria-hidden="true"
                className="motion-safe:animate-spin"
              />
            ) : (
              <Check size={18} aria-hidden="true" className="stroke-3" />
            )}
          </button>
        ) : isLocked ? (
          <button
            type="button"
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => {
              e.stopPropagation();
              props.onLockedClick?.();
            }}
            aria-label={t("lockedActivityAria", { title })}
            title={t("lockedActivityTitle")}
            className="flex items-center justify-center rounded-lg border transition-colors duration-150 cursor-pointer bg-amber-500/12 hover:bg-amber-500/20 text-gold-ink dark:text-gold border-amber-500/45 dark:border-gold/35 hover:border-amber-600 dark:hover:border-gold/65 min-w-9 min-h-9 pointer-coarse:min-w-10 pointer-coarse:min-h-10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <Lock size={16} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={handleActionClick}
            aria-label={
              isActiveTarget
                ? isTimerRunning
                  ? t("pauseFocusAria", { title })
                  : t("resumeFocusAria", { title })
                : t("startFocusAria", { title })
            }
            title={
              isActiveTarget
                ? isTimerRunning
                  ? t("pauseFocusTitle")
                  : t("resumeFocusTitle")
                : t("startFocusTitle")
            }
            className={cn(
              "flex items-center justify-center rounded-lg border transition-colors cursor-pointer min-w-9 min-h-9 pointer-coarse:min-w-10 pointer-coarse:min-h-10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isActiveTarget && isTimerRunning
                ? "bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold border-transparent"
                : isActiveTarget
                  ? isGamified
                    ? "bg-amber-500/15 border-amber-500/50 text-gold-ink hover:bg-gold-warm hover:text-on-gold dark:bg-gold/15 dark:border-gold/45 dark:text-gold"
                    : "bg-info/15 border-info/50 text-sky-700 dark:text-info hover:bg-info hover:text-white"
                  : "bg-surface hover:bg-surface-hover dark:bg-white/6 dark:hover:bg-white/12 border-neutral-600/80 dark:border-white/18 text-neutral-200 hover:text-neutral-50",
            )}
          >
            {isActiveTarget && isTimerRunning ? (
              <Pause size={16} aria-hidden="true" className="fill-current" />
            ) : (
              <Play
                size={16}
                aria-hidden="true"
                className="fill-current ml-0.5"
              />
            )}
          </button>
        )}

        <button
          type="button"
          {...STOP_DRAG_PROPAGATION_PROPS}
          onClick={(e) => openContextMenuFromButton(e, handleContextMenu)}
          aria-label={t("moreActionsAria", { title })}
          title={t("moreActionsAria", { title })}
          className="flex items-center justify-center rounded-lg border border-transparent text-neutral-400 hover:text-neutral-50 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring min-w-9 min-h-9 pointer-coarse:min-w-10 pointer-coarse:min-h-10"
        >
          <MoreVertical size={16} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
});
