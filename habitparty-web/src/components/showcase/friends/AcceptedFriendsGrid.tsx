"use client";

import { ArrowRight, Ban, Search, UserMinus, Users, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { Input } from "@/components/ui/Input";
import type { FriendConnectionItem, SocialUserSummary } from "@/types/social";
import { cn } from "@/utils/cn";
import { FriendIdentityCell } from "./FriendIdentityCell";

interface AcceptedFriendsGridProps {
  friends: FriendConnectionItem[];
  isTargetPending: (targetId?: string | null) => boolean;
  onRemoveFriend: (conn: FriendConnectionItem) => void;
  onBlockUser: (user: SocialUserSummary) => void;
}

export function AcceptedFriendsGrid({
  friends,
  isTargetPending,
  onRemoveFriend,
  onBlockUser,
}: AcceptedFriendsGridProps) {
  const t = useTranslations("showcase.friends");
  const [filterQuery, setFilterQuery] = useState("");

  const filteredFriends = useMemo(() => {
    const query = filterQuery.trim().toLowerCase();
    if (!query) return friends;
    return friends.filter((conn) => {
      const name = (conn.user.fullName || "").toLowerCase();
      const handle = conn.user.username.toLowerCase();
      return name.includes(query) || handle.includes(query);
    });
  }, [friends, filterQuery]);

  return (
    <section className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <AppSectionHeader
        title={
          <span className="inline-flex items-center gap-2">
            <Users
              size={16}
              className="text-neutral-300 shrink-0"
              aria-hidden="true"
            />
            <span>{t("acceptedTitle", { count: friends.length })}</span>
          </span>
        }
        actions={
          friends.length > 4 ? (
            <search className="w-full sm:w-64">
              <Input
                type="text"
                compact
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={t("filterFriendsPlaceholder")}
                aria-label={t("filterFriendsPlaceholder")}
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                icon={<Search size={14} aria-hidden="true" />}
                endAdornment={
                  filterQuery ? (
                    <button
                      type="button"
                      onClick={() => setFilterQuery("")}
                      aria-label={t("clearSearchAria")}
                      className="min-w-6 min-h-6 pointer-coarse:min-w-10 pointer-coarse:min-h-10 flex items-center justify-center p-1 rounded-md text-neutral-400 hover:text-neutral-100 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : undefined
                }
              />
            </search>
          ) : undefined
        }
      />

      {filterQuery.trim().length > 0 && (
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {t("filterResultsStatus", { count: filteredFriends.length })}
        </p>
      )}

      {friends.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-600/80 dark:border-white/15 bg-surface/40 dark:bg-white/[0.02] p-6 text-center flex flex-col items-center gap-2">
          <p className="text-body-s font-bold text-neutral-100">
            {t("emptyFriendsTitle")}
          </p>
          <p className="text-xs text-neutral-400 max-w-md">
            {t("emptyFriendsDesc")}
          </p>
        </div>
      ) : filteredFriends.length === 0 ? (
        <p className="text-xs text-neutral-400 py-2">
          {t("filterFriendsEmpty")}
        </p>
      ) : (
        <ul className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {filteredFriends.map((conn) => {
            const isItemBusy =
              isTargetPending(conn.friendshipId) ||
              isTargetPending(conn.user.id);
            const targetName = conn.user.fullName || `@${conn.user.username}`;

            return (
              <li
                key={conn.friendshipId}
                className="flex flex-col justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.03] p-3.5"
              >
                <FriendIdentityCell user={conn.user} />

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-neutral-700/60 dark:border-white/[0.08]">
                  <Link
                    href={`/profile/${encodeURIComponent(conn.user.username)}`}
                    aria-label={t("viewProfileAria", { name: targetName })}
                    className={APP_ACTION_SECONDARY}
                  >
                    <span>{t("viewProfileBtn")}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    disabled={isItemBusy}
                    aria-label={t("removeFriendUserAria", { name: targetName })}
                    onClick={() => onRemoveFriend(conn)}
                    className={cn(
                      APP_ACTION_SECONDARY,
                      "hover:text-danger-500 dark:hover:text-rose-400",
                    )}
                  >
                    <UserMinus size={12} aria-hidden="true" />
                    <span>{t("removeFriendBtn")}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isItemBusy}
                    onClick={() => onBlockUser(conn.user)}
                    aria-label={t("blockUserAria", { name: targetName })}
                    title={t("blockUserAria", { name: targetName })}
                    className="inline-flex items-center justify-center min-w-8 min-h-8 pointer-coarse:min-w-10 pointer-coarse:min-h-10 gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-danger-500/35 bg-danger-500/10 hover:bg-danger-500/18 text-danger-500 dark:text-rose-300 transition-colors cursor-pointer disabled:opacity-55 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <Ban size={12} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
