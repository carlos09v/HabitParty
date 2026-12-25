import { CheckCircle2, Crown, Lock } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { UserAvatar } from "@/components/ui/UserAvatar";
import type { AvatarFrameId } from "@/constants/avatarFrames";
import type { FriendConnectionItem } from "@/types/social";
import { cn } from "@/utils/cn";
import type { LevelProgress } from "@/utils/levels";
import type { ProgressionTierView, UserLevelTier } from "@/utils/progression";
import { TierFriendsPopover } from "./TierFriendsPopover";
import {
  getPyramidRowClass,
  TIER_TITLE_TEXT_CLASS,
  type TierStatus,
} from "./tierStatus";

interface PyramidTierRowProps {
  tierView: ProgressionTierView;
  status: TierStatus;
  isSelected: boolean;
  isGamified?: boolean;
  isVisitorMode: boolean;
  isViewerTier?: boolean;
  onSelect: (tier: UserLevelTier) => void;
  friends: FriendConnectionItem[];
  progress: LevelProgress;
  userAvatar: {
    src?: string | null;
    name: string;
    hasRing: boolean;
    frameId: AvatarFrameId;
    presetId?: string | null;
  };
}

export function PyramidTierRow({
  tierView,
  status,
  isSelected,
  isGamified = false,
  isVisitorMode,
  isViewerTier = false,
  onSelect,
  friends,
  progress,
  userAvatar,
}: PyramidTierRowProps) {
  const t = useTranslations("showcase.progression.pyramid");
  const format = useFormatter();

  const isCurrent = status === "current";
  const isUnlocked = status !== "locked";

  const rowWidthStyle = {
    "--mobile-w": `${tierView.meta.mobileWidthPercent}%`,
    "--desktop-w": `${tierView.meta.desktopWidthPercent}%`,
  } as CSSProperties;

  return (
    <div
      style={rowWidthStyle}
      className={getPyramidRowClass(
        status,
        isSelected,
        tierView.meta.activeBorderClass,
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(tierView.entry.tier)}
        aria-pressed={isSelected}
        className="flex-1 min-w-0 flex items-center justify-between gap-2.5 text-left cursor-pointer rounded-lg outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {isCurrent ? (
            <UserAvatar
              src={userAvatar.src}
              name={userAvatar.name}
              size="sm"
              hasRing={userAvatar.hasRing}
              frameId={userAvatar.frameId}
              presetId={userAvatar.presetId}
              className="shrink-0"
            />
          ) : (
            <span
              className={cn(
                "w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 text-xs font-semibold tabular-nums",
                isUnlocked
                  ? tierView.meta.badgeClass
                  : "bg-surface/60 dark:bg-white/[0.04] border-neutral-600/50 dark:border-white/10 text-neutral-400",
              )}
            >
              {tierView.entry.tier === "LEGEND" ? (
                <Crown size={14} aria-hidden="true" />
              ) : isUnlocked ? (
                <CheckCircle2 size={14} aria-hidden="true" />
              ) : (
                <Lock size={13} aria-hidden="true" />
              )}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={cn(
                  "text-xs sm:text-body-s font-bold truncate",
                  TIER_TITLE_TEXT_CLASS[status],
                )}
              >
                {tierView.localizedTitle}
              </span>

              {isCurrent && (
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-label-g font-bold border shrink-0",
                    isGamified
                      ? "bg-amber-500/20 dark:bg-gold text-gold-ink dark:text-on-gold border-amber-500/40 dark:border-transparent"
                      : "bg-sky-500/15 dark:bg-info text-info dark:text-neutral-950 border-sky-500/40 dark:border-transparent",
                  )}
                >
                  {isVisitorMode ? t("playerBadge") : t("youBadge")}
                </span>
              )}

              {isVisitorMode && isViewerTier && (
                <span className="px-2 py-0.5 rounded-full text-tiny font-semibold bg-primary/15 text-primary dark:bg-primary/25 dark:text-primary-light border border-primary/35 shrink-0">
                  {t("viewerBadge")}
                </span>
              )}
            </div>

            {isCurrent && !progress.isMaxLevel && (
              <div className="mt-1.5 flex items-center gap-2">
                <ProgressBar
                  as="span"
                  decorative
                  percent={progress.percent}
                  className="h-1.5 flex-1 bg-neutral-700/60 dark:bg-black/35"
                  fillClassName={cn(
                    "rounded-full transition-transform duration-500",
                    tierView.meta.barFillClass,
                  )}
                />
                <span
                  className={cn(
                    "text-tiny font-mono font-semibold tabular-nums shrink-0",
                    isGamified ? "text-gold-ink dark:text-gold" : "text-info",
                  )}
                >
                  {progress.percent}%
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0">
          <span className="text-label-g font-mono font-semibold text-neutral-300 tabular-nums">
            {t(isGamified ? "xpThresholdLabel" : "xpThresholdLabelEssential", {
              minXp: format.number(tierView.minXp),
            })}
          </span>
          <span className="text-tiny text-neutral-400 font-mono font-medium tabular-nums">
            {t("rankNumberLabel", {
              rank: tierView.meta.rankOrder,
            })}
          </span>
        </div>
      </button>

      {friends.length > 0 && (
        <TierFriendsPopover friends={friends} isGamified={isGamified} />
      )}
    </div>
  );
}
