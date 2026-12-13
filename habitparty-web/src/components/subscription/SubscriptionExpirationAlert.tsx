"use client";

import { AlertTriangle, Clock, Crown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { components } from "@/api/schema";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import { cn } from "@/utils";
import { getSubscriptionExpirationInfo } from "@/utils/subscription";

type User = components["schemas"]["UserResponseDTO"];

interface SubscriptionExpirationAlertProps {
  user?: Partial<User> | null;
  className?: string;
}

export function SubscriptionExpirationAlert({
  user,
  className,
}: SubscriptionExpirationAlertProps) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("subscriptionAlert");
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const info = getSubscriptionExpirationInfo(user, locale);

  // Exibe apenas se estiver expirando em até 7 dias
  if (!info.isExpiringSoon) {
    return null;
  }

  const isLastDay = info.isLastDay;
  const isUrgent = info.isUrgent;

  return (
    <aside
      aria-label={t("ariaLabel")}
      className={cn(
        "rounded-xl p-2.5 border transition-colors duration-200 flex flex-col gap-1.5",
        isLastDay
          ? "bg-danger-500/10 border-danger-500/40"
          : isUrgent
            ? "bg-warning-500/10 border-warning-500/40"
            : "bg-amber-500/10 dark:bg-gold/10 border-amber-500/35 dark:border-gold/30",
        className,
      )}
    >
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border",
            isLastDay
              ? "bg-danger-500/15 border-danger-500/35 text-danger-500 dark:text-rose-400"
              : isUrgent
                ? "bg-warning-500/15 border-warning-500/35 text-warning-400 dark:text-amber-300"
                : "bg-amber-500/15 dark:bg-gold/15 border-amber-500/35 dark:border-gold/30 text-gold-ink dark:text-gold",
          )}
        >
          {isLastDay ? (
            <AlertTriangle size={13} className="stroke-2" aria-hidden="true" />
          ) : isUrgent ? (
            <Clock size={13} className="stroke-2" aria-hidden="true" />
          ) : (
            <Crown size={13} className="stroke-2" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-col min-w-0 flex-1">
          <span
            className={cn(
              "text-xs font-bold leading-tight truncate",
              isLastDay
                ? "text-danger-500 dark:text-rose-300"
                : isUrgent
                  ? "text-warning-400 dark:text-amber-300"
                  : "text-gold-ink dark:text-gold",
            )}
          >
            {isLastDay
              ? info.formattedRemaining
              : t("remainingOfPremium", {
                  remaining: info.formattedRemaining,
                })}
          </span>
          <span className="text-tiny text-neutral-400 leading-tight truncate">
            {isLastDay ? t("lastDayHint") : t("normalHint")}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={openUpgradeModal}
        className={cn(
          "w-full py-1.5 px-2.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
          isLastDay
            ? "bg-danger-500 hover:bg-danger-hover text-white"
            : isUrgent
              ? "bg-amber-500 hover:bg-amber-400 text-on-gold"
              : "bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold",
        )}
      >
        <Crown size={12} className="shrink-0 stroke-2" aria-hidden="true" />
        <span>{t("renewButton")}</span>
      </button>
    </aside>
  );
}
