"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  GripVertical,
  Loader2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import {
  buildFocusQueueDrillDownHref,
  RewardQueueTrackTimeBadge,
  RewardTrackTimeToggleButton,
} from "@/components/reward/RewardQueueTrackTimeControls";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { Input } from "@/components/ui/Input";
import type { RewardQueueItemDTO } from "@/types/reward";
import { cn } from "@/utils";
import { formatDurationMinSec } from "@/utils/focusFormatters";
import { REWARD_QUEUE_LIMITS } from "@/utils/rewardQueue";
import { normalizeSafeExternalUrl, toSafeExternalUrl } from "@/utils/url";

interface RewardQueueItemRowProps {
  item: RewardQueueItemDTO;
  pendingIndex: number | null;
  pendingCount: number;
  supportsTrackTime?: boolean;
  isNextPending?: boolean;
  isSortable?: boolean;
  reorderDisabledHint?: string;
  isBusy: boolean;
  isRowDisabled: boolean;
  isEditing: boolean;
  isConfirmingDelete: boolean;
  onStartEdit: (itemId: string) => void;
  onCancelEdit: () => void;
  onSaveEdit: (
    item: RewardQueueItemDTO,
    nextTitle: string,
    nextUrl: string,
    nextTrackTime: boolean,
  ) => Promise<void>;
  onToggleCompleted: (item: RewardQueueItemDTO) => Promise<void>;
  onToggleTrackTime?: (item: RewardQueueItemDTO) => Promise<void>;
  onDrillDownFocus?: () => void;
  onMovePending: (pendingIndex: number, delta: -1 | 1) => void;
  onRequestDelete: (itemId: string) => void;
  onCancelDelete: () => void;
  onDelete: (itemId: string) => Promise<void>;
}

export function RewardQueueItemRow({
  item,
  pendingIndex,
  pendingCount,
  supportsTrackTime = true,
  isNextPending = false,
  isSortable = false,
  reorderDisabledHint,
  isBusy,
  isRowDisabled,
  isEditing,
  isConfirmingDelete,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleCompleted,
  onToggleTrackTime,
  onDrillDownFocus,
  onMovePending,
  onRequestDelete,
  onCancelDelete,
  onDelete,
}: RewardQueueItemRowProps) {
  const t = useTranslations("rewards.queueModal");
  const [editTitle, setEditTitle] = useState(item.title);
  const [editUrl, setEditUrl] = useState(item.url ?? "");
  const [editTrackTime, setEditTrackTime] = useState(Boolean(item.trackTime));
  const [editError, setEditError] = useState<string | null>(null);
  const cancelDeleteBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isConfirmingDelete) {
      cancelDeleteBtnRef.current?.focus();
    }
  }, [isConfirmingDelete]);

  const handleConfirmDeleteKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      onCancelDelete();
    }
  };

  const canDrag = pendingIndex !== null && isSortable && !isEditing;
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: !canDrag,
  });

  const dragStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const safeUrl = toSafeExternalUrl(item.url);
  const isLocked = isBusy || isRowDisabled;

  const handleBeginEdit = () => {
    setEditTitle(item.title);
    setEditUrl(item.url ?? "");
    setEditTrackTime(Boolean(item.trackTime));
    setEditError(null);
    onStartEdit(item.id);
  };

  const handleSubmitEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const trimmedTitle = editTitle.trim();
    const rawUrl = editUrl.trim();
    if (!trimmedTitle) {
      setEditError(t("titleRequired"));
      return;
    }
    const normalizedUrl = rawUrl ? normalizeSafeExternalUrl(rawUrl) : null;
    if (
      rawUrl &&
      (!normalizedUrl ||
        normalizedUrl.length > REWARD_QUEUE_LIMITS.MAX_URL_LENGTH)
    ) {
      setEditError(t("invalidUrl"));
      return;
    }
    setEditError(null);
    await onSaveEdit(item, trimmedTitle, normalizedUrl ?? "", editTrackTime);
  };

  return (
    <div
      ref={pendingIndex !== null ? setNodeRef : undefined}
      style={pendingIndex !== null ? dragStyle : undefined}
      className={cn(
        "app-card flex items-start justify-between gap-2 px-3 py-2 rounded-xl border transition-colors",
        item.completed && "opacity-75",
        isNextPending &&
          !item.completed &&
          "border-primary/40 bg-primary/5 dark:border-primary-light/35 dark:bg-primary/8",
        isDragging &&
          "transition-none! opacity-90 border-primary/60 dark:border-primary-light/60 shadow-lg z-20",
      )}
    >
      {isEditing ? (
        <form
          onSubmit={(e) => {
            void handleSubmitEdit(e);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              setEditError(null);
              onCancelEdit();
            }
          }}
          className="flex flex-col gap-2 flex-1 min-w-0"
        >
          <Input
            type="text"
            value={editTitle}
            onChange={(e) => {
              setEditError(null);
              setEditTitle(
                e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH),
              );
            }}
            maxLength={REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH}
            compact
            autoFocus
            disabled={isBusy}
            aria-label={t("titleInputAria")}
          />
          <Input
            type="text"
            inputMode="url"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={editUrl}
            onChange={(e) => {
              setEditError(null);
              setEditUrl(
                e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_URL_LENGTH),
              );
            }}
            placeholder={t("urlPlaceholder")}
            maxLength={REWARD_QUEUE_LIMITS.MAX_URL_LENGTH}
            compact
            disabled={isBusy}
            aria-label={t("urlInputAria")}
          />
          {editError && (
            <p role="alert" className="text-tiny text-danger-400 font-medium">
              {editError}
            </p>
          )}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {(supportsTrackTime || item.trackTime) && (
              <RewardTrackTimeToggleButton
                variant="pill"
                compact
                pressed={editTrackTime}
                disabled={isBusy}
                onToggle={() => setEditTrackTime((prev) => !prev)}
                label={t("trackTimeEditLabel")}
              />
            )}
            <div className="flex items-center justify-end gap-1.5 ml-auto">
              <button
                type="button"
                onClick={() => {
                  setEditError(null);
                  onCancelEdit();
                }}
                className={cn(APP_ACTION_SECONDARY, "px-2.5 py-1 text-tiny")}
              >
                <X size={11} aria-hidden="true" />
                {t("cancelEdit")}
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-on-primary text-tiny font-semibold hover:bg-primary-hover cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                {isBusy ? (
                  <Loader2
                    size={11}
                    className="motion-safe:animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Check size={11} aria-hidden="true" />
                )}
                {t("saveEdit")}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {pendingIndex !== null && (
              <button
                type="button"
                {...(canDrag ? { ...attributes, ...listeners } : {})}
                disabled={!canDrag || isLocked}
                aria-label={t("dragItemAria", { title: item.title })}
                title={
                  !isSortable && reorderDisabledHint
                    ? reorderDisabledHint
                    : t("dragItemAria", { title: item.title })
                }
                className={cn(
                  "mt-0.5 p-1 rounded-md text-neutral-500 transition-colors shrink-0 touch-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  canDrag && !isLocked
                    ? "hover:text-neutral-200 hover:bg-neutral-50/6 cursor-grab active:cursor-grabbing"
                    : "opacity-35 cursor-not-allowed",
                )}
              >
                <GripVertical size={12} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              disabled={isLocked}
              onClick={() => void onToggleCompleted(item)}
              aria-pressed={item.completed}
              aria-label={t(
                item.completed ? "markPendingAria" : "markCompletedAria",
                { title: item.title },
              )}
              className={cn(
                "mt-0.5 size-5 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50",
                item.completed
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "border-neutral-600 hover:border-primary text-transparent hover:text-primary/60",
              )}
            >
              <Check size={12} aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                <span
                  className={cn(
                    "text-xs font-semibold text-neutral-100 wrap-break-word",
                    item.completed && "line-through text-neutral-400",
                  )}
                >
                  {item.title}
                </span>
                {isNextPending && !item.completed && (
                  <span className="px-1.5 py-0.5 rounded bg-primary/15 border border-primary/30 text-primary dark:text-primary-light text-tiny font-bold leading-none shrink-0">
                    {t("nextPendingTag")}
                  </span>
                )}
                <RewardQueueTrackTimeBadge
                  trackTime={item.trackTime}
                  trackedSeconds={item.trackedSeconds}
                  completed={item.completed}
                  supportsTrackTime={supportsTrackTime}
                  activeLabel={t("trackingEnabledTag")}
                  activeTitle={t("trackingEnabledBadgeTitle")}
                  trackedTitle={
                    (item.trackedSeconds ?? 0) > 0
                      ? t("drillDownFocusTitle", { title: item.title })
                      : undefined
                  }
                  drillDownHref={
                    (item.trackedSeconds ?? 0) > 0
                      ? buildFocusQueueDrillDownHref(item.title)
                      : undefined
                  }
                  drillDownAriaLabel={
                    (item.trackedSeconds ?? 0) > 0
                      ? t("drillDownFocusAria", {
                          title: item.title,
                          duration: formatDurationMinSec(
                            item.trackedSeconds ?? 0,
                          ),
                        })
                      : undefined
                  }
                  onDrillDown={onDrillDownFocus}
                />
              </div>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-tiny text-primary dark:text-primary-light hover:underline truncate max-w-full mt-0.5"
                >
                  <ExternalLink
                    size={10}
                    className="shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.url}</span>
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isConfirmingDelete ? (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onDelete(item.id)}
                  onKeyDown={handleConfirmDeleteKeyDown}
                  aria-label={t("confirmDeleteAria", { title: item.title })}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-tiny font-semibold transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-red-500"
                >
                  {isBusy ? (
                    <Loader2
                      size={11}
                      className="motion-safe:animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Trash2 size={11} aria-hidden="true" />
                  )}
                  <span>{t("confirmDeleteBtn")}</span>
                </button>
                <button
                  ref={cancelDeleteBtnRef}
                  type="button"
                  disabled={isBusy}
                  onClick={onCancelDelete}
                  onKeyDown={handleConfirmDeleteKeyDown}
                  aria-label={t("cancelDeleteAria", { title: item.title })}
                  className="p-1.5 rounded-md text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/8 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                {pendingIndex !== null && (
                  <>
                    <button
                      type="button"
                      disabled={!isSortable || pendingIndex === 0 || isLocked}
                      onClick={() => onMovePending(pendingIndex, -1)}
                      aria-label={t("moveUpAria", { title: item.title })}
                      title={
                        !isSortable && reorderDisabledHint
                          ? reorderDisabledHint
                          : t("moveUpAria", { title: item.title })
                      }
                      className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowUp size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        !isSortable ||
                        pendingIndex === pendingCount - 1 ||
                        isLocked
                      }
                      onClick={() => onMovePending(pendingIndex, 1)}
                      aria-label={t("moveDownAria", { title: item.title })}
                      title={
                        !isSortable && reorderDisabledHint
                          ? reorderDisabledHint
                          : t("moveDownAria", { title: item.title })
                      }
                      className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ArrowDown size={12} aria-hidden="true" />
                    </button>
                  </>
                )}
                {pendingIndex !== null &&
                  supportsTrackTime &&
                  onToggleTrackTime && (
                    <RewardTrackTimeToggleButton
                      variant="icon"
                      pressed={Boolean(item.trackTime)}
                      disabled={isLocked}
                      onToggle={() => void onToggleTrackTime(item)}
                      ariaLabel={t(
                        item.trackTime
                          ? "trackTimeDisableAria"
                          : "trackTimeEnableAria",
                        { title: item.title },
                      )}
                      title={t(
                        item.trackTime
                          ? "trackTimeDisableTitle"
                          : "trackTimeEnableTitle",
                      )}
                    />
                  )}
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={handleBeginEdit}
                  aria-label={t("editItemAria", { title: item.title })}
                  className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer disabled:opacity-40"
                >
                  <Pencil size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => onRequestDelete(item.id)}
                  aria-label={t("deleteItemAria", { title: item.title })}
                  className="p-1.5 rounded-md text-neutral-400 hover:text-danger-500 dark:hover:text-rose-400 hover:bg-danger-500/10 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer disabled:opacity-40"
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
