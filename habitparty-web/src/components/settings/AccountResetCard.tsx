"use client";

import { Eraser, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { resetUserAccountAction } from "@/actions/userActions";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import type { AccountResetScope } from "@/types/user";
import { clearClientAccountState } from "@/utils/clientAccountCleanup";

export function AccountResetCard() {
  const t = useTranslations("settings.accountReset");
  const router = useRouter();
  const [pendingScope, setPendingScope] = useState<AccountResetScope | null>(
    null,
  );
  const [deleteHistory, setDeleteHistory] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleConfirmReset = () => {
    if (!pendingScope || isPending) return;
    const scope = pendingScope;
    const shouldDeleteHistory = scope === "COMPLETE" ? true : deleteHistory;

    startTransition(async () => {
      try {
        const res = await resetUserAccountAction(scope, shouldDeleteHistory);
        if (!res.success) {
          toast.error(res.error || t("errorToast"));
          return;
        }
        if (!res.data) {
          toast.error(t("errorToast"));
          return;
        }

        clearClientAccountState({
          kind: "reset",
          resetUser: res.data,
          resetWorkspacesAndFocus: scope === "COMPLETE",
        });

        toast.success(
          scope === "COMPLETE"
            ? t("completeSuccessToast")
            : t("metricsSuccessToast"),
        );
        setPendingScope(null);
        setDeleteHistory(false);

        if (scope === "COMPLETE") {
          router.replace("/firstStep");
        }
      } catch {
        toast.error(t("errorToast"));
      }
    });
  };

  const isCompleteScope = pendingScope === "COMPLETE";
  const completeConfirmKeyword = t("completeConfirmKeyword");

  return (
    <>
      <div className="flex flex-col gap-3">
        {/* Opção 1: Reset de Métricas e Gamificação */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-neutral-700/75 dark:border-amber-400/30 bg-surface/55 dark:bg-white/[0.025] p-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-body-m font-bold text-neutral-50">
                {t("metricsTitle")}
              </h3>
              <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-label-g font-semibold text-gold-ink dark:text-amber-300">
                {t("metricsBadge")}
              </span>
            </div>
            <p className="text-body-s text-neutral-300 leading-relaxed">
              {t("metricsDesc")}
            </p>
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setDeleteHistory(false);
              setPendingScope("METRICS");
            }}
            className="w-full sm:w-auto justify-center rounded-xl border border-neutral-600/80 bg-card text-neutral-100 hover:border-amber-500/60 hover:bg-amber-500/12 hover:text-gold-ink dark:border-amber-500/45 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-400 dark:hover:text-on-gold transition-colors font-semibold cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 shrink-0 flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <RotateCcw size={16} aria-hidden="true" />
            {t("metricsButton")}
          </button>
        </div>

        {/* Opção 2: Reset Completo sem excluir a conta */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-danger-500/35 dark:border-danger-400/30 bg-surface/55 dark:bg-white/[0.025] p-4">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-body-m font-bold text-neutral-50">
                {t("completeTitle")}
              </h3>
              <span className="inline-flex items-center rounded-md border border-danger-500/30 bg-danger-500/12 px-2 py-0.5 text-label-g font-semibold text-danger-500 dark:text-rose-300">
                {t("completeBadge")}
              </span>
            </div>
            <p className="text-body-s text-neutral-300 leading-relaxed">
              {t("completeDesc")}
            </p>
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() => setPendingScope("COMPLETE")}
            className="w-full sm:w-auto justify-center rounded-xl border border-danger-500/35 bg-danger-500/10 text-danger-500 hover:bg-danger-500 hover:text-white dark:border-danger-400/45 dark:bg-danger-500/15 dark:text-rose-300 transition-colors font-semibold cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-60 shrink-0 flex items-center gap-2 px-4 py-2.5 text-sm"
          >
            <Eraser size={16} aria-hidden="true" />
            {t("completeButton")}
          </button>
        </div>
      </div>

      {pendingScope !== null && (
        <LazyConfirmationModal
          isOpen
          onClose={() => {
            if (!isPending) {
              setPendingScope(null);
              setDeleteHistory(false);
            }
          }}
          onConfirm={handleConfirmReset}
          title={
            isCompleteScope ? t("completeModalTitle") : t("metricsModalTitle")
          }
          description={
            isCompleteScope ? t("completeModalDesc") : t("metricsModalDesc")
          }
          confirmText={
            isCompleteScope
              ? t("completeModalConfirm")
              : t("metricsModalConfirm")
          }
          cancelText={t("modalCancel")}
          variant={isCompleteScope ? "danger" : "warning"}
          isLoading={isPending}
          checkboxLabel={isCompleteScope ? undefined : t("deleteHistoryLabel")}
          checkboxHint={isCompleteScope ? undefined : t("deleteHistoryHint")}
          checkboxChecked={isCompleteScope ? undefined : deleteHistory}
          onCheckboxChange={isCompleteScope ? undefined : setDeleteHistory}
          confirmInputValue={
            isCompleteScope ? completeConfirmKeyword : undefined
          }
          confirmInputLabel={
            isCompleteScope
              ? t("completeConfirmInputLabel", {
                  keyword: completeConfirmKeyword,
                })
              : undefined
          }
          confirmInputPlaceholder={
            isCompleteScope ? completeConfirmKeyword : undefined
          }
        />
      )}
    </>
  );
}
