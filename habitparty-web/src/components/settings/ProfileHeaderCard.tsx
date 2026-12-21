"use client";

import { Award, ExternalLink, UploadCloud } from "lucide-react";
import Link from "next/link";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useSettingsDirtyState } from "@/components/settings/SettingsDirtyContext";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { FounderBadge } from "@/components/ui/FounderBadge";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { UserPlanBadge, UserRoleBadge } from "@/components/ui/UserStatusBadges";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useProfilePhotoUpload } from "@/hooks/useProfilePhotoUpload";
import { useResolvedAvatarFrame } from "@/hooks/useResolvedAvatarFrame";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import type { AppLocale } from "@/i18n/config";
import type { ProfileHeaderCardProps } from "@/types/settings";
import { cn } from "@/utils/cn";
import { formatCoins } from "@/utils/economy";
import { resolveUserLevelState } from "@/utils/levels";
import { formatCreditsLeisureEquivalence } from "@/utils/rewardEconomy";

export function ProfileHeaderCard({ initialUser }: ProfileHeaderCardProps) {
  const t = useTranslations("settings.profileHeader");
  const format = useFormatter();
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const { guardLinkClick } = useSettingsDirtyState();

  const user = useResolvedUser(initialUser);
  const activeFrameId = useResolvedAvatarFrame(user);

  const {
    fileInputRef,
    isPending,
    previewUrl,
    isDraggingOver,
    fileInputProps,
    dropzoneHandlers,
  } = useProfilePhotoUpload({
    messages: {
      invalidImageToast: t("invalidImageToast"),
      imageSizeToast: t("imageSizeToast"),
      photoSuccessToast: t("photoSuccessToast"),
      photoErrorToast: t("photoErrorToast"),
    },
  });

  const displayName =
    user?.fullName ||
    user?.username ||
    (isGamified ? t("adventurer") : t("member"));
  const displayPhoto = previewUrl || user?.profilePhotoUrl;
  const { levelTitle } = resolveUserLevelState(user, locale, isGamified);

  return (
    <section className="app-card rounded-2xl flex flex-col md:flex-row items-center md:items-start justify-between gap-6 md:gap-8 p-4 sm:p-7">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6 min-w-0 flex-1 w-full">
        {/* AVATAR COM LINK PARA VITRINE DE PERFIL (/profile) */}
        <div className="relative group shrink-0">
          <Link
            href="/profile?from=settings"
            onClick={(e) => guardLinkClick(e, "/profile?from=settings", "push")}
            className="relative rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer block"
            title={t("viewProfileTitle")}
            aria-label={t("viewProfileTitle")}
          >
            <UserAvatar
              src={displayPhoto}
              name={displayName}
              size="xl"
              hasRing={Boolean(user?.isPremium)}
              frameId={activeFrameId}
              presetId={previewUrl ? null : user?.avatarPreset}
            />

            <div className="absolute inset-0 rounded-full bg-black/65 flex flex-col items-center justify-center text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-20">
              <ExternalLink
                size={20}
                className="text-white"
                aria-hidden="true"
              />
              <span className="text-label-g font-bold mt-1 text-white">
                {t("viewProfile")}
              </span>
            </div>

            <span
              aria-hidden="true"
              className="md:hidden absolute -bottom-0.5 -right-0.5 z-30 w-7 h-7 rounded-full bg-card dark:bg-surface border border-neutral-600/80 dark:border-white/20 text-neutral-100 flex items-center justify-center"
            >
              <ExternalLink size={13} />
            </span>
          </Link>

          <input {...fileInputProps} />
        </div>

        {/* INFORMAÇÕES DE TEXTO E STATUS */}
        <div className="flex flex-col items-center sm:items-start gap-2 text-center sm:text-left min-w-0 flex-1 w-full">
          <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start max-w-full">
            <h2 className="text-xl sm:text-2xl font-bold text-neutral-50 truncate max-w-full">
              {displayName}
            </h2>

            {user?.isFounder && <FounderBadge size="sm" />}

            <UserPlanBadge
              isPremium={user?.isPremium}
              premiumLabel={t("premiumBadge")}
              freeLabel={t("freeBadge")}
            />

            <UserRoleBadge role={user?.role} adminLabel={t("adminBadge")} />
          </div>

          {user?.username && (
            <p className="text-body-s text-neutral-300 font-medium">
              @{user.username}
            </p>
          )}

          {user?.email && (
            <p className="text-label-g text-neutral-400 max-w-full break-all">
              {user.email}
            </p>
          )}

          <div className="inline-flex flex-wrap items-center gap-y-1 sm:gap-y-0 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] sm:divide-x divide-neutral-700/70 dark:divide-white/[0.09] mt-2 justify-center sm:justify-start">
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-200">
              <Award
                size={14}
                className="text-gold-ink dark:text-gold shrink-0"
                aria-hidden="true"
              />
              <span className="font-medium">{levelTitle}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-200">
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  isGamified
                    ? "text-gold-ink dark:text-gold"
                    : "text-success-300 dark:text-emerald-400",
                )}
              >
                {formatCoins(user?.currentCoins ?? 0, { locale })}
              </span>
              <span>{isGamified ? t("coinsLabel") : t("creditsLabel")}</span>
              {!isGamified && (user?.currentCoins ?? 0) > 0 && (
                <span className="font-mono text-label-g font-medium text-sky-700 dark:text-sky-300 tabular-nums">
                  ({formatCreditsLeisureEquivalence(user?.currentCoins ?? 0)})
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-200">
              <span
                className={cn(
                  "font-mono font-semibold tabular-nums",
                  isGamified
                    ? "text-magenta dark:text-fuchsia-300"
                    : "text-info dark:text-sky-300",
                )}
              >
                {format.number(user?.totalXp ?? 0)}
              </span>
              <span>{isGamified ? t("xpLabel") : t("pointsLabel")}</span>
            </div>
          </div>

          <Link
            href="/profile?from=settings"
            onClick={(e) => guardLinkClick(e, "/profile?from=settings", "push")}
            className={cn(APP_ACTION_SECONDARY, "mt-1.5 w-fit")}
          >
            <ExternalLink size={13} aria-hidden="true" />
            <span>{t("openShowcaseBtn")}</span>
          </Link>
        </div>
      </div>

      {/* DROPZONE INTERATIVA DE UPLOAD DE FOTO */}
      <div className="shrink-0 w-full md:w-auto self-stretch md:self-center flex items-center justify-center">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          {...dropzoneHandlers}
          disabled={isPending}
          aria-busy={isPending || undefined}
          className={cn(
            "w-full md:w-56 rounded-xl border-2 border-dashed transition-colors cursor-pointer flex flex-col items-center justify-center text-center group/drop select-none p-4 gap-1.5",
            "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            isDraggingOver
              ? "border-primary bg-primary/10 text-primary dark:border-primary-light dark:bg-primary/15 dark:text-primary-light"
              : "border-neutral-600/80 bg-surface/50 hover:bg-surface hover:border-primary/50 dark:border-white/18 dark:bg-white/[0.02] dark:hover:bg-white/[0.04] dark:hover:border-primary-light/50 text-neutral-300 hover:text-neutral-100",
            isPending && "opacity-60 cursor-not-allowed",
          )}
        >
          <div
            className={cn(
              "w-8 h-8 rounded-lg flex items-center justify-center transition-colors border",
              isDraggingOver
                ? "bg-primary/15 border-primary/30 text-primary dark:bg-primary/25 dark:border-primary-light/35 dark:text-primary-light"
                : "bg-surface border-neutral-700/70 text-neutral-300 dark:bg-white/[0.05] dark:border-white/10 group-hover/drop:text-primary dark:group-hover/drop:text-primary-light",
            )}
          >
            <UploadCloud
              size={18}
              aria-hidden="true"
              className={
                isPending ? "motion-safe:animate-pulse opacity-70" : ""
              }
            />
          </div>
          <span className="text-xs font-semibold text-neutral-100 group-hover/drop:text-primary dark:group-hover/drop:text-primary-light transition-colors">
            {isPending
              ? t("uploadingPhoto")
              : isDraggingOver
                ? t("dropzoneActive")
                : t("dropzoneDefault")}
          </span>
          <span className="text-label-g text-neutral-400 leading-tight font-normal">
            {t("dropzoneHint")}
          </span>
        </button>
      </div>
    </section>
  );
}
