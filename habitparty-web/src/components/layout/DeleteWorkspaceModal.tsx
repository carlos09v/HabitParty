"use client";

import { useTranslations } from "next-intl";
import { ConfirmationModal } from "@/components/ui/ConfirmationModal";

interface DeleteWorkspaceModalProps {
  isOpen: boolean;
  workspaceName: string;
  isLoading?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteWorkspaceModal({
  isOpen,
  workspaceName,
  isLoading = false,
  onClose,
  onConfirm,
}: DeleteWorkspaceModalProps) {
  const t = useTranslations("workspace.deleteModal");

  return (
    <ConfirmationModal
      isOpen={isOpen}
      onClose={onClose}
      onConfirm={onConfirm}
      size="sm"
      variant="danger"
      isLoading={isLoading}
      title={
        <span className="text-danger-400 dark:text-rose-400">{t("title")}</span>
      }
      description={
        <>
          {t("descriptionPrefix")}{" "}
          <span className="font-bold text-neutral-100">
            &quot;{workspaceName}&quot;
          </span>
          {t("descriptionSuffix")}
        </>
      }
      confirmText={t("confirm")}
      cancelText={t("cancel")}
    />
  );
}
