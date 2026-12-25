import { Ban, Check, ShieldBan, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import type { FriendConnectionItem, SocialUserSummary } from "@/types/social";
import { cn } from "@/utils/cn";
import { FriendIdentityCell } from "./FriendIdentityCell";

interface FriendRequestsSectionProps {
  incoming: FriendConnectionItem[];
  outgoing: FriendConnectionItem[];
  blocked: FriendConnectionItem[];
  isTargetPending: (targetId?: string | null) => boolean;
  onRespondRequest: (friendshipId: string, accept: boolean) => void;
  onRemoveConnection: (friendshipId: string, wasBlocked?: boolean) => void;
  onBlockUser: (user: SocialUserSummary) => void;
}

export function FriendRequestsSection({
  incoming,
  outgoing,
  blocked,
  isTargetPending,
  onRespondRequest,
  onRemoveConnection,
  onBlockUser,
}: FriendRequestsSectionProps) {
  const t = useTranslations("showcase.friends");

  return (
    <>
      {incoming.length > 0 && (
        <section className="app-card rounded-2xl border-primary/35 dark:border-primary-light/35 p-4 sm:p-5 flex flex-col gap-3">
          <AppSectionHeader
            title={t("incomingTitle", { count: incoming.length })}
          />
          <ul className="flex flex-col gap-2.5">
            {incoming.map((conn) => {
              const isItemBusy =
                isTargetPending(conn.friendshipId) ||
                isTargetPending(conn.user.id);
              const targetName = conn.user.fullName || `@${conn.user.username}`;
              return (
                <li
                  key={conn.friendshipId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.03] p-3.5"
                >
                  <FriendIdentityCell user={conn.user} />
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isItemBusy}
                      aria-label={t("acceptUserAria", { name: targetName })}
                      onClick={() => onRespondRequest(conn.friendshipId, true)}
                      className="inline-flex items-center gap-1.5 min-h-8 pointer-coarse:min-h-10 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer disabled:opacity-55 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <Check size={14} aria-hidden="true" />
                      <span>{t("acceptBtn")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isItemBusy}
                      aria-label={t("declineUserAria", { name: targetName })}
                      onClick={() => onRespondRequest(conn.friendshipId, false)}
                      className={APP_ACTION_SECONDARY}
                    >
                      <X size={14} aria-hidden="true" />
                      <span>{t("declineBtn")}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isItemBusy}
                      onClick={() => onBlockUser(conn.user)}
                      aria-label={t("blockUserAria", { name: targetName })}
                      title={t("blockUserAria", { name: targetName })}
                      className="inline-flex items-center gap-1 min-h-8 pointer-coarse:min-h-10 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-danger-500/35 bg-danger-500/10 hover:bg-danger-500/18 text-danger-500 dark:text-rose-300 transition-colors cursor-pointer disabled:opacity-55 outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <Ban size={13} aria-hidden="true" />
                      <span>{t("blockBtn")}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {outgoing.length > 0 && (
        <section className="app-card rounded-2xl p-4 sm:p-5 flex flex-col gap-3">
          <AppSectionHeader
            title={t("outgoingTitle", { count: outgoing.length })}
          />
          <ul className="flex flex-col gap-2.5">
            {outgoing.map((conn) => {
              const isItemBusy = isTargetPending(conn.friendshipId);
              const targetName = conn.user.fullName || `@${conn.user.username}`;
              return (
                <li
                  key={conn.friendshipId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.03] p-3.5"
                >
                  <FriendIdentityCell user={conn.user} />
                  <button
                    type="button"
                    disabled={isItemBusy}
                    aria-label={t("cancelRequestUserAria", {
                      name: targetName,
                    })}
                    onClick={() => onRemoveConnection(conn.friendshipId, false)}
                    className={cn(
                      APP_ACTION_SECONDARY,
                      "self-start sm:self-auto hover:text-danger-500 dark:hover:text-rose-400",
                    )}
                  >
                    <X size={14} aria-hidden="true" />
                    <span>{t("cancelRequestBtn")}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {blocked.length > 0 && (
        <section className="app-card rounded-2xl border-danger-500/30 p-4 sm:p-5 flex flex-col gap-3">
          <AppSectionHeader
            title={
              <span className="inline-flex items-center gap-2">
                <ShieldBan
                  size={16}
                  className="text-danger-500 dark:text-rose-400 shrink-0"
                  aria-hidden="true"
                />
                <span>{t("blockedTitle", { count: blocked.length })}</span>
              </span>
            }
          />
          <ul className="flex flex-col gap-2">
            {blocked.map((conn) => {
              const isItemBusy = isTargetPending(conn.friendshipId);
              const targetName = conn.user.fullName || `@${conn.user.username}`;
              return (
                <li
                  key={conn.friendshipId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.03] p-3"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-neutral-100 block truncate">
                      {conn.user.fullName || conn.user.username}
                    </span>
                    <span className="text-label-g text-neutral-400 truncate block">
                      @{conn.user.username}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isItemBusy}
                    aria-label={t("unblockUserAria", { name: targetName })}
                    onClick={() => onRemoveConnection(conn.friendshipId, true)}
                    className={cn(APP_ACTION_SECONDARY, "shrink-0")}
                  >
                    {t("unblockBtn")}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
