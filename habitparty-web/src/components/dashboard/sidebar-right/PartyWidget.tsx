import { ArrowRight, Flame, UserPlus, Users } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { resolveUserAvatarFrame } from "@/constants/avatarFrames";
import { getFriendsOverview } from "@/services/socialService";
import type { PartyWidgetProps } from "@/types/dashboard";
import { PartyWidgetModeLabel } from "./PartyWidgetModeLabel";

/**
 * Widget de Rede Social / Party no painel direito do Dashboard.
 * Server Component conectado ao backend de amizades com atalho direto para `/profile?tab=friends`.
 */
export async function PartyWidget({
  experienceMode = "PRODUCTIVITY",
  initialOverview,
}: PartyWidgetProps) {
  const [t, overview] = await Promise.all([
    getTranslations("dashboard.sidebarRight.partyWidget"),
    initialOverview !== undefined
      ? Promise.resolve(initialOverview)
      : getFriendsOverview(),
  ]);

  const isGamified = experienceMode === "GAMIFIED";
  const friends = overview?.friends ?? [];
  const pendingCount = overview?.incomingRequests.length ?? 0;
  const visibleFriends = friends.slice(0, 4);

  return (
    <section
      aria-labelledby="party-widget-heading"
      className="app-card w-full flex flex-col gap-2.5 rounded-xl p-3"
    >
      <div className="flex items-center justify-between gap-2 min-w-0">
        <Link
          href="/profile?tab=friends"
          aria-label={t("openProfileAria")}
          className="flex items-center gap-2 min-w-0 group rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <Users
            size={15}
            className="text-neutral-400 group-hover:text-neutral-200 transition-colors shrink-0"
            aria-hidden="true"
          />
          <h3
            id="party-widget-heading"
            className="text-body-s font-bold text-neutral-100 group-hover:text-neutral-50 transition-colors truncate"
          >
            <PartyWidgetModeLabel
              initialIsGamified={isGamified}
              gamifiedText={t("titleGamified")}
              productivityText={t("titleProductivity")}
            />
          </h3>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          {pendingCount > 0 && (
            <Link
              href="/profile?tab=friends"
              className="inline-flex items-center gap-1 min-h-6 pointer-coarse:min-h-9 font-mono text-label-g font-semibold tabular-nums text-primary dark:text-primary-light hover:underline underline-offset-2 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-primary dark:bg-primary-light shrink-0"
              />
              {t("pendingBadge", { count: pendingCount })}
            </Link>
          )}
          <Link
            href="/profile?tab=friends"
            className="group/net inline-flex items-center gap-1 min-h-6 pointer-coarse:min-h-9 text-label-g font-semibold text-neutral-400 hover:text-neutral-100 transition-colors rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <span>{t("viewNetwork")}</span>
            <ArrowRight
              size={11}
              aria-hidden="true"
              className="transition-transform duration-150 group-hover/net:translate-x-0.5"
            />
          </Link>
        </div>
      </div>

      {visibleFriends.length === 0 ? (
        <Link
          href="/profile?tab=friends"
          className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-neutral-600/70 dark:border-white/15 bg-card/40 dark:bg-surface/30 hover:border-neutral-500 dark:hover:border-white/25 px-2.5 py-2 transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          <span className="text-label-g text-neutral-400 group-hover:text-neutral-200 truncate">
            <PartyWidgetModeLabel
              initialIsGamified={isGamified}
              gamifiedText={t("emptyTitleGamified")}
              productivityText={t("emptyTitleProductivity")}
            />
          </span>
          <span className="inline-flex items-center gap-1 text-label-g font-semibold text-primary dark:text-primary-light shrink-0">
            <UserPlus size={12} aria-hidden="true" />
            <span>{t("emptyCta")}</span>
          </span>
        </Link>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-label-g text-neutral-400 tabular-nums">
            <span>
              {t("friendsCount", {
                count: overview?.friendsCount ?? visibleFriends.length,
              })}
            </span>
          </div>
          <ul className="flex flex-col gap-1">
            {visibleFriends.map((connection) => {
              const friend = connection.user;
              const displayName = friend.fullName || friend.username;

              return (
                <li key={connection.friendshipId}>
                  <Link
                    href={`/profile/${encodeURIComponent(friend.username)}`}
                    className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 border border-transparent hover:bg-neutral-50/4 hover:border-neutral-600/40 dark:hover:border-white/10 transition-colors group focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <UserAvatar
                        src={friend.profilePhotoUrl}
                        name={displayName}
                        size="sm"
                        hasRing={friend.isPremium}
                        frameId={resolveUserAvatarFrame(
                          friend.avatarFrame,
                          friend.isPremium,
                        )}
                        presetId={friend.avatarPreset}
                        animateFrame={false}
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold text-neutral-100 group-hover:text-neutral-50 transition-colors truncate">
                          {displayName}
                        </span>
                        <span className="text-label-g text-neutral-400 truncate">
                          @{friend.username}
                        </span>
                      </div>
                    </div>

                    {friend.currentStreak > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono text-label-g font-semibold text-warning-400 dark:text-amber-400 shrink-0 tabular-nums">
                        <Flame size={11} aria-hidden="true" />
                        <span>
                          {t("streakLabel", { streak: friend.currentStreak })}
                        </span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
