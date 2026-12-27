"use client";

import {
  ChevronDown,
  ChevronRight,
  Clock,
  Link2,
  ListChecks,
  Plus,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  RewardQueueTrackTimeBadge,
  RewardTrackTimeToggleButton,
} from "@/components/reward/RewardQueueTrackTimeControls";
import { useResolvedIsPremium } from "@/components/ui/CatalogItemShared";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Input } from "@/components/ui/Input";
import { useUIStore } from "@/store/uiStore";
import {
  getMaxPendingQueueItems,
  REWARD_QUEUE_LIMITS,
  validateQueueItemUrl,
} from "@/utils/rewardQueue";
import { toSafeExternalUrl } from "@/utils/url";

export interface DraftInitialQueueItem {
  tempId: string;
  title: string;
  url: string | null;
  trackTime: boolean;
}

interface RewardInitialQueueSectionProps {
  items: DraftInitialQueueItem[];
  supportsTrackTime?: boolean;
  onAdd: (title: string, url: string | null, trackTime: boolean) => void;
  onRemove: (tempId: string) => void;
  disabled?: boolean;
}

export function RewardInitialQueueSection({
  items,
  supportsTrackTime = true,
  onAdd,
  onRemove,
  disabled = false,
}: RewardInitialQueueSectionProps) {
  const t = useTranslations("rewards.formModal");
  const [isExpanded, setIsExpanded] = useState(items.length > 0);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftUrl, setDraftUrl] = useState("");
  const [draftTrackTime, setDraftTrackTime] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const effectiveDraftTrackTime = supportsTrackTime && draftTrackTime;
  const isPremium = useResolvedIsPremium(false);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const maxPendingItems = getMaxPendingQueueItems(isPremium);

  const isLimitReached = items.length >= maxPendingItems;
  const open = isExpanded || items.length > 0;

  const handleAddDraft = () => {
    if (disabled || isLimitReached) return;
    const trimmedTitle = draftTitle.trim();
    if (!trimmedTitle) return;

    const urlCheck = validateQueueItemUrl(draftUrl);
    if (!urlCheck.ok) {
      setError(t("initialQueueInvalidUrl"));
      return;
    }
    const normalizedUrl = urlCheck.url;

    const normalizedKey = trimmedTitle.toLowerCase();
    const isDuplicate = items.some(
      (item) =>
        item.title.trim().toLowerCase() === normalizedKey &&
        (item.url ?? null) === normalizedUrl,
    );
    if (isDuplicate) {
      setError(t("initialQueueDuplicateError"));
      return;
    }

    setError(null);
    onAdd(trimmedTitle, normalizedUrl, effectiveDraftTrackTime);
    setDraftTitle("");
    setDraftUrl("");
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      handleAddDraft();
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/40 dark:bg-white/2 p-3">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        disabled={disabled}
        className="flex items-center justify-between gap-2 text-left cursor-pointer disabled:opacity-50"
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-100">
          {open ? (
            <ChevronDown
              size={14}
              className="text-neutral-400 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <ChevronRight
              size={14}
              className="text-neutral-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <ListChecks
            size={14}
            className="text-primary dark:text-primary-light shrink-0"
            aria-hidden="true"
          />
          <span>{t("initialQueueLabel")}</span>
        </span>
        <span className="text-tiny font-mono tabular-nums text-neutral-400">
          {items.length}/{maxPendingItems}
        </span>
      </button>

      {open && (
        <div className="flex flex-col gap-2 pt-1">
          <p className="text-tiny text-neutral-400 leading-snug">
            {t("initialQueueHint", {
              max: maxPendingItems,
            })}
          </p>

          <div className="flex flex-col sm:flex-row gap-2">
            <Input
              type="text"
              value={draftTitle}
              onChange={(e) => {
                setError(null);
                setDraftTitle(
                  e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH),
                );
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={t("initialQueueTitlePlaceholder")}
              maxLength={REWARD_QUEUE_LIMITS.MAX_TITLE_LENGTH}
              compact
              disabled={disabled || isLimitReached}
              className="flex-1 text-xs"
            />
            <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
              {supportsTrackTime && (
                <div className="inline-flex items-center gap-1">
                  <RewardTrackTimeToggleButton
                    variant="pill"
                    compact
                    pressed={effectiveDraftTrackTime}
                    onToggle={() => setDraftTrackTime((prev) => !prev)}
                    disabled={disabled || isLimitReached}
                    label={t("initialQueueTrackTimeTag")}
                    ariaLabel={t("initialQueueTrackTimeAria")}
                    title={t("initialQueueTrackTimeTitle")}
                  />
                  <InfoTooltip
                    ariaLabel={t("initialQueueTrackTimeAria")}
                    title={t("initialQueueTrackTimeTag")}
                    icon={<Clock size={14} className="text-cyan-400" />}
                    size={13}
                    align="right"
                  >
                    <p className="text-xs text-neutral-300 leading-relaxed">
                      {t("initialQueueTrackTimeTooltip")}
                    </p>
                  </InfoTooltip>
                </div>
              )}
              <button
                type="button"
                onClick={handleAddDraft}
                disabled={disabled || isLimitReached || !draftTitle.trim()}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-primary/40 bg-primary/12 text-primary dark:text-primary-light text-xs font-semibold hover:bg-primary/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                <Plus size={13} aria-hidden="true" />
                <span>{t("initialQueueAddBtn")}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link2
              size={12}
              className="text-neutral-400 shrink-0"
              aria-hidden="true"
            />
            <Input
              type="text"
              inputMode="url"
              value={draftUrl}
              onChange={(e) => {
                setError(null);
                setDraftUrl(
                  e.target.value.slice(0, REWARD_QUEUE_LIMITS.MAX_URL_LENGTH),
                );
              }}
              onKeyDown={handleInputKeyDown}
              placeholder={t("initialQueueUrlPlaceholder")}
              maxLength={REWARD_QUEUE_LIMITS.MAX_URL_LENGTH}
              compact
              disabled={disabled || isLimitReached}
              className="flex-1 text-xs"
            />
          </div>

          {isLimitReached && (
            <p className="inline-flex flex-wrap items-center gap-1.5 text-tiny text-gold-ink dark:text-amber-300 font-medium">
              <span>
                {isPremium
                  ? t("pendingLimitReachedPremium", { max: maxPendingItems })
                  : t("pendingLimitReachedFree", { max: maxPendingItems })}
              </span>
              {!isPremium && (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className="underline font-semibold hover:opacity-90 cursor-pointer"
                >
                  {t("upgradeLimitCta")}
                </button>
              )}
            </p>
          )}

          {error && (
            <p className="text-tiny text-red-400 font-medium">{error}</p>
          )}

          {items.length > 0 && (
            <ul className="flex flex-col gap-1 h-28 overflow-y-auto custom-scrollbar pr-0.5">
              {items.map((item) => {
                const safeUrl = toSafeExternalUrl(item.url);
                return (
                  <li
                    key={item.tempId}
                    className="flex items-center justify-between gap-2 rounded-lg border border-neutral-700/70 dark:border-white/10 bg-card/70 dark:bg-white/3 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-medium text-neutral-100 truncate">
                          {item.title}
                        </span>
                        <RewardQueueTrackTimeBadge
                          trackTime={item.trackTime}
                          supportsTrackTime={supportsTrackTime}
                          activeLabel={t("initialQueueTrackTimeTag")}
                          activeTitle={t("initialQueueTrackTimeTitle")}
                        />
                      </div>
                      {safeUrl && (
                        <span className="text-tiny text-primary dark:text-primary-light truncate">
                          {safeUrl}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onRemove(item.tempId)}
                      aria-label={t("initialQueueRemoveAria", {
                        title: item.title,
                      })}
                      className="p-1 rounded text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer shrink-0"
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
