import {
  CheckCircle2,
  Clock,
  Crown,
  Shield,
  User as UserIcon,
} from "lucide-react";
import { cn } from "@/utils";

interface UserRoleBadgeProps {
  role?: "USER" | "ADMIN" | string | null;
  adminLabel: string;
  userLabel?: string;
  showUserRole?: boolean;
  className?: string;
}

export function UserRoleBadge({
  role,
  adminLabel,
  userLabel,
  showUserRole = false,
  className,
}: UserRoleBadgeProps) {
  if (role === "ADMIN") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-tiny font-semibold whitespace-nowrap shrink-0 bg-magenta/12 text-magenta dark:text-fuchsia-300 border border-magenta/35",
          className,
        )}
      >
        <Shield size={11} className="shrink-0" aria-hidden="true" />
        {adminLabel}
      </span>
    );
  }

  if (!showUserRole || !userLabel) {
    return null;
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-tiny font-semibold whitespace-nowrap shrink-0 bg-surface text-neutral-300 border border-neutral-700/80 dark:bg-white/[0.04] dark:border-white/[0.1]",
        className,
      )}
    >
      <UserIcon size={11} className="shrink-0" aria-hidden="true" />
      {userLabel}
    </span>
  );
}

interface UserPlanBadgeProps {
  isPremium?: boolean | null;
  premiumLabel: string;
  freeLabel: string;
  className?: string;
}

export function UserPlanBadge({
  isPremium,
  premiumLabel,
  freeLabel,
  className,
}: UserPlanBadgeProps) {
  if (isPremium) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-tiny font-semibold whitespace-nowrap shrink-0 bg-amber-500/12 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/40 dark:border-gold/35",
          className,
        )}
      >
        <Crown size={11} className="stroke-2 shrink-0" aria-hidden="true" />
        {premiumLabel}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-tiny font-semibold whitespace-nowrap shrink-0 bg-surface border border-neutral-700/80 dark:bg-white/[0.04] dark:border-white/[0.1] text-neutral-300",
        className,
      )}
    >
      <UserIcon
        size={11}
        className="text-neutral-400 shrink-0"
        aria-hidden="true"
      />
      {freeLabel}
    </span>
  );
}

interface UserVerifiedBadgeProps {
  isVerified?: boolean | null;
  verifiedLabel: string;
  unverifiedLabel: string;
  title?: string;
  className?: string;
}

export function UserVerifiedBadge({
  isVerified,
  verifiedLabel,
  unverifiedLabel,
  title,
  className,
}: UserVerifiedBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-label-m font-semibold whitespace-nowrap shrink-0 border",
        isVerified
          ? "bg-success-500/12 text-success-400 border-success-500/35"
          : "bg-amber-500/12 text-gold-ink dark:text-amber-300 border-amber-500/35",
        className,
      )}
      title={title}
    >
      {isVerified ? (
        <CheckCircle2 size={10} className="shrink-0" aria-hidden="true" />
      ) : (
        <Clock size={10} className="shrink-0" aria-hidden="true" />
      )}
      {isVerified ? verifiedLabel : unverifiedLabel}
    </span>
  );
}
