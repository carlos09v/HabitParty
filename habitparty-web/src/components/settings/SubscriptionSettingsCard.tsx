"use client";

import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Crown,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  APP_ACTION_SECONDARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import { FounderBadge } from "@/components/ui/FounderBadge";
import { useCustomerPortal } from "@/hooks/useCustomerPortal";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import type { AppLocale } from "@/i18n/config";
import { useUIStore } from "@/store/uiStore";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";
import { formatShortDate } from "@/utils/date";
import { hasCancelableStripeSubscription } from "@/utils/subscription";

interface SubscriptionSettingsCardProps {
  initialUser?: UserResponseDTO | null;
}

export function SubscriptionSettingsCard({
  initialUser = null,
}: SubscriptionSettingsCardProps = {}) {
  const t = useTranslations("settings.subscriptionCard");
  const locale = useLocale() as AppLocale;
  const { dateFormat } = useDateFormat();

  const user = useResolvedUser(initialUser);
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);
  const { isPendingPortal, openCustomerPortal: handleOpenPortal } =
    useCustomerPortal({
      redirecting: t("redirectingPortal"),
      missingUrl: t("missingPortalUrl"),
      error: t("portalError"),
      unexpectedError: t("unexpectedStripeError"),
    });

  const isPremium = Boolean(user?.isPremium);
  const isFounder = Boolean(user?.isFounder);
  const isCancelScheduled = Boolean(user?.cancelAtPeriodEnd);
  const isPastDue = user?.subscriptionStatus === "PAST_DUE";
  const hasRecurringStripe = Boolean(user?.hasActiveRecurringSubscription);
  const canOpenStripePortal = hasCancelableStripeSubscription(user);

  // Formata data de expiração se disponível (formatShortDate converte UTC -> fuso local automaticamente)
  const endsAtFormatted = user?.subscriptionEndsAt
    ? formatShortDate(user.subscriptionEndsAt, {
        includeYear: true,
        monthFormat: "short",
        locale,
        dateFormat,
        timeZone: user.timezone,
      })
    : null;

  return (
    <div className="flex flex-col gap-4">
      {/* BLOCO DE STATUS DO PLANO */}
      <div
        className={cn(
          "app-card rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors",
          isPremium && "border-amber-500/40 dark:border-gold/35",
        )}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={cn(
              "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border",
              isPremium
                ? "bg-amber-500/12 border-amber-500/35 text-gold-ink dark:bg-gold/15 dark:border-gold/35 dark:text-gold"
                : "bg-surface border-neutral-700/75 dark:bg-white/[0.04] dark:border-white/10 text-neutral-300",
            )}
          >
            {isPremium ? (
              <Crown size={20} aria-hidden="true" />
            ) : (
              <CreditCard size={20} aria-hidden="true" />
            )}
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-neutral-50">
                {isFounder
                  ? isPremium
                    ? t("founderActiveTitle")
                    : t("founderExpiredTitle")
                  : isPremium
                    ? t("guardianTitle")
                    : t("adventurerTitle")}
              </h3>
              {isFounder && <FounderBadge size="sm" />}
              {isPremium && !isFounder && (
                <span className="px-2 py-0.5 rounded-full text-tiny font-semibold bg-amber-500/15 text-gold-ink border border-amber-500/35 dark:bg-gold/20 dark:text-gold dark:border-gold/35">
                  {t("vipActiveBadge")}
                </span>
              )}
              {isPremium && !hasRecurringStripe && !isCancelScheduled && (
                <span className="px-2 py-0.5 rounded-full text-tiny font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/35">
                  {t("oneTimePlanBadge")}
                </span>
              )}
              {isCancelScheduled && (
                <span className="px-2 py-0.5 rounded-full text-tiny font-semibold bg-amber-500/15 text-gold-ink border border-amber-500/35 dark:bg-warning-400/20 dark:text-amber-300 dark:border-warning-400/30">
                  {t("cancelScheduledBadge")}
                </span>
              )}
              {isPastDue && (
                <span className="px-2 py-0.5 rounded-full text-tiny font-semibold bg-danger-500/15 text-danger-500 dark:text-rose-300 border border-danger-500/35">
                  {t("pastDueBadge")}
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-neutral-300 mt-1">
              {isPremium
                ? t("premiumAccessDesc")
                : isFounder
                  ? t("founderExpiredDesc")
                  : t("freeAccessDesc")}
            </p>

            {endsAtFormatted && (
              <div className="flex items-center gap-1.5 text-xs text-neutral-300 mt-2 font-medium tabular-nums">
                <Calendar
                  size={13}
                  className="text-gold-ink dark:text-gold shrink-0"
                  aria-hidden="true"
                />
                <span>
                  {isCancelScheduled
                    ? t("cancelScheduledUntil", { date: endsAtFormatted })
                    : t("validUntil", { date: endsAtFormatted })}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* BOTÕES DE AÇÃO */}
        <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
          {isPremium ? (
            <>
              {canOpenStripePortal ? (
                <button
                  type="button"
                  disabled={isPendingPortal}
                  aria-busy={isPendingPortal || undefined}
                  onClick={handleOpenPortal}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "py-2.5 px-4 justify-center border-amber-500/40 text-gold-ink hover:border-amber-500/60 dark:border-gold/35 dark:text-gold dark:hover:border-gold/55",
                  )}
                  title={t("portalTooltip")}
                >
                  {isPendingPortal ? (
                    <Loader2
                      size={14}
                      className="motion-safe:animate-spin shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ExternalLink size={14} aria-hidden="true" />
                  )}
                  <span>
                    {isPendingPortal ? t("openingStripe") : t("manageOrCancel")}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openUpgradeModal}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "py-2.5 px-4 justify-center border-amber-500/40 text-gold-ink hover:border-amber-500/60 dark:border-gold/35 dark:text-gold dark:hover:border-gold/55",
                  )}
                >
                  <Crown size={14} aria-hidden="true" />
                  <span>{t("renewOrExtend")}</span>
                </button>
              )}

              <button
                type="button"
                onClick={openUpgradeModal}
                className={cn(APP_ACTION_SECONDARY, "py-2.5 justify-center")}
              >
                {t("viewPerks")}
              </button>
            </>
          ) : (
            <>
              {canOpenStripePortal && (
                <button
                  type="button"
                  disabled={isPendingPortal}
                  aria-busy={isPendingPortal || undefined}
                  onClick={handleOpenPortal}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "py-2.5 px-4 justify-center border-danger-500/40 text-danger-500 hover:border-danger-500/65 dark:text-rose-300",
                  )}
                  title={t("portalTooltip")}
                >
                  {isPendingPortal ? (
                    <Loader2
                      size={14}
                      className="motion-safe:animate-spin shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ExternalLink size={14} aria-hidden="true" />
                  )}
                  <span>
                    {isPendingPortal
                      ? t("openingStripe")
                      : t("managePaymentPortal")}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={openUpgradeModal}
                className={cn(
                  APP_ACTION_VIP,
                  "py-2.5 px-4 text-xs sm:text-sm justify-center",
                )}
              >
                <Crown size={15} aria-hidden="true" />
                <span>{isFounder ? t("renewPlan") : t("upgradePlan")}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {isPastDue && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-danger-500/10 border border-danger-500/35 text-xs text-neutral-200 leading-relaxed flex items-start gap-2.5"
        >
          <AlertTriangle
            size={15}
            className="text-danger-500 dark:text-rose-300 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <span className="font-bold text-danger-500 dark:text-rose-300">
              {t("pastDueWarningTitle")}
            </span>{" "}
            {t("pastDueWarningDesc")}
          </div>
        </div>
      )}

      {/* NOTA TRANSPARENTE SOBRE PAGAMENTOS */}
      <div className="p-3.5 rounded-xl bg-surface/55 border border-neutral-700/75 dark:bg-white/[0.025] dark:border-white/[0.09] text-xs text-neutral-300 leading-relaxed flex items-start gap-2.5">
        <CheckCircle2
          size={15}
          className="text-gold-ink dark:text-gold shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div>
          <span className="font-bold text-neutral-200">
            {t("transparentNoteTitle")}
          </span>{" "}
          {t("transparentNoteDesc")}
        </div>
      </div>
    </div>
  );
}
