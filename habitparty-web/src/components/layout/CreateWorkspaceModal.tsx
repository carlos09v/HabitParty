"use client";

import { Check, FolderKanban, Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { Input } from "@/components/ui/Input";
import { cn } from "@/utils";

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
  initialName?: string;
  isEdit?: boolean;
  isLoading?: boolean;
}

const MAX_WORKSPACE_NAME_LENGTH = 25;

export function CreateWorkspaceModal({
  isOpen,
  onClose,
  onSubmit,
  initialName = "",
  isEdit = false,
  isLoading = false,
}: CreateWorkspaceModalProps) {
  const t = useTranslations("workspace.createModal");
  const inputId = useId();
  const [workspaceName, setWorkspaceName] = useState(initialName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setWorkspaceName(initialName);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  }, [isOpen, initialName]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (workspaceName.trim()) {
      onSubmit(workspaceName.trim());
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      headerIcon={<FolderKanban size={18} />}
      headerIconVariant="plain"
      headerIconClassName="text-primary dark:text-primary-light"
      title={isEdit ? t("editTitle") : t("newTitle")}
      description={isEdit ? t("editDesc") : t("newDesc")}
      maxWidth="max-w-sm"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-1">
        <Input
          ref={inputRef}
          id={inputId}
          type="text"
          compact
          value={workspaceName}
          onChange={(e) =>
            setWorkspaceName(e.target.value.slice(0, MAX_WORKSPACE_NAME_LENGTH))
          }
          placeholder={t("placeholder")}
          disabled={isLoading}
          required
          maxLength={MAX_WORKSPACE_NAME_LENGTH}
          label={
            <>
              {t("nameLabel")}{" "}
              <span className="text-gold-ink dark:text-gold">*</span>
            </>
          }
          labelAction={
            <span
              className={cn(
                "text-tiny font-mono tabular-nums transition-colors",
                workspaceName.length >= MAX_WORKSPACE_NAME_LENGTH
                  ? "text-gold-ink dark:text-gold font-semibold"
                  : "text-neutral-400",
              )}
            >
              {workspaceName.length}/{MAX_WORKSPACE_NAME_LENGTH}
            </span>
          }
        />

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-3.5 border-t border-neutral-700/70 dark:border-white/10 mt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto justify-center px-4 py-2",
            )}
          >
            <X size={14} aria-hidden="true" />
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={!workspaceName.trim() || isLoading}
            className={cn(
              APP_ACTION_PRIMARY,
              "w-full sm:w-auto justify-center px-5 py-2",
            )}
          >
            {isLoading ? (
              <Loader2
                size={15}
                className="motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Check size={15} aria-hidden="true" />
            )}
            <span>{isEdit ? t("saveChanges") : t("createSubmit")}</span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
