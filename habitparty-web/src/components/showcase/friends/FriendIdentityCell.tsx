"use client";

import { Flame } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { resolveUserAvatarFrame } from "@/store/userStore";
import type { SocialUserSummary } from "@/types/social";
import { cn } from "@/utils/cn";
import { localizeLevelTitle } from "@/utils/levels";

interface FriendIdentityCellProps {
  user: SocialUserSummary;
  variant?: "default" | "compact";
  metaText?: string;
  onNavigate?: () => void;
}

export function FriendIdentityCell({
  user,
  variant = "default",
  metaText,
  onNavigate,
}: FriendIdentityCellProps) {
  const t = useTranslations("showcase.friends");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const displayName = user.fullName || user.username;
  const isCompact = variant === "compact";
  const resolvedLevelTitle =
    metaText ??
    (user.levelTitle
      ? localizeLevelTitle(user.levelTitle, locale, isGamified)
      : null);

  return (
    <Link
      href={`/profile/${encodeURIComponent(user.username)}`}
      onClick={onNavigate}
      className={cn(
        "flex items-center min-w-0 flex-1 group outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring rounded-lg",
        isCompact
          ? "gap-2.5 p-1.5 rounded-xl hover:bg-neutral-50/[0.06] transition-colors"
          : "gap-3",
      )}
    >
      <UserAvatar
        src={user.profilePhotoUrl}
        name={displayName}
        size={isCompact ? "sm" : "md"}
        hasRing={user.isPremium}
        frameId={resolveUserAvatarFrame(user.avatarFrame, user.isPremium)}
        presetId={user.avatarPreset}
        animateFrame={false}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "truncate transition-colors",
              isCompact
                ? "text-xs font-semibold text-neutral-100 group-hover:text-primary dark:group-hover:text-primary-light"
                : "text-body-s font-bold text-neutral-50 group-hover:text-primary dark:group-hover:text-primary-light",
            )}
          >
            {displayName}
          </span>
          {!isCompact && user.currentStreak > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-orange-500/12 border border-orange-500/30 text-tiny font-mono font-semibold text-orange-700 dark:text-orange-300 shrink-0 tabular-nums">
              <Flame size={10} aria-hidden="true" />
              <span>{t("streakChip", { count: user.currentStreak })}</span>
            </span>
          )}
        </div>
        {isCompact ? (
          <p className="text-label-g text-neutral-400 truncate font-mono tabular-nums">
            @{user.username}
            {resolvedLevelTitle ? ` • ${resolvedLevelTitle}` : ""}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-400">
            <span className="truncate">@{user.username}</span>
            {resolvedLevelTitle && (
              <>
                <span>•</span>
                <span className="truncate">{resolvedLevelTitle}</span>
              </>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
