"use client";

import {
  CheckCircle2,
  FlaskConical,
  Loader2,
  Play,
  TimerReset,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { recalculateFocusRewardsAction } from "@/actions/adminActions";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";
import type { FocusRewardRecalculationResponseDTO } from "@/types/admin";
import { cn } from "@/utils";

/**
 * Painel de manutenção administrativa segura (sempre exige simulação Dry-Run antes de gravar).
 */
export function AdminMaintenancePanel() {
  const tMaintenance = useTranslations("admin.maintenance");
  const t = useTranslations("admin.maintenance.focusRecalc");
  const tActions = useTranslations("admin.actions");
  const format = useFormatter();
  const router = useRouter();

  const [lastResult, setLastResult] =
    useState<FocusRewardRecalculationResponseDTO | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const [isPendingDryRun, startDryRunTransition] = useTransition();
  const [isPendingApply, startApplyTransition] = useTransition();
  const isBusy = isPendingDryRun || isPendingApply;

  const hasPendingChanges = Boolean(
    lastResult &&
      (lastResult.recordsTimestampSynced > 0 ||
        lastResult.recordsRewardUpgraded > 0 ||
        lastResult.usersAffected > 0 ||
        lastResult.totalXpAdded > 0 ||
        lastResult.totalCoinsAdded > 0),
  );

  const canApplyReal = Boolean(lastResult?.dryRun && hasPendingChanges);

  const handleDryRun = () => {
    if (isBusy) return;
    startDryRunTransition(async () => {
      try {
        const res = await recalculateFocusRewardsAction(true);
        if (!res.success) {
          toast.error(res.error || tActions("recalculateFocusFailed"));
          return;
        }
        setLastResult(res.data);
        toast.success(t("dryRunSuccessToast"));
      } catch {
        toast.error(tActions("recalculateFocusConnectionError"));
      }
    });
  };

  const handleConfirmApply = () => {
    if (isBusy) return;
    startApplyTransition(async () => {
      try {
        const res = await recalculateFocusRewardsAction(false);
        if (!res.success) {
          toast.error(res.error || tActions("recalculateFocusFailed"));
          return;
        }
        setIsConfirmOpen(false);
        setLastResult(res.data);
        toast.success(t("appliedSuccessToast"));
        router.refresh();
      } catch {
        toast.error(tActions("recalculateFocusConnectionError"));
      }
    });
  };

  const formattedXp = lastResult ? format.number(lastResult.totalXpAdded) : "0";
  const formattedCoins = lastResult
    ? format.number(lastResult.totalCoinsAdded)
    : "0";

  return (
    <section
      aria-labelledby="admin-maintenance-heading"
      className="flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1">
        <AppSectionHeader
          title={tMaintenance("title")}
          titleId="admin-maintenance-heading"
        />
        <p className="editorial-prose text-xs text-neutral-300">
          {tMaintenance("subtitle")}
        </p>
      </div>

      <div className="app-card rounded-2xl overflow-hidden">
        <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/12 dark:bg-gold/12 border border-amber-500/30 dark:border-gold/30 flex items-center justify-center text-gold-ink dark:text-gold shrink-0 mt-0.5">
              <TimerReset size={17} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-body-s font-bold text-neutral-50 leading-snug">
                {t("title")}
              </h3>
              <p className="editorial-prose text-xs text-neutral-300 mt-1 max-w-2xl">
                {t("description")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDryRun}
              disabled={isBusy}
              className={cn(
                canApplyReal ? APP_ACTION_SECONDARY : APP_ACTION_PRIMARY,
                "disabled:opacity-60",
              )}
            >
              {isPendingDryRun ? (
                <Loader2
                  size={14}
                  aria-hidden="true"
                  className="motion-safe:animate-spin"
                />
              ) : (
                <FlaskConical size={14} aria-hidden="true" />
              )}
              {isPendingDryRun ? t("runningDryRun") : t("dryRunButton")}
            </button>

            {canApplyReal && (
              <button
                type="button"
                onClick={() => setIsConfirmOpen(true)}
                disabled={isBusy}
                className={cn(APP_ACTION_PRIMARY, "disabled:opacity-60")}
              >
                <Play size={14} aria-hidden="true" />
                {t("applyButton")}
              </button>
            )}
          </div>
        </div>

        {lastResult && (
          <div className="border-t border-neutral-700/70 dark:border-white/[0.08]">
            <div className="px-4 sm:px-5 py-2.5 bg-surface/50 dark:bg-white/[0.02] border-b border-neutral-700/70 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-label-g font-semibold border",
                  lastResult.dryRun
                    ? "bg-amber-500/12 dark:bg-gold/12 text-gold-ink dark:text-gold border-amber-500/35 dark:border-gold/35"
                    : "bg-success-500/12 text-success-400 border-success-500/35",
                )}
              >
                {!lastResult.dryRun && (
                  <CheckCircle2 size={12} aria-hidden="true" />
                )}
                {lastResult.dryRun ? t("dryRunBadge") : t("appliedBadge")}
              </span>

              {!hasPendingChanges && (
                <span className="text-xs text-neutral-300">
                  {t("noChangesNotice")}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              <div className="p-3.5 sm:p-4 flex flex-col gap-1">
                <span className="metric-label">
                  {t("metrics.timestampsSynced")}
                </span>
                <span className="metric-value text-lg font-bold text-neutral-50">
                  {format.number(lastResult.recordsTimestampSynced)}
                </span>
              </div>

              <div className="p-3.5 sm:p-4 flex flex-col gap-1 border-l border-neutral-700/70 dark:border-white/[0.08]">
                <span className="metric-label">
                  {t("metrics.recordsUpgraded")}
                </span>
                <span className="metric-value text-lg font-bold text-neutral-50">
                  {format.number(lastResult.recordsRewardUpgraded)}
                </span>
              </div>

              <div className="p-3.5 sm:p-4 flex flex-col gap-1 border-t sm:border-t-0 sm:border-l border-neutral-700/70 dark:border-white/[0.08]">
                <span className="metric-label">
                  {t("metrics.usersAffected")}
                </span>
                <span className="metric-value text-lg font-bold text-neutral-50">
                  {format.number(lastResult.usersAffected)}
                </span>
              </div>

              <div className="p-3.5 sm:p-4 flex flex-col gap-1 border-t lg:border-t-0 border-l sm:border-l-0 lg:border-l border-neutral-700/70 dark:border-white/[0.08]">
                <span className="metric-label">{t("metrics.xpAdded")}</span>
                <span
                  className={cn(
                    "metric-value text-lg font-bold",
                    lastResult.totalXpAdded > 0
                      ? "text-info"
                      : "text-neutral-300",
                  )}
                >
                  {lastResult.totalXpAdded > 0 ? `+${formattedXp}` : "0"}
                </span>
              </div>

              <div className="p-3.5 sm:p-4 flex flex-col gap-1 border-t lg:border-t-0 sm:border-l border-neutral-700/70 dark:border-white/[0.08] col-span-2 sm:col-span-2 lg:col-span-1">
                <span className="metric-label">{t("metrics.coinsAdded")}</span>
                <span
                  className={cn(
                    "metric-value text-lg font-bold",
                    lastResult.totalCoinsAdded > 0
                      ? "text-gold-ink dark:text-gold"
                      : "text-neutral-300",
                  )}
                >
                  {lastResult.totalCoinsAdded > 0 ? `+${formattedCoins}` : "0"}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {lastResult && (
        <ConfirmationModal
          isOpen={isConfirmOpen}
          onClose={() => {
            if (!isPendingApply) setIsConfirmOpen(false);
          }}
          onConfirm={handleConfirmApply}
          isLoading={isPendingApply}
          variant="warning"
          title={t("confirmModal.title")}
          description={t("confirmModal.description", {
            records: format.number(lastResult.recordsRewardUpgraded),
            timestamps: format.number(lastResult.recordsTimestampSynced),
            users: format.number(lastResult.usersAffected),
            xp: formattedXp,
            coins: formattedCoins,
          })}
          confirmText={
            isPendingApply ? t("applying") : t("confirmModal.confirm")
          }
          cancelText={t("confirmModal.cancel")}
        />
      )}
    </section>
  );
}
