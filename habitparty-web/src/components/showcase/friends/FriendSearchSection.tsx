import {
  ArrowRight,
  Check,
  Clock,
  Search,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { Input } from "@/components/ui/Input";
import type { SearchSocialUserItem } from "@/types/social";
import { FriendIdentityCell } from "./FriendIdentityCell";

interface FriendSearchSectionProps {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onClearSearch: () => void;
  onSearch: (e: FormEvent) => void;
  searchResults: SearchSocialUserItem[] | null;
  isSearching: boolean;
  isTargetPending: (targetId?: string | null) => boolean;
  onSendRequest: (item: SearchSocialUserItem) => void;
  onAcceptRequest: (friendshipId: string) => void;
}

export function FriendSearchSection({
  searchQuery,
  onSearchQueryChange,
  onClearSearch,
  onSearch,
  searchResults,
  isSearching,
  isTargetPending,
  onSendRequest,
  onAcceptRequest,
}: FriendSearchSectionProps) {
  const t = useTranslations("showcase.friends");

  return (
    <section className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <AppSectionHeader
        title={
          <span className="inline-flex items-center gap-2">
            <UserPlus
              size={16}
              className="text-neutral-300 shrink-0"
              aria-hidden="true"
            />
            <span>{t("searchTitle")}</span>
          </span>
        }
      />

      <search>
        <form onSubmit={onSearch} className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 min-w-0">
            <Input
              type="text"
              compact
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchTitle")}
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              icon={<Search size={15} aria-hidden="true" />}
              endAdornment={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    aria-label={t("clearSearchAria")}
                    className="min-w-6 min-h-6 pointer-coarse:min-w-10 pointer-coarse:min-h-10 flex items-center justify-center p-1 rounded-md text-neutral-400 hover:text-neutral-100 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                ) : undefined
              }
            />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex items-center justify-center px-5 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-on-primary transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed shrink-0 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {isSearching ? t("searching") : t("searchButton")}
          </button>
        </form>
      </search>

      {searchResults !== null && (
        <div className="flex flex-col gap-2">
          <p className="sr-only" aria-live="polite" aria-atomic="true">
            {t("searchResultsStatus", { count: searchResults.length })}
          </p>
          {searchResults.length === 0 ? (
            <p className="text-xs text-neutral-400 py-2">{t("searchEmpty")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {searchResults.map((item) => {
                const isItemBusy =
                  isTargetPending(item.user.id) ||
                  isTargetPending(item.friendshipId);
                const targetName =
                  item.user.fullName || `@${item.user.username}`;

                return (
                  <li
                    key={item.user.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.03] p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                      <FriendIdentityCell user={item.user} />
                      {item.matchedByFriendCode && (
                        <span className="px-2 py-0.5 rounded-full bg-primary/12 border border-primary/35 text-label-g font-semibold text-primary dark:text-primary-light shrink-0">
                          {t("matchedCodeBadge")}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        href={`/profile/${encodeURIComponent(item.user.username)}`}
                        aria-label={t("viewProfileAria", { name: targetName })}
                        className={APP_ACTION_SECONDARY}
                      >
                        <span>{t("viewProfileBtn")}</span>
                        <ArrowRight size={12} aria-hidden="true" />
                      </Link>

                      {item.relationshipStatus === "FRIENDS" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs font-semibold text-success-300 dark:text-emerald-300">
                          <UserCheck size={13} aria-hidden="true" />
                          <span>{t("statusFriends")}</span>
                        </span>
                      ) : item.relationshipStatus === "PENDING_SENT" ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-neutral-700/75 dark:border-white/[0.1] text-xs font-semibold text-neutral-300">
                          <Clock size={13} aria-hidden="true" />
                          <span>{t("statusPendingSent")}</span>
                        </span>
                      ) : item.relationshipStatus === "PENDING_RECEIVED" &&
                        item.friendshipId ? (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          aria-label={t("acceptUserAria", { name: targetName })}
                          onClick={() =>
                            onAcceptRequest(item.friendshipId as string)
                          }
                          className="inline-flex items-center gap-1 min-h-8 pointer-coarse:min-h-10 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-55 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                        >
                          <Check size={13} aria-hidden="true" />
                          <span>{t("acceptBtn")}</span>
                        </button>
                      ) : item.canSendRequest ? (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          aria-label={t("addUserAria", { name: targetName })}
                          onClick={() => onSendRequest(item)}
                          className="inline-flex items-center gap-1 min-h-8 pointer-coarse:min-h-10 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-on-primary transition-colors cursor-pointer disabled:opacity-55 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                        >
                          <UserPlus size={13} aria-hidden="true" />
                          <span>{t("addButton")}</span>
                        </button>
                      ) : (
                        <span className="text-label-g font-medium text-neutral-400">
                          {item.user.friendRequestPolicy === "FRIEND_CODE_ONLY"
                            ? t("requestsCodeOnly")
                            : t("requestsCannotSend")}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
