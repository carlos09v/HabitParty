"use client";

import { AlertTriangle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { cn } from "@/utils";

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
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-sm"
      borderColor="border-neutral-700/80 dark:border-white/14"
      preventClose={isLoading}
      headerIcon={<AlertTriangle size={18} aria-hidden="true" />}
      headerIconClassName="size-10 rounded-xl bg-danger-500/12 border-danger-500/30 text-danger-400"
      title={
        <span className="text-danger-400 dark:text-rose-400">{t("title")}</span>
      }
    >
      <p className="text-body-s text-neutral-300 mb-6 leading-relaxed">
        {t("descriptionPrefix")}{" "}
        <span className="font-bold text-neutral-100">
          &quot;{workspaceName}&quot;
        </span>
        {t("descriptionSuffix")}
      </p>

      <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 pt-4 border-t border-neutral-700/70 dark:border-white/10">
        <button
          type="button"
          onClick={onClose}
          disabled={isLoading}
          className={cn(
            APP_ACTION_SECONDARY,
            "w-full sm:w-auto justify-center px-4 py-2",
          )}
        >
          {t("cancel")}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isLoading}
          className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-lg text-white text-xs font-bold transition-colors outline-hidden focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2
                size={14}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
              <span>{t("deleting")}</span>
            </>
          ) : (
            <span>{t("confirm")}</span>
          )}
        </button>
      </div>
    </BaseModal>
  );
}
