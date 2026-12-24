import {
  Ban,
  Check,
  Clock,
  Edit3,
  Lock,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import type { PublicUserShowcaseData } from "@/types/social";
import { cn } from "@/utils/cn";

interface PublicFriendActionButtonsProps {
  data: PublicUserShowcaseData;
  isMutating: boolean;
  onSendRequest: () => void;
  onRespondRequest: (accept: boolean) => void;
  onRemoveConnection: (wasBlocked?: boolean) => void;
  onBlockUser: () => void;
}

export function PublicFriendActionButtons({
  data,
  isMutating,
  onSendRequest,
  onRespondRequest,
  onRemoveConnection,
  onBlockUser,
}: PublicFriendActionButtonsProps) {
  const t = useTranslations("showcase.publicProfile");
  const tFriends = useTranslations("showcase.friends");
  const targetName = data.user.fullName || `@${data.user.username}`;

  const blockButton = (
    <button
      type="button"
      disabled={isMutating}
      onClick={onBlockUser}
      aria-label={tFriends("blockUserAria", { name: targetName })}
      title={tFriends("blockUserAria", { name: targetName })}
      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-danger-500/35 bg-danger-500/10 hover:bg-danger-500/18 text-danger-500 dark:text-rose-300 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-55"
    >
      <Ban size={13} aria-hidden="true" />
    </button>
  );

  switch (data.relationshipStatus) {
    case "SELF":
      return (
        <Link href="/profile" className={APP_ACTION_PRIMARY}>
          <Edit3 size={13} aria-hidden="true" />
          <span>{t("openOwnEditor")}</span>
        </Link>
      );

    case "NONE": {
      const canSendRequest =
        data.canSendRequest ?? data.user.friendRequestPolicy === "EVERYONE";
      return (
        <>
          {canSendRequest ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onSendRequest}
              className={APP_ACTION_PRIMARY}
            >
              <UserPlus size={13} aria-hidden="true" />
              <span>{tFriends("addButton")}</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-neutral-700/80 dark:border-white/[0.12] bg-surface/60 text-neutral-300">
              <Lock size={12} aria-hidden="true" />
              <span>
                {data.user.friendRequestPolicy === "FRIEND_CODE_ONLY"
                  ? tFriends("requestsCodeOnly")
                  : tFriends("requestsCannotSend")}
              </span>
            </span>
          )}
          {blockButton}
        </>
      );
    }

    case "PENDING_SENT":
      return (
        <>
          <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-neutral-700/80 dark:border-white/[0.12] bg-surface text-neutral-300">
            <Clock size={13} aria-hidden="true" />
            <span>{tFriends("statusPendingSent")}</span>
          </span>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onRemoveConnection(false)}
            className={APP_ACTION_SECONDARY}
          >
            <X size={13} aria-hidden="true" />
            <span>{tFriends("cancelRequestBtn")}</span>
          </button>
        </>
      );

    case "PENDING_RECEIVED":
      return (
        <>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onRespondRequest(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-700 text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-55"
          >
            <Check size={13} aria-hidden="true" />
            <span>{tFriends("acceptBtn")}</span>
          </button>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onRespondRequest(false)}
            className={APP_ACTION_SECONDARY}
          >
            <X size={13} aria-hidden="true" />
            <span>{tFriends("declineBtn")}</span>
          </button>
          {blockButton}
        </>
      );

    case "FRIENDS":
      return (
        <>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-emerald-500/35 bg-emerald-500/12 text-success-300 dark:text-emerald-300">
            <UserCheck size={13} aria-hidden="true" />
            <span>{tFriends("statusFriends")}</span>
          </span>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onRemoveConnection(false)}
            className={cn(
              APP_ACTION_SECONDARY,
              "hover:text-danger-500 dark:hover:text-rose-400",
            )}
          >
            <UserMinus size={13} aria-hidden="true" />
            <span>{tFriends("removeFriendBtn")}</span>
          </button>
          {blockButton}
        </>
      );

    case "BLOCKED_BY_VIEWER":
      return (
        <button
          type="button"
          disabled={isMutating}
          onClick={() => onRemoveConnection(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-danger-500/35 bg-danger-500/12 text-danger-500 dark:text-rose-300 hover:bg-danger-500/20 transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-55"
        >
          <ShieldCheck size={13} aria-hidden="true" />
          <span>{tFriends("unblockBtn")}</span>
        </button>
      );

    default:
      return null;
  }
}
