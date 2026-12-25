"use client";

import {
  Award,
  Check,
  Crown,
  Lock,
  Paintbrush,
  UserCircle2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import { updateShowcaseProfileAction } from "@/actions/showcaseActions";
import {
  APP_ACTION_VIP,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { UserAvatar } from "@/components/ui/UserAvatar";
import {
  AVATAR_FRAMES,
  type AvatarFrameId,
  isAvatarFrameUnlocked,
  isMasteryFrameId,
  resolveAvatarFrameId,
} from "@/constants/avatarFrames";
import {
  AVATAR_PRESETS,
  type AvatarPresetId,
  isAvatarPresetUnlocked,
  resolveAvatarPreset,
} from "@/constants/avatarPresets";
import {
  isProfileTitleUnlocked,
  PROFILE_TITLES,
  type ProfileTitleCode,
  resolveProfileTitleLabel,
} from "@/constants/cosmetics";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useUIStore } from "@/store/uiStore";
import { useActiveAvatarFrame, useUserStore } from "@/store/userStore";
import type {
  AchievementItemResponseDTO,
  ShowcaseStatsResponseDTO,
} from "@/types/showcase";
import type { UserRetrospectiveData } from "@/types/social";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";
import { handleTabListKeyDown } from "@/utils/showcaseUtils";
import { soundEffects } from "@/utils/soundEffects";

type IdentityTab = "frames" | "titles" | "avatars";

function CosmeticSelectionIndicator({
  isSelected,
  unlocked,
  lockedTitle,
  lockedClassName = "border-amber-500/35 dark:border-gold/30 text-gold-ink dark:text-gold",
}: {
  isSelected: boolean;
  unlocked: boolean;
  lockedTitle?: string;
  lockedClassName?: string;
}) {
  if (isSelected) {
    return (
      <div className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
        <Check size={14} className="stroke-[2.5]" aria-hidden="true" />
      </div>
    );
  }
  if (!unlocked) {
    return (
      <div
        className={cn(
          "w-6 h-6 rounded-full bg-surface border flex items-center justify-center shrink-0",
          lockedClassName,
        )}
        title={lockedTitle}
      >
        <Lock size={12} aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="w-5 h-5 rounded-full border border-neutral-600/80 dark:border-white/20 shrink-0" />
  );
}

interface AvatarFramePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  achievements?: AchievementItemResponseDTO[];
  stats?: ShowcaseStatsResponseDTO;
  unlockedArtifactsCount?: number;
  retrospective?: UserRetrospectiveData | null;
  eligibleRetroArchetypes?: readonly string[];
  onRequestRetrospective?: () => void;
}

export function AvatarFramePickerModal({
  isOpen,
  onClose,
  achievements = [],
  stats,
  unlockedArtifactsCount,
  retrospective = null,
  eligibleRetroArchetypes,
  onRequestRetrospective,
}: AvatarFramePickerModalProps) {
  const tIdentity = useTranslations("showcase.identityModal");
  const tFrames = useTranslations("showcase.avatarFrames");
  const tTitles = useTranslations("showcase.titles");
  const tPresets = useTranslations("showcase.avatarPresets");
  const { isGamified } = useExperienceMode();

  const user = useUserStore((s) => s.user);
  const isPremium = useUserStore((s) => s.is_Premium);
  const resolvedCurrentFrame = useActiveAvatarFrame();
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  const [activeTab, setActiveTab] = useState<IdentityTab>("frames");
  const [nowMs] = useState(() => Date.now());
  const [isPending, startTransition] = useTransition();
  const tabBaseId = useId();
  const retroRequestedRef = useRef(false);

  useEffect(() => {
    if (!isOpen || activeTab !== "titles") {
      retroRequestedRef.current = false;
      return;
    }
    if (
      eligibleRetroArchetypes === undefined &&
      !retrospective &&
      !retroRequestedRef.current
    ) {
      retroRequestedRef.current = true;
      onRequestRetrospective?.();
    }
  }, [
    isOpen,
    activeTab,
    eligibleRetroArchetypes,
    retrospective,
    onRequestRetrospective,
  ]);

  const resolvedTotalXp = user?.totalXp ?? stats?.totalXp ?? 0;
  const resolvedArtifactsCount =
    unlockedArtifactsCount ?? stats?.unlockedArtifactsCount ?? 0;
  const isFounder = Boolean(user?.isFounder);
  const displayName = user?.fullName || user?.username || "HabitParty";
  const displayPhoto = user?.profilePhotoUrl;
  const activeEquippedTitle = user?.equippedTitle?.toUpperCase() ?? null;
  const activeAvatarPreset = user?.avatarPreset?.toLowerCase() ?? null;

  const frameStatuses = useMemo(
    () =>
      AVATAR_FRAMES.map((frame) => ({
        frame,
        unlocked: isAvatarFrameUnlocked(frame, {
          isPremium,
          totalXp: resolvedTotalXp,
          achievements,
        }),
      })),
    [isPremium, resolvedTotalXp, achievements],
  );

  const titleStatuses = useMemo(
    () =>
      PROFILE_TITLES.map((def) => ({
        def,
        unlocked: isProfileTitleUnlocked(def.code, {
          user,
          achievements,
          unlockedArtifactsCount: resolvedArtifactsCount,
          retrospective,
          eligibleRetroArchetypes,
          nowMs,
        }),
      })).sort((a, b) => Number(b.unlocked) - Number(a.unlocked)),
    [
      user,
      achievements,
      resolvedArtifactsCount,
      retrospective,
      eligibleRetroArchetypes,
      nowMs,
    ],
  );

  const presetStatuses = useMemo(
    () =>
      AVATAR_PRESETS.map((preset) => ({
        preset,
        unlocked: isAvatarPresetUnlocked(preset, {
          totalXp: resolvedTotalXp,
          isPremium,
          isFounder,
        }),
      })),
    [resolvedTotalXp, isPremium, isFounder],
  );

  const unlockedFramesCount = frameStatuses.filter((f) => f.unlocked).length;
  const unlockedTitlesCount = titleStatuses.filter((t) => t.unlocked).length;
  const unlockedPresetsCount = presetStatuses.filter((p) => p.unlocked).length;

  const runOptimisticCosmeticUpdate = (options: {
    payload: Parameters<typeof updateShowcaseProfileAction>[0];
    applyOptimistic: () => void;
    rollback: () => void;
    applyServerData?: (data: UserResponseDTO) => void;
    successMessage: string;
  }) => {
    soundEffects.playCreateSound();
    options.applyOptimistic();

    startTransition(async () => {
      const res = await updateShowcaseProfileAction(options.payload);
      if (!res.success) {
        options.rollback();
        toast.error(res.error);
        return;
      }
      if (res.data) {
        options.applyServerData?.(res.data);
      }
      toast.success(options.successMessage);
      useUserStore.getState().triggerAchievementCheck();
    });
  };

  const handleSelectFrame = (frameId: AvatarFrameId, unlocked: boolean) => {
    if (frameId === resolvedCurrentFrame) return;

    const frameMeta = AVATAR_FRAMES.find((f) => f.id === frameId);
    if (!unlocked) {
      if (frameMeta?.isPremium && !isPremium) {
        toast.info(tFrames("upgradeToast"));
        openUpgradeModal();
      } else {
        toast.info(tFrames("masteryLockedToast"));
      }
      return;
    }

    const previousFrameId = resolvedCurrentFrame;
    runOptimisticCosmeticUpdate({
      payload: { avatarFrame: frameId },
      applyOptimistic: () => {
        useUserStore.getState().updateUserPartial({ avatarFrame: frameId });
      },
      rollback: () => {
        useUserStore
          .getState()
          .updateUserPartial({ avatarFrame: previousFrameId });
      },
      applyServerData: (data) => {
        if (data.avatarFrame) {
          const canonicalFrame = resolveAvatarFrameId(data.avatarFrame);
          useUserStore
            .getState()
            .updateUserPartial({ avatarFrame: canonicalFrame });
        }
      },
      successMessage: tFrames("successToast", {
        name: tFrames(`frames.${frameId}.name`),
      }),
    });
  };

  const handleSelectTitle = (
    code: ProfileTitleCode | "NONE",
    unlocked: boolean,
  ) => {
    const nextValue = code === "NONE" ? null : code;
    if (nextValue === activeEquippedTitle) return;

    if (!unlocked) {
      toast.info(tTitles("lockedToast"));
      return;
    }

    const previousTitle = user?.equippedTitle ?? null;
    const apiValue = code === "NONE" ? "none" : code;
    const successMessage =
      nextValue === null
        ? tTitles("clearedToast")
        : tTitles("equippedToast", {
            name:
              resolveProfileTitleLabel(nextValue, isGamified, tTitles) ??
              nextValue,
          });

    runOptimisticCosmeticUpdate({
      payload: { equippedTitle: apiValue },
      applyOptimistic: () => {
        useUserStore.getState().updateUserPartial({ equippedTitle: nextValue });
      },
      rollback: () => {
        useUserStore
          .getState()
          .updateUserPartial({ equippedTitle: previousTitle });
      },
      applyServerData: (data) => {
        useUserStore
          .getState()
          .updateUserPartial({ equippedTitle: data.equippedTitle ?? null });
      },
      successMessage,
    });
  };

  const handleSelectPreset = (
    presetId: AvatarPresetId | "none",
    unlocked: boolean,
  ) => {
    const nextValue = presetId === "none" ? null : presetId;
    if (nextValue === activeAvatarPreset) return;

    const presetMeta = resolveAvatarPreset(presetId);
    if (!unlocked) {
      if (presetMeta?.unlockType === "PREMIUM" && !isPremium) {
        toast.info(tFrames("upgradeToast"));
        openUpgradeModal();
      } else {
        toast.info(tPresets("lockedToast"));
      }
      return;
    }

    const previousPreset = user?.avatarPreset ?? null;
    const successMessage =
      nextValue === null
        ? tPresets("resetToast")
        : tPresets("equippedToast", {
            name: tPresets(
              isGamified
                ? (`items.${nextValue}.gamified` as const)
                : (`items.${nextValue}.essential` as const),
            ),
          });

    runOptimisticCosmeticUpdate({
      payload: { avatarPreset: presetId },
      applyOptimistic: () => {
        useUserStore.getState().updateUserPartial({ avatarPreset: nextValue });
      },
      rollback: () => {
        useUserStore
          .getState()
          .updateUserPartial({ avatarPreset: previousPreset });
      },
      applyServerData: (data) => {
        useUserStore
          .getState()
          .updateUserPartial({ avatarPreset: data.avatarPreset ?? null });
      },
      successMessage,
    });
  };

  const resolvedTitle = tIdentity("title");
  const resolvedDescription = tIdentity("subtitle");

  const tabs = [
    {
      id: "frames" as const,
      icon: Paintbrush,
      label: tIdentity("tabs.frames", {
        unlocked: unlockedFramesCount,
        total: AVATAR_FRAMES.length,
      }),
    },
    {
      id: "titles" as const,
      icon: Award,
      label: tIdentity("tabs.titles", {
        unlocked: unlockedTitlesCount,
        total: PROFILE_TITLES.length,
      }),
    },
    {
      id: "avatars" as const,
      icon: UserCircle2,
      label: tIdentity("tabs.avatars", {
        unlocked: unlockedPresetsCount,
        total: AVATAR_PRESETS.length,
      }),
    },
  ];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      preventClose={isPending}
      size="lg"
      headerIcon={<Paintbrush size={18} aria-hidden="true" />}
      headerIconVariant="plain"
      title={resolvedTitle}
      description={resolvedDescription}
    >
      <div className="flex flex-col gap-4">
        {/* ABAS PRINCIPAIS DE IDENTIDADE VISUAL (Molduras | Títulos | Avatares) */}
        <div
          role="tablist"
          aria-label={tIdentity("tabsNavAria")}
          className={cn(
            APP_SEGMENT_CONTAINER,
            "w-full sm:w-fit max-w-full overflow-x-auto horizontal-scroll-fade custom-scrollbar py-1 px-1 gap-1",
          )}
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            const tabId = `${tabBaseId}-tab-${tab.id}`;
            const panelId = `${tabBaseId}-panel-${tab.id}`;
            return (
              <button
                key={tab.id}
                id={tabId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={isSelected ? panelId : undefined}
                tabIndex={isSelected ? 0 : -1}
                onKeyDown={handleTabListKeyDown}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-2 min-h-7 pointer-coarse:min-h-10 px-3.5 py-2 rounded-md text-xs sm:text-body-s whitespace-nowrap shrink-0 cursor-pointer transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring forced-colors:outline-2 forced-colors:outline-solid forced-colors:outline-[Highlight]",
                  isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                )}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ABA 1: MOLDURAS DE AVATAR (VIP + MAESTRIA) */}
        {activeTab === "frames" && (
          <div
            id={`${tabBaseId}-panel-frames`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-frames`}
          >
            <div className="flex flex-col gap-4 pt-1">
              {!isPremium && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={openUpgradeModal}
                    className={APP_ACTION_VIP}
                  >
                    <Crown size={13} className="stroke-2" aria-hidden="true" />
                    <span>{tFrames("unlockAll")}</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {frameStatuses.map(({ frame, unlocked }) => {
                  const isSelected = resolvedCurrentFrame === frame.id;
                  const isMastery = frame.category === "MASTERY";

                  return (
                    <button
                      key={frame.id}
                      type="button"
                      disabled={isPending}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectFrame(frame.id, unlocked)}
                      className={cn(
                        "relative flex items-center gap-3.5 p-3.5 rounded-xl border text-left transition-colors cursor-pointer select-none",
                        "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-60",
                        isSelected
                          ? "border-primary bg-primary/[0.08] dark:border-primary-light/70 dark:bg-primary/15"
                          : !unlocked
                            ? "border-neutral-700/75 bg-surface/40 dark:border-white/[0.08] dark:bg-white/[0.02] hover:border-primary/40"
                            : "border-neutral-700/75 bg-surface/45 hover:border-primary/45 hover:bg-surface/70 dark:border-white/[0.1] dark:bg-white/[0.03] dark:hover:bg-white/[0.05]",
                      )}
                    >
                      <div className="shrink-0 pl-1">
                        <UserAvatar
                          src={displayPhoto}
                          name={displayName}
                          size="md"
                          frameId={frame.id}
                          presetId={activeAvatarPreset}
                          animateFrame={isSelected}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-body-s font-semibold text-neutral-100 wrap-break-word">
                            {tFrames(`frames.${frame.id}.name`)}
                          </span>

                          {frame.isPremium ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-label-g font-semibold bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/35 dark:border-gold/35 shrink-0">
                              <Crown size={10} aria-hidden="true" />
                              {tFrames("vipBadge")}
                            </span>
                          ) : isMastery ? (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-label-g font-semibold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30 shrink-0">
                              <Award size={10} aria-hidden="true" />
                              {tFrames("masteryBadge")}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded-full text-label-g font-semibold bg-surface text-neutral-400 border border-neutral-700/75 dark:border-white/[0.1] shrink-0">
                              {tFrames("freeBadge")}
                            </span>
                          )}
                        </div>

                        <p className="text-label-g text-neutral-400 mt-0.5 leading-snug wrap-break-word">
                          {!unlocked && isMasteryFrameId(frame.id)
                            ? tFrames(`frames.${frame.id}.unlockHint`)
                            : tFrames(`frames.${frame.id}.description`)}
                        </p>
                        {!unlocked && (
                          <span className="sr-only">
                            {tIdentity("lockedAnnouncement", {
                              hint: frame.isPremium
                                ? tFrames("lockedTitle")
                                : isMasteryFrameId(frame.id)
                                  ? tFrames(`frames.${frame.id}.unlockHint`)
                                  : tFrames("lockedMasteryTitle"),
                            })}
                          </span>
                        )}
                      </div>

                      <div className="shrink-0 flex items-center justify-center">
                        <CosmeticSelectionIndicator
                          isSelected={isSelected}
                          unlocked={unlocked}
                          lockedTitle={
                            frame.isPremium
                              ? tFrames("lockedTitle")
                              : tFrames("lockedMasteryTitle")
                          }
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ABA 2: TÍTULOS EQUIPÁVEIS ABAIXO DO NOME */}
        {activeTab === "titles" && (
          <div
            id={`${tabBaseId}-panel-titles`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-titles`}
          >
            <div className="flex flex-col gap-3 pt-1">
              <button
                type="button"
                disabled={isPending}
                aria-pressed={!activeEquippedTitle}
                onClick={() => handleSelectTitle("NONE", true)}
                className={cn(
                  "flex items-center justify-between gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  !activeEquippedTitle
                    ? "border-primary bg-primary/[0.08] dark:border-primary-light/70 dark:bg-primary/15"
                    : "border-neutral-700/75 bg-surface/45 hover:border-primary/40 dark:border-white/[0.1] dark:bg-white/[0.03]",
                )}
              >
                <div className="min-w-0 flex-1">
                  <span className="text-body-s font-semibold text-neutral-100 block">
                    {tTitles("noneName")}
                  </span>
                  <p className="text-label-g text-neutral-400 mt-0.5 wrap-break-word">
                    {tTitles("noneDescription")}
                  </p>
                </div>
                <CosmeticSelectionIndicator
                  isSelected={!activeEquippedTitle}
                  unlocked
                />
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {titleStatuses.map(({ def, unlocked }) => {
                  const Icon = def.icon;
                  const isSelected = activeEquippedTitle === def.code;
                  const titleLabel =
                    resolveProfileTitleLabel(def.code, isGamified, tTitles) ??
                    def.code;

                  return (
                    <button
                      key={def.code}
                      type="button"
                      disabled={isPending}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectTitle(def.code, unlocked)}
                      className={cn(
                        "flex items-center gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                        isSelected
                          ? "border-primary bg-primary/[0.08] dark:border-primary-light/70 dark:bg-primary/15"
                          : !unlocked
                            ? "border-neutral-700/75 bg-surface/40 dark:border-white/[0.08] dark:bg-white/[0.02]"
                            : "border-neutral-700/75 bg-surface/45 hover:border-primary/40 dark:border-white/[0.1] dark:bg-white/[0.03]",
                      )}
                    >
                      <div
                        className={cn(
                          "w-10 h-10 rounded-lg border flex items-center justify-center shrink-0",
                          unlocked
                            ? "bg-surface border-neutral-700/75 dark:bg-white/[0.05] dark:border-white/12"
                            : "bg-surface border-neutral-700 text-neutral-500",
                        )}
                      >
                        <Icon
                          size={18}
                          className={unlocked ? def.accentClass : undefined}
                          aria-hidden="true"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-body-s font-semibold text-neutral-100 wrap-break-word">
                            {titleLabel}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-full text-label-g font-medium border border-neutral-700/75 dark:border-white/[0.12] bg-surface text-neutral-300 shrink-0">
                            {tTitles(`categoryBadges.${def.category}`)}
                          </span>
                        </div>
                        <p className="text-label-g text-neutral-400 mt-0.5 wrap-break-word">
                          {tTitles(`items.${def.code}.unlockHint`)}
                        </p>
                        {!unlocked && (
                          <span className="sr-only">
                            {tIdentity("lockedAnnouncement", {
                              hint: tTitles(`items.${def.code}.unlockHint`),
                            })}
                          </span>
                        )}
                      </div>

                      <CosmeticSelectionIndicator
                        isSelected={isSelected}
                        unlocked={unlocked}
                        lockedClassName="border-neutral-600/60 text-neutral-400"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ABA 3: AVATARES SIMBÓLICOS POR PATENTE & STATUS */}
        {activeTab === "avatars" && (
          <div
            id={`${tabBaseId}-panel-avatars`}
            role="tabpanel"
            aria-labelledby={`${tabBaseId}-tab-avatars`}
          >
            <div className="flex flex-col gap-3 pt-1">
              <button
                type="button"
                disabled={isPending}
                aria-pressed={!activeAvatarPreset}
                onClick={() => handleSelectPreset("none", true)}
                className={cn(
                  "flex items-center gap-3.5 p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  !activeAvatarPreset
                    ? "border-primary bg-primary/[0.08] dark:border-primary-light/70 dark:bg-primary/15"
                    : "border-neutral-700/75 bg-surface/45 hover:border-primary/40 dark:border-white/[0.1] dark:bg-white/[0.03]",
                )}
              >
                <UserAvatar
                  src={displayPhoto}
                  name={displayName}
                  size="md"
                  frameId={resolvedCurrentFrame}
                  presetId={null}
                  animateFrame={!activeAvatarPreset}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-body-s font-semibold text-neutral-100 wrap-break-word">
                      {tPresets("customName")}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-full text-label-g font-semibold bg-surface text-neutral-300 border border-neutral-700/75 dark:border-white/[0.1]">
                      {tPresets("customBadge")}
                    </span>
                  </div>
                  <p className="text-label-g text-neutral-400 mt-0.5 wrap-break-word">
                    {tPresets("customDescription")}
                  </p>
                </div>
                <CosmeticSelectionIndicator
                  isSelected={!activeAvatarPreset}
                  unlocked
                />
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {presetStatuses.map(({ preset, unlocked }) => {
                  const isSelected = activeAvatarPreset === preset.id;
                  const nameKey = isGamified
                    ? (`items.${preset.id}.gamified` as const)
                    : (`items.${preset.id}.essential` as const);
                  const presetBadge =
                    preset.unlockType === "PREMIUM"
                      ? tPresets("vipBadge")
                      : preset.unlockType === "FOUNDER"
                        ? tPresets("founderBadge")
                        : tPresets("rankBadge");

                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isPending}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectPreset(preset.id, unlocked)}
                      className={cn(
                        "flex items-center gap-3.5 p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                        isSelected
                          ? "border-primary bg-primary/[0.08] dark:border-primary-light/70 dark:bg-primary/15"
                          : !unlocked
                            ? "border-neutral-700/75 bg-surface/40 dark:border-white/[0.08] dark:bg-white/[0.02]"
                            : "border-neutral-700/75 bg-surface/45 hover:border-primary/40 dark:border-white/[0.1] dark:bg-white/[0.03]",
                      )}
                    >
                      <div className="shrink-0 pl-1">
                        <UserAvatar
                          name={displayName}
                          size="md"
                          frameId={resolvedCurrentFrame}
                          presetId={preset.id}
                          animateFrame={isSelected}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-body-s font-semibold text-neutral-100 wrap-break-word">
                            {tPresets(nameKey)}
                          </span>
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded-full text-label-g font-semibold border shrink-0",
                              preset.unlockType === "PREMIUM"
                                ? "bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border-amber-500/35 dark:border-gold/35"
                                : preset.unlockType === "FOUNDER"
                                  ? "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35"
                                  : "bg-surface text-neutral-300 border-neutral-700/75 dark:border-white/[0.1]",
                            )}
                          >
                            {presetBadge}
                          </span>
                        </div>

                        <p className="text-label-g text-neutral-400 mt-0.5 leading-snug wrap-break-word">
                          {unlocked
                            ? tPresets(`items.${preset.id}.description`)
                            : tPresets(`items.${preset.id}.unlockHint`)}
                        </p>
                        {!unlocked && (
                          <span className="sr-only">
                            {tIdentity("lockedAnnouncement", {
                              hint: tPresets(`items.${preset.id}.unlockHint`),
                            })}
                          </span>
                        )}
                      </div>

                      <CosmeticSelectionIndicator
                        isSelected={isSelected}
                        unlocked={unlocked}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </BaseModal>
  );
}
