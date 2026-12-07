"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

const ConfirmationModal = dynamic(
  () =>
    import("@/components/ui/ConfirmationModal").then(
      (mod) => mod.ConfirmationModal,
    ),
  { ssr: false },
);

export interface PendingFriendAction {
  type: "remove" | "block";
  displayName: string;
  username: string;
}

interface FriendActionConfirmationModalProps {
  pending: PendingFriendAction | null;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * Modal de confirmação compartilhado para remover ou bloquear um usuário
 * na aba de Amigos e na barra de ações de perfis públicos.
 */
export function FriendActionConfirmationModal({
  pending,
  onClose,
  onConfirm,
}: FriendActionConfirmationModalProps) {
  const t = useTranslations("showcase.friends");

  if (!pending) return null;

  const isBlock = pending.type === "block";

  return (
    <ConfirmationModal
      isOpen
      onClose={onClose}
      onConfirm={onConfirm}
      variant="danger"
      title={
        isBlock
          ? t("confirmBlockTitle", { username: pending.username })
          : t("confirmRemoveTitle", { name: pending.displayName })
      }
      description={
        isBlock
          ? t("confirmBlockDesc", { username: pending.username })
          : t("confirmRemoveDesc", { username: pending.username })
      }
      confirmText={isBlock ? t("blockBtn") : t("removeFriendBtn")}
      cancelText={t("confirmCancelBtn")}
    />
  );
}
