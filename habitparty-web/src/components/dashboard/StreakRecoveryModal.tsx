"use client";

import {
  AlertCircle,
  ArrowRight,
  Clock,
  Flame,
  Info,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState } from "react";
import { toast } from "sonner";
import { recoverGlobalStreakAction } from "@/actions/userActions";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useOptimisticDashboardStore } from "@/store/optimisticDashboardStore";
import { useUserStore } from "@/store/userStore";
import type { StreakRecoveryResponseDTO, UserResponseDTO } from "@/types/user";
import { cn, formatCoins } from "@/utils";
import { isNextRedirectError } from "@/utils/authRedirect";
import { formatShortIsoDate } from "@/utils/date";
import { soundEffects } from "@/utils/soundEffects";

export interface StreakRecoveryModalProps {
  isOpen: boolean;
  onClose: () => void;
  streakRecovery: StreakRecoveryResponseDTO;
  userCoins: number;
  hoursLeft: number;
  isHydrated: boolean;
  isStreakSecuredToday: boolean;
  onSuccess?: (updatedUser: UserResponseDTO) => void;
}

export function StreakRecoveryModal({
  isOpen,
  onClose,
  streakRecovery,
  userCoins,
  hoursLeft,
  isHydrated,
  isStreakSecuredToday,
  onSuccess,
}: StreakRecoveryModalProps) {
  const t = useTranslations("dashboard.streakRecovery");
  const { isGamified } = useExperienceMode();
  const locale = useLocale() as AppLocale;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const insufficientBalanceId = useId();

  const recoverableStreak = streakRecovery.recoverableStreak ?? 0;
  const restoredPreview =
    streakRecovery.restoredStreakPreview ??
    (isStreakSecuredToday ? recoverableStreak + 1 : recoverableStreak);
  const includesToday = restoredPreview > recoverableStreak;
  const cost = Number(streakRecovery.cost ?? 0);
  const cooldownDays = streakRecovery.cooldownDays ?? 14;
  const hasEnoughCoins = userCoins >= cost;
  const missingCoins = Math.max(0, cost - userCoins);
  const remainingCoins = Math.max(0, userCoins - cost);
  const formattedMissedDate = formatShortIsoDate(
    streakRecovery.missedDate,
    locale,
  );

  const currencyLabel = isGamified ? t("currencyCoins") : t("currencyCredits");
  const formattedCost = formatCoins(cost, { locale });
  const formattedBalance = formatCoins(userCoins, { locale });
  const formattedRemaining = formatCoins(remainingCoins, { locale });
  const formattedMissing = formatCoins(missingCoins, { locale });

  const handleConfirm = async () => {
    if (isSubmitting || !hasEnoughCoins) return;
    setIsSubmitting(true);
    try {
      const result = await recoverGlobalStreakAction();
      if (!result.success) {
        toast.error(result.error || t("recoverError"));
        return;
      }
      if (!result.data) {
        toast.error(t("recoverError"));
        return;
      }

      const updatedUser = result.data;
      const store = useUserStore.getState();
      store.setUser(updatedUser);
      store.triggerAchievementCheck();
      if (cost > 0) {
        useOptimisticDashboardStore.getState().addTransaction({
          goldAmount: -cost,
          transactionType: "STREAK_RECOVERED",
        });
      }
      soundEffects.playBuySound();

      toast.success(
        t("recoverSuccessToast", {
          count: updatedUser.currentStreak ?? restoredPreview,
        }),
      );
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("habitparty:notifications-changed"));
      }
      onSuccess?.(updatedUser);
      onClose();
    } catch (err) {
      if (isNextRedirectError(err)) return;
      toast.error(t("recoverNetworkError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      preventClose={isSubmitting}
      size="sm"
      headerIconVariant="plain"
      headerIcon={<ShieldCheck size={20} aria-hidden="true" />}
      headerIconClassName="text-gold-ink dark:text-gold"
      title={t("modalTitle")}
      description={
        isHydrated
          ? t("modalSubtitleWithHours", { hours: hoursLeft })
          : t("modalSubtitleToday")
      }
    >
      <div className="flex flex-col gap-4">
        {/* Comparativo Visual da Ofensiva */}
        <div className="rounded-xl border border-neutral-700/75 dark:border-white/10 bg-surface/55 dark:bg-white/[0.025] p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-neutral-300">
            <span className="inline-flex items-center gap-1.5 text-gold-ink dark:text-gold font-bold">
              <Flame size={14} aria-hidden="true" />
              <span>{t("missedDayLabel", { date: formattedMissedDate })}</span>
            </span>
            {isHydrated && (
              <span className="inline-flex items-center gap-1 font-mono text-label-g font-medium text-neutral-400 tabular-nums">
                <Clock size={11} aria-hidden="true" />
                <span>{t("expiresInHours", { hours: hoursLeft })}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center rounded-lg border border-neutral-700/70 dark:border-white/9 overflow-hidden">
            <div className="flex flex-col items-center px-3 py-2">
              <span className="metric-label">{t("lostStreakLabel")}</span>
              <span className="metric-value text-base text-neutral-200 mt-1">
                {t("daysCount", { count: recoverableStreak })}
              </span>
            </div>

            <div className="px-2">
              <ArrowRight
                size={16}
                className="text-neutral-400 shrink-0"
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-col items-center px-3 py-2 border-l border-neutral-700/70 dark:border-white/9">
              <span className="text-label-g font-medium text-success-300 dark:text-success-400">
                {t("restoredStreakLabel")}
              </span>
              <span className="metric-value text-base text-success-300 dark:text-success-400 mt-1">
                {t("daysCount", { count: restoredPreview })}
              </span>
            </div>
          </div>

          <p className="editorial-prose text-xs text-neutral-300 leading-relaxed">
            {includesToday
              ? t("includesTodayHint", {
                  recoverable: recoverableStreak,
                  restored: restoredPreview,
                })
              : t("needsTodayActivityHint", {
                  restored: restoredPreview,
                  next: restoredPreview + 1,
                })}
          </p>
        </div>

        {/* Resumo Financeiro */}
        <div className="rounded-xl border border-neutral-700/75 dark:border-white/9 bg-surface/60 dark:bg-white/4 p-3.5 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-300 font-medium">
              {t("costLabel")}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-gold-ink dark:text-gold tabular-nums">
              <CoinIcon size={14} />
              <span>
                {formattedCost} {currencyLabel}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-400">{t("currentBalanceLabel")}</span>
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-neutral-100 tabular-nums">
              <CoinIcon size={13} />
              <span>
                {formattedBalance} {currencyLabel}
              </span>
            </span>
          </div>

          {hasEnoughCoins && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-700/70 dark:border-white/9">
              <span className="text-neutral-400">{t("balanceAfterLabel")}</span>
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-success-300 dark:text-success-400 tabular-nums">
                <CoinIcon size={13} />
                <span>
                  {formattedRemaining} {currencyLabel}
                </span>
              </span>
            </div>
          )}
        </div>

        {/* Alerta de Saldo Insuficiente */}
        {!hasEnoughCoins && (
          <output
            id={insufficientBalanceId}
            className="flex items-start gap-2.5 p-3 rounded-xl border border-danger-500/35 bg-danger-500/10 text-xs text-danger-300 leading-relaxed"
          >
            <AlertCircle
              size={16}
              className="shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-0.5">
              <span className="font-bold">
                {t("insufficientBalanceTitle", {
                  missing: formattedMissing,
                  currency: currencyLabel,
                })}
              </span>
              <span className="text-neutral-300">
                {t("insufficientBalanceHint")}
              </span>
            </div>
          </output>
        )}

        {/* Nota de transparência do cooldown */}
        <div className="flex items-start gap-2 text-label-g text-neutral-400 leading-snug px-0.5">
          <Info size={13} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span>{t("cooldownNote", { days: cooldownDays })}</span>
        </div>

        {/* Ações */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 pt-3 border-t border-neutral-700 dark:border-white/10">
          <button
            type="button"
            // biome-ignore lint/a11y/noAutofocus: Foca a ação segura (Cancelar) quando o saldo ainda não permite confirmar
            autoFocus={!hasEnoughCoins}
            onClick={onClose}
            disabled={isSubmitting}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto min-h-9 justify-center px-4 py-2 text-xs",
            )}
          >
            {t("cancelButton")}
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
            aria-disabled={!hasEnoughCoins}
            aria-describedby={
              !hasEnoughCoins ? insufficientBalanceId : undefined
            }
            className={cn(
              "w-full sm:w-auto min-h-9 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              hasEnoughCoins && !isSubmitting
                ? "bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold cursor-pointer"
                : "bg-neutral-700 text-neutral-300 dark:bg-white/10 dark:text-neutral-300 cursor-not-allowed",
            )}
          >
            {isSubmitting ? (
              <>
                <Loader2
                  size={14}
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
                <span>{t("recoveringButton")}</span>
              </>
            ) : (
              <>
                <ShieldCheck size={14} aria-hidden="true" />
                <span>
                  {t("confirmButton", {
                    cost: formattedCost,
                    currency: currencyLabel,
                  })}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
