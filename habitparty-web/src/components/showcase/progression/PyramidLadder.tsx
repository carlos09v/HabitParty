import { useTranslations } from "next-intl";
import type { AvatarFrameId } from "@/constants/avatarFrames";
import type { FriendConnectionItem } from "@/types/social";
import type { LevelProgress } from "@/utils/levels";
import type { UserLevelTier } from "@/utils/progression";
import { PyramidTierRow } from "./PyramidTierRow";
import { getTierStatus } from "./tierStatus";
import { EMPTY_FRIENDS, type EraTierGroup } from "./useProgressionPyramid";

interface PyramidLadderProps {
  eraGroups: EraTierGroup[];
  currentTier: UserLevelTier;
  currentRankOrder: number;
  selectedTier: UserLevelTier;
  isGamified?: boolean;
  isVisitorMode: boolean;
  viewerTier?: UserLevelTier | null;
  onSelectTier: (tier: UserLevelTier) => void;
  friendsByTier: Map<UserLevelTier, FriendConnectionItem[]>;
  progress: LevelProgress;
  userAvatar: {
    src?: string | null;
    name: string;
    hasRing: boolean;
    frameId: AvatarFrameId;
    presetId?: string | null;
  };
}

export function PyramidLadder({
  eraGroups,
  currentTier,
  currentRankOrder,
  selectedTier,
  isGamified = false,
  isVisitorMode,
  viewerTier = null,
  onSelectTier,
  friendsByTier,
  progress,
  userAvatar,
}: PyramidLadderProps) {
  const t = useTranslations("showcase.progression");

  return (
    <section
      aria-label={t("pyramid.navAria")}
      className="@container lg:col-span-7 app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-5"
    >
      {eraGroups.map(({ eraId, tiers }) => (
        <div key={eraId} className="flex flex-col items-center gap-2">
          <div className="w-full flex items-center gap-2 px-1">
            <span className="text-label-g font-semibold text-neutral-300">
              {t(`eras.${eraId}`)}
            </span>
            <div className="h-px flex-1 bg-neutral-700/70 dark:bg-white/[0.09]" />
          </div>

          {tiers.map((tierView) => {
            const isCurrent = tierView.entry.tier === currentTier;
            const status = getTierStatus(
              tierView.meta.rankOrder,
              currentRankOrder,
              isCurrent,
            );
            const tierFriends = isVisitorMode
              ? EMPTY_FRIENDS
              : (friendsByTier.get(tierView.entry.tier) ?? EMPTY_FRIENDS);

            return (
              <PyramidTierRow
                key={tierView.entry.tier}
                tierView={tierView}
                status={status}
                isSelected={tierView.entry.tier === selectedTier}
                isGamified={isGamified}
                isVisitorMode={isVisitorMode}
                isViewerTier={
                  viewerTier !== null && tierView.entry.tier === viewerTier
                }
                onSelect={onSelectTier}
                friends={tierFriends}
                progress={progress}
                userAvatar={userAvatar}
              />
            );
          })}
        </div>
      ))}
    </section>
  );
}
