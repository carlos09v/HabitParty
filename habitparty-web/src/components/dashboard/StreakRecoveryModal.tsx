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
      maxWidth="max-w-md"
      borderColor="border-amber-500/45 dark:border-gold/45"
      headerIcon={<ShieldCheck size={20} aria-hidden="true" />}
      headerIconClassName="bg-amber-500/15 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/35 text-gold-ink dark:text-gold"
      title={t("modalTitle")}
      description={
        isHydrated
          ? t("modalSubtitleWithHours", { hours: hoursLeft })
          : t("modalSubtitleToday")
      }
    >
      <div className="flex flex-col gap-4 mt-2">
        {/* Comparativo Visual da Ofensiva */}
        <div className="rounded-xl border border-amber-500/30 dark:border-gold/30 bg-amber-500/[0.06] dark:bg-gold/[0.07] p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-neutral-300">
            <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-gold font-bold">
              <Flame size={14} aria-hidden="true" />
              <span>{t("missedDayLabel", { date: formattedMissedDate })}</span>
            </span>
            {isHydrated && (
              <span className="inline-flex items-center gap-1 text-tiny font-bold px-2 py-0.5 rounded-full bg-amber-500/15 dark:bg-gold/15 text-amber-800 dark:text-gold tabular-nums">
                <Clock size={11} aria-hidden="true" />
                <span>{t("expiresInHours", { hours: hoursLeft })}</span>
              </span>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 py-1">
            <div className="flex flex-col items-center px-3 py-1.5 rounded-lg bg-surface/80 dark:bg-white/5 border border-neutral-700/70 dark:border-white/10 min-w-[96px]">
              <span className="text-tiny font-bold uppercase tracking-wider text-neutral-400">
                {t("lostStreakLabel")}
              </span>
              <span className="text-base font-extrabold text-neutral-200 tabular-nums">
                {t("daysCount", { count: recoverableStreak })}
              </span>
            </div>

            <ArrowRight
              size={16}
              className="text-amber-600 dark:text-gold shrink-0"
              aria-hidden="true"
            />

            <div className="flex flex-col items-center px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 min-w-[96px]">
              <span className="text-tiny font-bold uppercase tracking-wider text-success-300 dark:text-emerald-300">
                {t("restoredStreakLabel")}
              </span>
              <span className="text-base font-extrabold text-success-300 dark:text-emerald-300 tabular-nums">
                {t("daysCount", { count: restoredPreview })}
              </span>
            </div>
          </div>

          <p className="text-xs text-neutral-300 leading-relaxed">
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
        <div className="rounded-xl border border-neutral-700 dark:border-white/10 bg-surface/70 dark:bg-white/5 p-3.5 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-300 font-medium">
              {t("costLabel")}
            </span>
            <span className="inline-flex items-center gap-1.5 font-extrabold text-amber-800 dark:text-gold tabular-nums">
              <CoinIcon size={14} withGlow={isGamified} />
              <span>
                {formattedCost} {currencyLabel}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-neutral-400">{t("currentBalanceLabel")}</span>
            <span className="inline-flex items-center gap-1 font-bold text-neutral-100 tabular-nums">
              <CoinIcon size={13} withGlow={isGamified} />
              <span>
                {formattedBalance} {currencyLabel}
              </span>
            </span>
          </div>

          {hasEnoughCoins && (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-neutral-700/70 dark:border-white/10">
              <span className="text-neutral-400">{t("balanceAfterLabel")}</span>
              <span className="inline-flex items-center gap-1 font-bold text-success-300 dark:text-emerald-400 tabular-nums">
                <CoinIcon size={13} withGlow={isGamified} />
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
        <div className="flex items-start gap-2 text-tiny text-neutral-400 leading-snug px-0.5">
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
            className="w-full sm:w-auto min-h-9 px-4 py-2 rounded-lg text-xs font-semibold text-neutral-300 hover:bg-surface-hover dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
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
              "w-full sm:w-auto min-h-9 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
              hasEnoughCoins && !isSubmitting
                ? "bg-gold hover:bg-gold-hover text-on-gold shadow-glow-gold-xs cursor-pointer"
                : "bg-neutral-700 text-neutral-300 dark:bg-white/10 dark:text-neutral-300 cursor-not-allowed opacity-85",
            )}
          >
            {isSubmitting ? (
              <>
                <Loader2
                  size={14}
                  className="animate-spin"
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
