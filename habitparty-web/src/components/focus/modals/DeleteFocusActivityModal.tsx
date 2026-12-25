"use client";

import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { getFocusActivityDeletionSummary } from "@/actions/focusActions";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";
import { PartialReversalWarningBox } from "@/components/ui/PartialReversalWarningBox";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type {
  FocusActivity,
  FocusActivityDeletionSummaryResponseDTO,
} from "@/types/focus";
import type { PartialReversalConfirmationData } from "@/types/task";
import { cn, formatCoins } from "@/utils";
import { getCurrentLevel } from "@/utils/levels";
import { evaluateClientPartialReversal } from "@/utils/partialReversal";

interface DeleteFocusActivityModalProps {
  activity: FocusActivity | null;
  isDeleting: boolean;
  deleteHistory: boolean;
  onDeleteHistoryChange: (checked: boolean) => void;
  onClose: () => void;
  onConfirm: (
    summary: FocusActivityDeletionSummaryResponseDTO | null,
    confirmPartialReversal?: boolean,
  ) => void;
  /** Conflito 409 retornado pelo servidor caso o saldo local estivesse defasado. */
  serverPartialReversal?: PartialReversalConfirmationData | null;
}

/**
 * Modal compartilhado de confirmação de exclusão de atividade de foco (/focus e /dashboard).
 * Exibe a prévia exata do XP e moedas acumulados pela atividade, trata erro com retry
 * e reforça a trava não-negativa (>= 0).
 */
export function DeleteFocusActivityModal({
  activity,
  isDeleting,
  deleteHistory,
  onDeleteHistoryChange,
  onClose,
  onConfirm,
  serverPartialReversal = null,
}: DeleteFocusActivityModalProps) {
  const t = useTranslations("focus.main.deleteModal");
  const tPartialReversal = useTranslations(
    "ui.confirmationModal.partialReversal",
  );
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const userTotalXp = useUserStore((s) => s.user?.totalXp ?? 0);
  const userCurrentCoins = useUserStore((s) => s.user?.currentCoins ?? 0);

  const [summary, setSummary] =
    useState<FocusActivityDeletionSummaryResponseDTO | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [summaryError, setSummaryError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);

  const activityId = activity?.id;

  useEffect(() => {
    if (!activityId) {
      setSummary(null);
      setSummaryError(false);
      setIsLoadingSummary(false);
      return;
    }

    let cancelled = false;
    setSummary(null);
    setSummaryError(false);
    setIsLoadingSummary(true);

    // retryToken dispara novo carregamento manual quando o usuário clica em "Tentar novamente"
    void retryToken;

    getFocusActivityDeletionSummary(activityId)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setSummary(res.data);
          setSummaryError(false);
        } else {
          setSummary(null);
          setSummaryError(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSummary(null);
          setSummaryError(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingSummary(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activityId, retryToken]);

  if (!activity) return null;

  const totalXp = summary?.totalXpEarned ?? 0;
  const totalCoins = summary?.totalCoinsEarned ?? 0;
  const totalRecordsCount = summary?.totalRecordsCount ?? 0;

  const minXpForLevel = getCurrentLevel(userTotalXp).minXpRequired;
  const actualXpLoss = Math.min(
    totalXp,
    Math.max(0, userTotalXp - minXpForLevel),
  );
  const actualCoinsLoss = Math.min(totalCoins, Math.max(0, userCurrentCoins));

  const xpUnit = isGamified ? t("xpLabel") : t("xpProductivityLabel");
  const goldUnit = isGamified ? t("goldLabel") : t("goldProductivityLabel");

  const localPartialReversal =
    deleteHistory && summary && totalRecordsCount > 0
      ? evaluateClientPartialReversal(totalXp, totalCoins, {
          totalXp: userTotalXp,
          currentCoins: userCurrentCoins,
        })
      : null;

  const activePartialReversal = deleteHistory
    ? (serverPartialReversal ?? localPartialReversal)
    : null;

  return (
    <ConfirmationModal
      isOpen={Boolean(activity)}
      size="md"
      onClose={() => {
        if (!isDeleting) onClose();
      }}
      onConfirm={() => onConfirm(summary, Boolean(activePartialReversal))}
      isLoading={isDeleting}
      confirmDisabled={isLoadingSummary || summaryError}
      title={t("title")}
      description={
        <div className="flex flex-col gap-3">
          <p>
            {t.rich("question", {
              name: activity.name,
              strong: (chunks) => (
                <strong className="text-neutral-100">{chunks}</strong>
              ),
            })}
          </p>

          {isLoadingSummary ? (
            <div className="flex items-center gap-2 rounded-xl border border-neutral-700/75 dark:border-white/12 bg-surface/60 px-3 py-2.5 text-xs text-neutral-400">
              <Loader2
                size={14}
                className="motion-safe:animate-spin shrink-0 text-primary dark:text-primary-light"
                aria-hidden="true"
              />
              <span>{t("summaryLoading")}</span>
            </div>
          ) : summaryError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300"
            >
              <span className="flex items-center gap-1.5 font-medium">
                <AlertTriangle
                  size={14}
                  className="shrink-0"
                  aria-hidden="true"
                />
                <span>{t("summaryError")}</span>
              </span>
              <button
                type="button"
                onClick={() => setRetryToken((prev) => prev + 1)}
                className="min-h-7 pointer-coarse:min-h-9 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 font-semibold text-rose-700 dark:text-rose-200 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <RefreshCw size={12} aria-hidden="true" />
                {t("summaryRetry")}
              </button>
            </div>
          ) : summary && totalRecordsCount > 0 ? (
            <div
              className={cn(
                "flex flex-col gap-2 rounded-xl border p-3 text-xs transition-colors",
                deleteHistory
                  ? "border-rose-500/40 bg-rose-500/10 text-neutral-200"
                  : "border-neutral-700/75 dark:border-white/12 bg-surface/60 text-neutral-300",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-1.5">
                  <Timer
                    size={13}
                    aria-hidden="true"
                    className={
                      deleteHistory
                        ? "text-rose-700 dark:text-rose-400"
                        : isGamified
                          ? "text-gold-ink dark:text-gold"
                          : "text-sky-700 dark:text-info"
                    }
                  />
                  <span>
                    {deleteHistory
                      ? t("summaryRevertWarning")
                      : t("summaryPreserveNote")}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-1 rounded-md bg-surface dark:bg-black/25 border border-neutral-700/75 dark:border-white/10 font-mono tabular-nums font-medium text-neutral-200">
                  {t("summarySessions", { count: totalRecordsCount })}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-1 rounded-md border font-mono tabular-nums font-semibold",
                    deleteHistory
                      ? "bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300"
                      : "bg-primary/10 border-primary/25 text-primary dark:text-primary-light",
                  )}
                >
                  {isGamified ? (
                    <Trophy size={12} aria-hidden="true" />
                  ) : (
                    <Zap size={12} aria-hidden="true" />
                  )}
                  {deleteHistory ? `-${totalXp}` : `+${totalXp}`} {xpUnit}
                  {deleteHistory && actualXpLoss < totalXp
                    ? ` (-${actualXpLoss})`
                    : ""}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-1 rounded-md border font-mono tabular-nums font-semibold",
                    deleteHistory
                      ? "bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300"
                      : isGamified
                        ? "bg-amber-500/12 border-amber-500/35 text-gold-ink dark:text-gold"
                        : "bg-sky-500/12 border-sky-600/35 text-sky-700 dark:text-info",
                  )}
                >
                  <CoinIcon size={12} />
                  {deleteHistory ? "-" : "+"}
                  {formatCoins(totalCoins, { locale })} {goldUnit}
                  {deleteHistory && actualCoinsLoss < totalCoins
                    ? ` (-${formatCoins(actualCoinsLoss, { locale })})`
                    : ""}
                </span>
              </div>

              {deleteHistory && !activePartialReversal && (
                <p className="text-label-g leading-relaxed text-neutral-400 flex items-start gap-1.5 pt-0.5">
                  <ShieldCheck
                    size={13}
                    aria-hidden="true"
                    className="text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5"
                  />
                  <span>
                    {isGamified
                      ? t("nonNegativeFloorNote")
                      : t("nonNegativeFloorNoteProductivity")}
                  </span>
                </p>
              )}
            </div>
          ) : null}

          {activePartialReversal && (
            <PartialReversalWarningBox
              details={activePartialReversal}
              showShortfallSummary
            />
          )}
        </div>
      }
      confirmText={
        activePartialReversal ? tPartialReversal("deleteAnyway") : t("confirm")
      }
      cancelText={t("cancel")}
      variant="danger"
      checkboxLabel={
        !isLoadingSummary && !summaryError && totalRecordsCount > 0
          ? t("deleteHistoryLabel")
          : undefined
      }
      checkboxHint={
        !isLoadingSummary && !summaryError && totalRecordsCount > 0
          ? isGamified
            ? t("deleteHistoryHint")
            : t("deleteHistoryHintProductivity")
          : undefined
      }
      checkboxChecked={deleteHistory}
      onCheckboxChange={onDeleteHistoryChange}
    />
  );
}
