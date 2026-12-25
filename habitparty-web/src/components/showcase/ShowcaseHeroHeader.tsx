"use client";

import {
  Award,
  Calendar,
  Camera,
  Check,
  Copy,
  Eye,
  Globe,
  Loader2,
  Palette,
  Settings,
  Share2,
  ShieldCheck,
  Swords,
  Target,
  Users,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { ShowcaseBioEditor } from "@/components/showcase/ShowcaseBioEditor";
import { ShowcaseLevelProgressPanel } from "@/components/showcase/ShowcaseLevelProgressPanel";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { FounderBadge } from "@/components/ui/FounderBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { UserPlanBadge } from "@/components/ui/UserStatusBadges";
import { resolveProfileTitleLabel } from "@/constants/cosmetics";
import { useCopyFeedback } from "@/hooks/useCopyFeedback";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useProfilePhotoUpload } from "@/hooks/useProfilePhotoUpload";
import { useResolvedAvatarFrame } from "@/hooks/useResolvedAvatarFrame";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  AchievementItemResponseDTO,
  ShowcaseStatsResponseDTO,
} from "@/types/showcase";
import type { UserRetrospectiveData } from "@/types/social";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";
import { formatMonthYear } from "@/utils/date";
import { resolveUserLevelState } from "@/utils/levels";
import type { VisitorAudience } from "@/utils/showcaseUtils";

const preloadAvatarFramePickerModal = () =>
  import("@/components/showcase/AvatarFramePickerModal").then(
    (mod) => mod.AvatarFramePickerModal,
  );

const AvatarFramePickerModal = dynamic(preloadAvatarFramePickerModal, {
  ssr: false,
});

interface ShowcaseHeroHeaderProps {
  user: UserResponseDTO;
  stats: ShowcaseStatsResponseDTO;
  achievements?: AchievementItemResponseDTO[];
  unlockedArtifactsCount?: number;
  retrospective?: UserRetrospectiveData | null;
  eligibleRetroArchetypes?: readonly string[];
  isVisitorMode: boolean;
  visitorAudience?: VisitorAudience;
  onVisitorAudienceChange?: (audience: VisitorAudience) => void;
  onToggleVisitorMode: () => void;
  isOtherUser?: boolean;
  hideStats?: boolean;
  hideAchievements?: boolean;
  onOpenPreviewCard?: () => void;
  onPreloadPreviewCard?: () => void;
  onRequestRetrospective?: () => void;
  onOpenProgression?: () => void;
  extraHeaderActions?: ReactNode;
}

export function ShowcaseHeroHeader({
  user: initialUser,
  stats,
  achievements = [],
  unlockedArtifactsCount,
  retrospective = null,
  eligibleRetroArchetypes,
  isVisitorMode,
  visitorAudience = "public",
  onVisitorAudienceChange,
  onToggleVisitorMode,
  isOtherUser = false,
  hideStats = false,
  hideAchievements = false,
  onOpenPreviewCard,
  onPreloadPreviewCard,
  onRequestRetrospective,
  onOpenProgression,
  extraHeaderActions,
}: ShowcaseHeroHeaderProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("showcase.header");
  const tTitles = useTranslations("showcase.titles");
  const { isGamified } = useExperienceMode();

  const resolvedOwnUser = useResolvedUser(initialUser);
  const user = isOtherUser ? initialUser : resolvedOwnUser;
  const activeFrameId = useResolvedAvatarFrame(user, { isOtherUser });
  const [isFramePickerOpen, setIsFramePickerOpen] = useState(false);
  const { copied: publicLinkCopied, copy: copyPublicProfileLink } =
    useCopyFeedback();

  const {
    fileInputRef,
    isPending: isPhotoPending,
    previewUrl,
    isDraggingOver,
    fileInputProps,
    dropzoneHandlers,
  } = useProfilePhotoUpload({
    disabled: isVisitorMode || isOtherUser,
    messages: {
      invalidImageToast: t("invalidImageToast"),
      imageSizeToast: t("imageSizeToast"),
      photoSuccessToast: t("photoSuccessToast"),
      photoErrorToast: t("photoErrorToast"),
    },
  });

  const fallbackDisplayName = t(
    isGamified ? "defaultDisplayNameGamified" : "defaultDisplayNameEssential",
  );
  const displayName = user?.fullName || user?.username || fallbackDisplayName;
  const username = user?.username ? `@${user.username}` : "";
  const isPremium = Boolean(user?.isPremium);

  const { currentXp, progress, levelTitle, nextLevelTitle } =
    resolveUserLevelState(user, locale, isGamified, stats.totalXp);

  const storeTimezone = useUserStore((s) => s.user?.timezone);
  const formattedMemberSince = formatMonthYear(
    user?.createdAt,
    locale,
    isOtherUser ? user?.timezone : (storeTimezone ?? user?.timezone),
  );
  const equippedTitleLabel = resolveProfileTitleLabel(
    user?.equippedTitle,
    isGamified,
    tTitles,
  );
  const activePresetId = previewUrl ? null : user?.avatarPreset;

  return (
    <>
      <section className="@container app-card rounded-2xl p-4 sm:p-6">
        {/* BARRA SUPERIOR: Selo da Vitrine + Controles de Visualização */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 pb-3 mb-4 border-b border-neutral-700/75 dark:border-white/[0.09]">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface/75 dark:bg-white/[0.04] border border-neutral-700/75 dark:border-white/[0.1] shrink-0">
            {isGamified ? (
              <Swords
                size={13}
                className="text-gold-ink dark:text-gold"
                aria-hidden="true"
              />
            ) : (
              <Target
                size={13}
                className="text-info dark:text-sky-300"
                aria-hidden="true"
              />
            )}
            <span className="text-label-g font-semibold text-neutral-200">
              {isGamified ? t("badgeGamified") : t("badgeEssential")}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {isOtherUser && user?.username && (
              <button
                type="button"
                onClick={() => {
                  const targetUsername = user?.username;
                  if (typeof window === "undefined" || !targetUsername) return;
                  const profileUrl = `${window.location.origin}/profile/${encodeURIComponent(targetUsername)}`;
                  void copyPublicProfileLink(profileUrl, {
                    success: t("publicLinkCopied"),
                    error: t("publicLinkCopyError"),
                  });
                }}
                className={APP_ACTION_SECONDARY}
              >
                {publicLinkCopied ? (
                  <Check
                    size={13}
                    className="text-success-300 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                <span>{t("copyPublicLink")}</span>
              </button>
            )}

            {extraHeaderActions}

            {!isOtherUser && !isVisitorMode && onOpenPreviewCard && (
              <button
                type="button"
                onClick={onOpenPreviewCard}
                onMouseEnter={onPreloadPreviewCard}
                onFocus={onPreloadPreviewCard}
                className={APP_ACTION_PRIMARY}
              >
                <Share2 size={13} aria-hidden="true" />
                <span>{t("shareCardButton")}</span>
              </button>
            )}

            {!isVisitorMode && !isOtherUser && (
              <button
                type="button"
                onClick={() => setIsFramePickerOpen(true)}
                onMouseEnter={preloadAvatarFramePickerModal}
                onFocus={preloadAvatarFramePickerModal}
                className={APP_ACTION_SECONDARY}
              >
                <Palette
                  size={13}
                  className="text-neutral-300"
                  aria-hidden="true"
                />
                <span>{t("changeFrameButton")}</span>
              </button>
            )}

            {!isOtherUser && (
              <button
                type="button"
                onClick={() => {
                  setIsFramePickerOpen(false);
                  onToggleVisitorMode();
                }}
                aria-pressed={isVisitorMode}
                className={cn(
                  "inline-flex items-center gap-1.5 min-h-8 pointer-coarse:min-h-10 rounded-lg px-3 py-1.5 text-xs transition-colors duration-150 cursor-pointer select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
                  isVisitorMode ? APP_SEGMENT_ACTIVE : cn(APP_ACTION_SECONDARY),
                )}
              >
                <Eye size={13} aria-hidden="true" />
                <span>{t("visitorModeActive")}</span>
              </button>
            )}

            {!isVisitorMode && !isOtherUser && (
              <Link
                href="/settings?tab=profile"
                aria-label={t("settingsButton")}
                title={t("settingsButton")}
                className={APP_ACTION_SECONDARY}
              >
                <Settings size={13} aria-hidden="true" />
                <span className="hidden sm:inline">{t("settingsButton")}</span>
              </Link>
            )}
          </div>
        </div>

        {/* AVISO DE MODO VISITANTE COM SELETOR DE PÚBLICO */}
        {isVisitorMode && !isOtherUser && (
          <div
            className={cn(
              "mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium",
              isGamified
                ? "border-amber-500/40 dark:border-gold/35 bg-surface/65 dark:bg-gold/[0.06] text-gold-ink dark:text-gold"
                : "border-info/40 dark:border-info/35 bg-surface/65 dark:bg-info/[0.08] text-info",
            )}
          >
            <div className="flex items-center gap-2">
              <Eye size={14} className="shrink-0" aria-hidden="true" />
              <span>{t("visitorBanner")}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
              {onVisitorAudienceChange && (
                <fieldset className={cn(APP_SEGMENT_CONTAINER, "m-0")}>
                  <legend className="sr-only">
                    {t("visitorAudienceAria")}
                  </legend>
                  <button
                    type="button"
                    aria-pressed={visitorAudience === "public"}
                    onClick={() => onVisitorAudienceChange("public")}
                    className={cn(
                      "inline-flex items-center gap-1 min-h-6 pointer-coarse:min-h-9 px-2.5 py-1 rounded-md text-label-g transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      visitorAudience === "public"
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    <Globe size={11} aria-hidden="true" />
                    <span>{t("visitorAudiencePublic")}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={visitorAudience === "friend"}
                    onClick={() => onVisitorAudienceChange("friend")}
                    className={cn(
                      "inline-flex items-center gap-1 min-h-6 pointer-coarse:min-h-9 px-2.5 py-1 rounded-md text-label-g transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      visitorAudience === "friend"
                        ? APP_SEGMENT_ACTIVE
                        : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    <Users size={11} aria-hidden="true" />
                    <span>{t("visitorAudienceFriend")}</span>
                  </button>
                </fieldset>
              )}

              <Link
                href="/settings?tab=privacy"
                className={cn(APP_ACTION_SECONDARY, "py-1 px-2.5 text-label-g")}
              >
                <Settings size={11} aria-hidden="true" />
                <span>{t("visitorPrivacyShortcut")}</span>
              </Link>
            </div>
          </div>
        )}

        {/* CORPO DO CARTÃO HERO */}
        <div className="flex flex-col @4xl:flex-row items-start @4xl:items-center justify-between gap-5">
          {/* IDENTIDADE + AVATAR + BIO */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 flex-1 min-w-0 w-full">
            <div className="shrink-0 pl-1">
              {!isVisitorMode && !isOtherUser ? (
                <div className="relative group shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    {...dropzoneHandlers}
                    disabled={isPhotoPending}
                    className="relative rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer block disabled:cursor-not-allowed"
                    title={
                      activePresetId
                        ? t("changePhotoReplacesPreset")
                        : t("changePhoto")
                    }
                    aria-label={
                      activePresetId
                        ? t("changePhotoReplacesPreset")
                        : t("changePhoto")
                    }
                  >
                    <UserAvatar
                      src={previewUrl || user?.profilePhotoUrl}
                      name={displayName}
                      size="xl"
                      hasRing={isPremium}
                      frameId={activeFrameId}
                      presetId={activePresetId}
                    />

                    {/* Overlay sutil de câmera no hover e foco de teclado */}
                    <div
                      className={cn(
                        "absolute inset-0 rounded-full bg-black/65 flex flex-col items-center justify-center text-white transition-opacity z-20",
                        isDraggingOver || isPhotoPending
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
                      )}
                    >
                      {isPhotoPending ? (
                        <Loader2
                          size={22}
                          className="motion-safe:animate-spin text-amber-400 dark:text-gold"
                          aria-hidden="true"
                        />
                      ) : (
                        <Camera
                          size={22}
                          className="text-white"
                          aria-hidden="true"
                        />
                      )}
                      <span className="text-label-g font-bold mt-1 text-white">
                        {isPhotoPending
                          ? t("uploadingPhoto")
                          : t("changePhoto")}
                      </span>
                    </div>

                    {/* Selo persistente de edição de foto em telas touch (< md ou pointer-coarse) */}
                    <span
                      aria-hidden="true"
                      className="flex md:hidden pointer-coarse:flex absolute -bottom-0.5 -right-0.5 z-30 w-7 h-7 rounded-full bg-card dark:bg-surface border border-neutral-600/80 dark:border-white/20 text-neutral-100 items-center justify-center"
                    >
                      {isPhotoPending ? (
                        <Loader2
                          size={13}
                          className="motion-safe:animate-spin text-gold-ink dark:text-gold"
                        />
                      ) : (
                        <Camera size={13} />
                      )}
                    </span>
                  </button>

                  <input {...fileInputProps} />
                </div>
              ) : (
                <UserAvatar
                  src={previewUrl || user?.profilePhotoUrl}
                  name={displayName}
                  size="xl"
                  hasRing={isPremium}
                  frameId={activeFrameId}
                  presetId={activePresetId}
                />
              )}
            </div>

            <div className="flex flex-col gap-2 min-w-0 flex-1 w-full">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h1 className="display-heading text-2xl sm:text-headline-s font-bold text-neutral-50 tracking-[-0.02em] truncate max-w-full">
                  {displayName}
                </h1>

                {username && (
                  <span className="text-body-s font-medium text-neutral-400 truncate max-w-full">
                    {username}
                  </span>
                )}

                {user?.isFounder && <FounderBadge size="md" showLabel />}

                {isPremium && (
                  <UserPlanBadge isPremium premiumLabel="VIP" freeLabel="" />
                )}

                {user?.emailVerified && (
                  <span
                    title={t("verifiedEmailBadge")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-tiny font-semibold bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30"
                  >
                    <ShieldCheck size={11} aria-hidden="true" />
                    <span className="hidden md:inline">
                      {t("verifiedEmailBadge")}
                    </span>
                    <span className="md:hidden sr-only">
                      {t("verifiedEmailBadge")}
                    </span>
                  </span>
                )}
              </div>

              {equippedTitleLabel && (
                <p
                  title={t("equippedTitleAria", {
                    title: equippedTitleLabel,
                  })}
                  className={cn(
                    "inline-flex items-center gap-1.5 w-fit px-2.5 py-0.5 rounded-full border text-xs font-semibold",
                    isGamified
                      ? "bg-amber-500/12 dark:bg-gold/12 border-amber-500/35 dark:border-gold/35 text-gold-ink dark:text-gold"
                      : "bg-sky-500/12 dark:bg-info/15 border-sky-500/35 dark:border-info/35 text-info",
                  )}
                >
                  <Award size={12} aria-hidden="true" />
                  <span className="wrap-break-word">{equippedTitleLabel}</span>
                </p>
              )}

              {formattedMemberSince && (
                <div className="flex items-center gap-1.5 text-label-g text-neutral-400">
                  <Calendar size={12} aria-hidden="true" />
                  <span>
                    {t("memberSince", { date: formattedMemberSince })}
                  </span>
                </div>
              )}

              {/* BIO / LEMA DO PERFIL */}
              <ShowcaseBioEditor
                currentBio={user?.bio}
                isVisitorMode={isVisitorMode || isOtherUser}
                isGamified={isGamified}
              />
            </div>
          </div>

          {/* PAINEL DE NÍVEL & PONTOS DE CONQUISTA */}
          <ShowcaseLevelProgressPanel
            stats={stats}
            currentXp={currentXp}
            levelTitle={levelTitle}
            nextLevelTitle={nextLevelTitle}
            progress={progress}
            isGamified={isGamified}
            hideStats={hideStats}
            hideAchievements={hideAchievements}
            onOpenProgression={onOpenProgression}
          />
        </div>
      </section>

      {isFramePickerOpen && (
        <AvatarFramePickerModal
          isOpen={isFramePickerOpen}
          onClose={() => setIsFramePickerOpen(false)}
          achievements={achievements}
          stats={stats}
          unlockedArtifactsCount={unlockedArtifactsCount}
          retrospective={retrospective}
          eligibleRetroArchetypes={eligibleRetroArchetypes}
          onRequestRetrospective={onRequestRetrospective}
        />
      )}
    </>
  );
}
