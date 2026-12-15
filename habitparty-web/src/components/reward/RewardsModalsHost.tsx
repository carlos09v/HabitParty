"use client";

import { CheckCircle2, LayoutTemplate } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { RewardStarterTemplate } from "@/components/reward/RewardsCatalogView";
import { BaseModal } from "@/components/ui/BaseModal";
import { ContextMenu, type ContextMenuItem } from "@/components/ui/ContextMenu";
import type { RewardPrefillDraft } from "@/hooks/useRewardCatalogActions";
import type { RewardQueueModalTarget } from "@/hooks/useRewardQueueModal";
import type { AppLocale } from "@/i18n/config";
import type {
  Reward,
  RewardGroupContext,
  RewardQueueItemDTO,
} from "@/types/reward";
import { formatCoins } from "@/utils";

const RewardFormModal = dynamic(
  () =>
    import("./RewardFormModal").then((mod) => ({
      default: mod.RewardFormModal,
    })),
  { ssr: false },
);

const RewardQueueModal = dynamic(
  () =>
    import("./RewardQueueModal").then((mod) => ({
      default: mod.RewardQueueModal,
    })),
  { ssr: false },
);

const DebtPartialPaymentModal = dynamic(
  () =>
    import("./DebtPartialPaymentModal").then((mod) => ({
      default: mod.DebtPartialPaymentModal,
    })),
  { ssr: false },
);

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then((mod) => ({
      default: mod.ConfirmationModal,
    })),
  { ssr: false },
);

export function preloadRewardModalChunks() {
  void import("./RewardFormModal");
}

interface RewardsModalsHostProps {
  locale: AppLocale;
  isGamified: boolean;
  rewards: Reward[];
  resolvedCoins: number;
  isCardLimitReached: boolean;
  isDebtLimitReached: boolean;
  isDeleting: boolean;
  contextMenu: {
    isOpen: boolean;
    position: { x: number; y: number };
  };
  closeContextMenu: () => void;
  contextMenuItems: ContextMenuItem[];
  isFormModalOpen: boolean;
  editingReward: Reward | null;
  editingGroup: (RewardGroupContext & { activeVariantId?: string }) | null;
  prefillDraft: RewardPrefillDraft | null;
  onRewardSuccess: (reward: Reward | Reward[]) => void;
  onRewardGroupSuccess: (sourceIds: string[], savedRewards: Reward[]) => void;
  onCloseFormModal: () => void;
  queueModalTarget: RewardQueueModalTarget | null;
  onCloseQueueModal: () => void;
  onOpenQueueModal: (reward: Reward, groupContext?: RewardGroupContext) => void;
  onQueueChanged: (rewardId: string, nextItems: RewardQueueItemDTO[]) => void;
  rewardToDelete: {
    reward: Reward;
    hasHistory?: boolean;
    isCheckingHistory?: boolean;
  } | null;
  deleteRewardHistory: boolean;
  setDeleteRewardHistory: (value: boolean) => void;
  onCloseDeleteReward: () => void;
  onConfirmDeleteReward: () => Promise<void> | void;
  groupToDelete:
    | (RewardGroupContext & {
        hasHistory?: boolean;
        isCheckingHistory?: boolean;
      })
    | null;
  deleteGroupHistory: boolean;
  setDeleteGroupHistory: (value: boolean) => void;
  onCloseDeleteGroup: () => void;
  onConfirmDeleteGroup: () => Promise<void> | void;
  pendingPurchaseWithDebtWarning: Reward | null;
  activeDebtsCount: number;
  activeDebtsTotal: number;
  activeDebtsTomorrowIncrease: number;
  affordableDebtTitle: string | null;
  cheapestAffordableDebt: Reward | null;
  onPayCheapestDebt: (debt: Reward) => Promise<boolean> | Promise<void>;
  onDismissDebtPurchaseWarning: () => void;
  onConfirmPurchaseDespiteDebts: () => Promise<boolean> | Promise<void>;
  isTemplatesModalOpen: boolean;
  onCloseTemplatesModal: () => void;
  starterTemplates: RewardStarterTemplate[];
  onSelectStarterTemplate: (draft: RewardPrefillDraft) => void;
  debtToPayPartial: Reward | null;
  isPayingPartial: boolean;
  onClosePartialPayment: () => void;
  onConfirmPartialPayment: (
    amount: number,
    options?: { payFull?: boolean; expectedMaxAmount?: number },
  ) => Promise<boolean>;
}

export function RewardsModalsHost({
  locale,
  isGamified,
  rewards,
  resolvedCoins,
  isCardLimitReached,
  isDebtLimitReached,
  isDeleting,
  contextMenu,
  closeContextMenu,
  contextMenuItems,
  isFormModalOpen,
  editingReward,
  editingGroup,
  prefillDraft,
  onRewardSuccess,
  onRewardGroupSuccess,
  onCloseFormModal,
  queueModalTarget,
  onCloseQueueModal,
  onOpenQueueModal,
  onQueueChanged,
  rewardToDelete,
  deleteRewardHistory,
  setDeleteRewardHistory,
  onCloseDeleteReward,
  onConfirmDeleteReward,
  groupToDelete,
  deleteGroupHistory,
  setDeleteGroupHistory,
  onCloseDeleteGroup,
  onConfirmDeleteGroup,
  pendingPurchaseWithDebtWarning,
  activeDebtsCount,
  activeDebtsTotal,
  activeDebtsTomorrowIncrease,
  affordableDebtTitle,
  cheapestAffordableDebt,
  onPayCheapestDebt,
  onDismissDebtPurchaseWarning,
  onConfirmPurchaseDespiteDebts,
  isTemplatesModalOpen,
  onCloseTemplatesModal,
  starterTemplates,
  onSelectStarterTemplate,
  debtToPayPartial,
  isPayingPartial,
  onClosePartialPayment,
  onConfirmPartialPayment,
}: RewardsModalsHostProps) {
  const t = useTranslations("rewards.container");

  return (
    <>
      <ContextMenu
        isOpen={contextMenu.isOpen}
        position={contextMenu.position}
        onClose={closeContextMenu}
        items={contextMenuItems}
      />

      {isFormModalOpen && (
        <RewardFormModal
          isOpen={isFormModalOpen}
          rewardToEdit={editingReward}
          groupToEdit={editingGroup}
          prefillDraft={prefillDraft}
          existingRewards={rewards}
          restrictToDebtOnly={
            isCardLimitReached &&
            !editingReward &&
            !editingGroup &&
            prefillDraft?.category === "Dívida"
          }
          isDebtLimitReached={isDebtLimitReached}
          onSuccess={onRewardSuccess}
          onGroupSuccess={onRewardGroupSuccess}
          onOpenQueue={
            editingReward || editingGroup
              ? () => {
                  const target = editingReward ?? editingGroup?.variants[0];
                  const grp = editingGroup ?? undefined;
                  const targetRewardType = target?.type;
                  if (
                    targetRewardType === "MysteryBox" ||
                    targetRewardType === "MISTERY_BOX"
                  ) {
                    return;
                  }
                  onCloseFormModal();
                  if (target) {
                    onOpenQueueModal(target, grp);
                  }
                }
              : undefined
          }
          onClose={onCloseFormModal}
        />
      )}

      {queueModalTarget && (
        <RewardQueueModal
          isOpen={Boolean(queueModalTarget)}
          onClose={onCloseQueueModal}
          rewardId={queueModalTarget.rewardId}
          rewardTitle={queueModalTarget.title}
          supportsTrackTime={queueModalTarget.supportsTrackTime}
          initialItems={queueModalTarget.initialItems}
          onQueueChanged={onQueueChanged}
        />
      )}

      {rewardToDelete && (
        <ConfirmationModal
          isOpen={Boolean(rewardToDelete)}
          title={t("deleteModal.title")}
          description={
            <div className="flex flex-col gap-1.5">
              <span>
                {t.rich("deleteModal.description", {
                  title: rewardToDelete.reward.title,
                  bold: (chunks) => (
                    <strong className="text-neutral-100">{chunks}</strong>
                  ),
                })}
              </span>
              {rewardToDelete.isCheckingHistory && (
                <span className="text-tiny text-neutral-400">
                  {t("deleteModal.checkingHistory")}
                </span>
              )}
            </div>
          }
          confirmText={t("deleteModal.confirmText")}
          cancelText={t("deleteModal.cancelText")}
          variant="danger"
          isLoading={isDeleting}
          confirmDisabled={Boolean(rewardToDelete.isCheckingHistory)}
          checkboxLabel={
            rewardToDelete.hasHistory
              ? t("deleteModal.deleteHistoryLabel")
              : undefined
          }
          checkboxHint={
            rewardToDelete.hasHistory
              ? t(
                  isGamified
                    ? "deleteModal.deleteHistoryHint"
                    : "deleteModal.deleteHistoryHintProductivity",
                )
              : undefined
          }
          checkboxChecked={deleteRewardHistory}
          onCheckboxChange={setDeleteRewardHistory}
          onClose={() => !isDeleting && onCloseDeleteReward()}
          onConfirm={onConfirmDeleteReward}
        />
      )}

      {groupToDelete && (
        <ConfirmationModal
          isOpen={Boolean(groupToDelete)}
          title={t("deleteGroupModal.title")}
          description={
            <div className="flex flex-col gap-1.5">
              <span>
                {t.rich("deleteGroupModal.description", {
                  title: groupToDelete.displayTitle,
                  count: groupToDelete.variants.length,
                  bold: (chunks) => (
                    <strong className="text-neutral-100">{chunks}</strong>
                  ),
                })}
              </span>
              {groupToDelete.isCheckingHistory && (
                <span className="text-tiny text-neutral-400">
                  {t("deleteModal.checkingHistory")}
                </span>
              )}
            </div>
          }
          confirmText={t("deleteGroupModal.confirmText")}
          cancelText={t("deleteGroupModal.cancelText")}
          variant="danger"
          isLoading={isDeleting}
          confirmDisabled={Boolean(groupToDelete.isCheckingHistory)}
          checkboxLabel={
            groupToDelete.hasHistory
              ? t("deleteModal.deleteHistoryLabel")
              : undefined
          }
          checkboxHint={
            groupToDelete.hasHistory
              ? t(
                  isGamified
                    ? "deleteModal.deleteHistoryHint"
                    : "deleteModal.deleteHistoryHintProductivity",
                )
              : undefined
          }
          checkboxChecked={deleteGroupHistory}
          onCheckboxChange={setDeleteGroupHistory}
          onClose={() => !isDeleting && onCloseDeleteGroup()}
          onConfirm={onConfirmDeleteGroup}
        />
      )}

      {pendingPurchaseWithDebtWarning && (
        <ConfirmationModal
          isOpen={Boolean(pendingPurchaseWithDebtWarning)}
          title={t("debtPriorityModal.title")}
          description={
            <div className="flex flex-col gap-2">
              <p>
                {t.rich(
                  isGamified
                    ? "debtPriorityModal.description"
                    : "debtPriorityModal.descriptionProductivity",
                  {
                    count: activeDebtsCount,
                    total: formatCoins(activeDebtsTotal, { locale }),
                    rewardTitle: pendingPurchaseWithDebtWarning.title,
                    bold: (chunks) => (
                      <strong className="text-neutral-100">{chunks}</strong>
                    ),
                  },
                )}
              </p>
              {activeDebtsTomorrowIncrease > 0 && (
                <p className="font-mono text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5 tabular-nums">
                  {t(
                    isGamified
                      ? "debtPriorityModal.tomorrowIncreaseAlert"
                      : "debtPriorityModal.tomorrowIncreaseAlertProductivity",
                    {
                      amount: formatCoins(activeDebtsTomorrowIncrease, {
                        locale,
                      }),
                    },
                  )}
                </p>
              )}
              {affordableDebtTitle && cheapestAffordableDebt && (
                <div className="flex flex-col gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2">
                  <p className="text-xs text-amber-800 dark:text-amber-300">
                    {t.rich(
                      isGamified
                        ? "debtPriorityModal.canPayNowHint"
                        : "debtPriorityModal.canPayNowHintProductivity",
                      {
                        debtTitle: affordableDebtTitle,
                        bold: (chunks) => (
                          <strong className="text-neutral-100">{chunks}</strong>
                        ),
                      },
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      void onPayCheapestDebt(cheapestAffordableDebt);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 self-start px-3 py-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 text-success-300 dark:text-emerald-300 hover:bg-emerald-500/25 text-xs font-bold transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <CheckCircle2
                      size={13}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {t("debtPriorityModal.payCheapestNowButton", {
                        title: cheapestAffordableDebt.title,
                        amount: formatCoins(cheapestAffordableDebt.price, {
                          locale,
                        }),
                      })}
                    </span>
                  </button>
                </div>
              )}
            </div>
          }
          confirmText={
            isGamified
              ? t("debtPriorityModal.confirmText")
              : t("debtPriorityModal.confirmTextProductivity")
          }
          cancelText={t("debtPriorityModal.cancelText")}
          variant="warning"
          onClose={onDismissDebtPurchaseWarning}
          onConfirm={() => {
            void onConfirmPurchaseDespiteDebts();
          }}
        />
      )}

      {isTemplatesModalOpen && (
        <BaseModal
          isOpen={isTemplatesModalOpen}
          onClose={onCloseTemplatesModal}
          title={t("quickLinks.templatesModalTitle")}
          description={t("quickLinks.templatesModalDescription")}
          headerIcon={<LayoutTemplate size={18} />}
          headerIconVariant="plain"
          maxWidth="max-w-md"
        >
          <div className="flex flex-col gap-2 pt-1">
            {starterTemplates.map((tpl) => {
              const TplIcon = tpl.icon;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onCloseTemplatesModal();
                    onSelectStarterTemplate(tpl.draft);
                  }}
                  className="app-card flex items-center justify-between gap-3 w-full px-3.5 py-3 rounded-xl hover:bg-card-hover dark:hover:bg-surface/80 hover:border-primary/45 dark:hover:border-primary-light/45 text-left transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="inline-flex items-center justify-center size-9 rounded-lg bg-surface dark:bg-white/[0.06] border border-neutral-700/75 dark:border-white/12 text-primary dark:text-primary-light shrink-0"
                      aria-hidden="true"
                    >
                      <TplIcon size={17} />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="text-sm font-semibold text-neutral-50 truncate">
                        {tpl.label}
                      </span>
                      <span className="font-mono text-xs text-neutral-400 tabular-nums">
                        {tpl.meta}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </BaseModal>
      )}

      {debtToPayPartial && (
        <DebtPartialPaymentModal
          isOpen={Boolean(debtToPayPartial)}
          reward={debtToPayPartial}
          currentCoins={resolvedCoins}
          isGamified={isGamified}
          isSubmitting={isPayingPartial}
          onClose={onClosePartialPayment}
          onConfirm={onConfirmPartialPayment}
        />
      )}
    </>
  );
}
