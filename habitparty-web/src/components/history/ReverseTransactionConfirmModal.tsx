"use client";

import { useTranslations } from "next-intl";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import type { AppLocale } from "@/i18n/config";
import type { TransactionHistoryResponseDTO } from "@/types/history";
import { formatCoins } from "@/utils/economy";
import {
  resolveLocalizedTransactionName,
  type TransactionMetadataLabels,
} from "@/utils/historyUtils";

interface ReverseTransactionConfirmModalProps {
  transaction: TransactionHistoryResponseDTO | null;
  isGamified: boolean;
  locale: AppLocale;
  isReversing: boolean;
  metadataLabels?: TransactionMetadataLabels;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ReverseTransactionConfirmModal({
  transaction,
  isGamified,
  locale,
  isReversing,
  metadataLabels,
  onClose,
  onConfirm,
}: ReverseTransactionConfirmModalProps) {
  const t = useTranslations("history.table");

  if (!transaction) return null;

  const name =
    resolveLocalizedTransactionName(
      transaction.name,
      transaction.transactionType || "TASK_COMPLETED",
      metadataLabels,
    ) || t("deleteModal.defaultItemName");
  const amount = formatCoins(
    Math.abs(transaction.goldAmount ?? transaction.priceSnapshot ?? 0),
    { locale },
  );
  const key =
    transaction.transactionType === "DEBT_PAID"
      ? isGamified
        ? "reverseModal.descriptionDebt"
        : "reverseModal.descriptionDebtProductivity"
      : transaction.transactionType === "REWARD_BOUGHT"
        ? isGamified
          ? "reverseModal.descriptionPurchase"
          : "reverseModal.descriptionPurchaseProductivity"
        : transaction.transactionType === "ITEM_DISCARDED"
          ? isGamified
            ? "reverseModal.descriptionDiscarded"
            : "reverseModal.descriptionDiscardedProductivity"
          : isGamified
            ? "reverseModal.descriptionConsumed"
            : "reverseModal.descriptionConsumedProductivity";

  return (
    <LazyConfirmationModal
      isOpen
      onClose={() => !isReversing && onClose()}
      onConfirm={onConfirm}
      title={t("reverseModal.title")}
      description={t.rich(key, {
        name,
        amount,
        bold: (chunks) => <strong>{chunks}</strong>,
      })}
      confirmText={
        isReversing
          ? t("reverseModal.reversing")
          : t("reverseModal.confirmText")
      }
      cancelText={t("reverseModal.cancelText")}
      variant="warning"
      isLoading={isReversing}
    />
  );
}
