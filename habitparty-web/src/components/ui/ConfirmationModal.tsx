"use client";

import { AlertTriangle, Check, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useState } from "react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { cn } from "@/utils";
import { BaseModal } from "./BaseModal";

type ConfirmationVariant = "danger" | "warning" | "default";

const VARIANT_CONFIG: Record<
  ConfirmationVariant,
  {
    borderColor: string;
    iconBoxClass: string;
    consequenceClass: string;
    confirmBtnClass: string;
    defaultIcon: ReactNode;
  }
> = {
  danger: {
    borderColor: "border-neutral-700/80 dark:border-white/14",
    iconBoxClass:
      "bg-danger-500/12 border-danger-500/30 text-danger-400 dark:bg-danger-500/14 dark:border-danger-400/30",
    consequenceClass:
      "border-danger-500/25 bg-danger-500/8 text-neutral-200 dark:border-danger-400/25 dark:bg-danger-500/10",
    confirmBtnClass:
      "bg-red-600 hover:bg-red-700 active:bg-red-800 text-white focus-visible:ring-red-500",
    defaultIcon: <AlertTriangle size={18} aria-hidden="true" />,
  },
  warning: {
    borderColor: "border-neutral-700/80 dark:border-white/14",
    iconBoxClass:
      "bg-warning-500/12 border-warning-500/35 text-warning-400 dark:bg-warning-400/14 dark:border-warning-400/30",
    consequenceClass:
      "border-warning-500/30 bg-warning-500/8 text-neutral-200 dark:border-warning-400/25 dark:bg-warning-400/10",
    confirmBtnClass:
      "bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-on-gold focus-visible:ring-amber-500",
    defaultIcon: <AlertTriangle size={18} aria-hidden="true" />,
  },
  default: {
    borderColor: "border-neutral-700/80 dark:border-white/14",
    iconBoxClass:
      "bg-primary/12 border-primary/30 text-primary dark:bg-primary/18 dark:border-primary-light/35 dark:text-primary-light",
    consequenceClass:
      "border-primary/25 bg-primary/8 text-neutral-200 dark:border-primary-light/25 dark:bg-primary/12",
    confirmBtnClass:
      "bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold focus-visible:ring-focus-ring",
    defaultIcon: <CheckCircle2 size={18} aria-hidden="true" />,
  },
};

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  /** Subtítulo opcional exibido no cabeçalho abaixo do título. */
  subtitle?: ReactNode;
  description: ReactNode;
  /** Bloco opcional de impacto/consequência exibido em destaque sutil abaixo da descrição. */
  consequence?: ReactNode;
  /** Ícone opcional para o cabeçalho (substitui o ícone padrão da variante). */
  icon?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmationVariant;
  size?: "sm" | "md";
  isLoading?: boolean;
  /** Desabilita botões e bloqueia fechamento sem exibir spinner no botão de confirmação (ex.: outra ação alternativa em andamento). */
  disableActions?: boolean;
  confirmDisabled?: boolean;
  /** Checkbox opcional exibido abaixo da descrição (ex.: "Excluir também do Histórico"). */
  checkboxLabel?: ReactNode;
  /** Texto auxiliar exibido abaixo do rótulo do checkbox. */
  checkboxHint?: ReactNode;
  checkboxChecked?: boolean;
  onCheckboxChange?: (checked: boolean) => void;
  /** Quando informado, exige digitação exata (case-insensitive) para habilitar confirmação destrutiva. */
  confirmInputValue?: string;
  confirmInputLabel?: ReactNode;
  confirmInputPlaceholder?: string;
  /** Classes adicionais no `<dialog>` externo (ex.: `zen-dimmed-dark` sobre Modo Zen escurecido). */
  containerClassName?: string;
}

export function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  subtitle,
  description,
  consequence,
  icon,
  confirmText,
  cancelText,
  variant = "danger",
  size = "md",
  isLoading = false,
  disableActions = false,
  confirmDisabled = false,
  checkboxLabel,
  checkboxHint,
  checkboxChecked = false,
  onCheckboxChange,
  confirmInputValue,
  confirmInputLabel,
  confirmInputPlaceholder,
  containerClassName,
}: ConfirmationModalProps) {
  const t = useTranslations("ui.confirmationModal");
  const checkboxId = useId();
  const confirmInputId = useId();
  const [typedConfirmation, setTypedConfirmation] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setTypedConfirmation("");
    }
  }, [isOpen]);

  const showCheckbox = Boolean(checkboxLabel && onCheckboxChange);
  const requiresTypedConfirmation = Boolean(
    confirmInputValue && confirmInputValue.trim().length > 0,
  );
  const isTypedConfirmationValid =
    !requiresTypedConfirmation ||
    typedConfirmation.trim().toLowerCase() ===
      (confirmInputValue ?? "").trim().toLowerCase();

  const resolvedConfirmText = confirmText ?? t("confirm");
  const resolvedCancelText = cancelText ?? t("cancel");
  const isDanger = variant === "danger";
  const isWarning = variant === "warning";
  const variantStyle = VARIANT_CONFIG[variant];

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth={size === "sm" ? "max-w-sm" : "max-w-md"}
      borderColor={variantStyle.borderColor}
      containerClassName={containerClassName}
      preventClose={isLoading || disableActions}
      headerIcon={icon ?? variantStyle.defaultIcon}
      headerIconClassName={cn("size-10 rounded-xl", variantStyle.iconBoxClass)}
      title={<span className="text-neutral-50 tracking-tight">{title}</span>}
      description={subtitle}
    >
      <div className="flex flex-col gap-4 pt-3 border-t border-neutral-700/65 dark:border-white/10">
        <div className="text-body-s text-neutral-300 leading-relaxed [&_strong]:font-semibold [&_strong]:text-neutral-100">
          {description}
        </div>

        {consequence && (
          <div
            className={cn(
              "rounded-xl border px-3 py-2.5 text-xs leading-relaxed",
              variantStyle.consequenceClass,
            )}
          >
            {consequence}
          </div>
        )}

        {showCheckbox && (
          <label
            htmlFor={checkboxId}
            className="flex items-start gap-2.5 p-3 rounded-xl border border-neutral-700/75 dark:border-white/12 bg-surface/65 dark:bg-white/4 cursor-pointer hover:bg-surface-hover dark:hover:bg-white/8 transition-colors has-disabled:cursor-not-allowed has-disabled:opacity-60"
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={checkboxChecked}
              onChange={(e) => onCheckboxChange?.(e.target.checked)}
              disabled={isLoading}
              className={cn(
                "checkbox-custom mt-0.5",
                isDanger && "checkbox-custom-danger",
              )}
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-neutral-200">
                {checkboxLabel}
              </span>
              {checkboxHint && (
                <span className="text-label-g text-neutral-400 leading-snug">
                  {checkboxHint}
                </span>
              )}
            </span>
          </label>
        )}

        {requiresTypedConfirmation && (
          <div className="flex flex-col gap-1.5">
            {confirmInputLabel && (
              <label
                htmlFor={confirmInputId}
                className="text-xs font-semibold text-neutral-200 leading-snug"
              >
                {confirmInputLabel}
              </label>
            )}
            <div className="relative flex items-center">
              <input
                id={confirmInputId}
                type="text"
                value={typedConfirmation}
                onChange={(e) => setTypedConfirmation(e.target.value)}
                placeholder={confirmInputPlaceholder ?? confirmInputValue}
                disabled={isLoading}
                autoComplete="off"
                spellCheck={false}
                className={cn(
                  "w-full rounded-lg border bg-card dark:bg-surface px-3 py-2 pr-9 text-base sm:text-sm text-neutral-50 placeholder:text-neutral-400 transition-colors focus-visible:outline-hidden focus-visible:ring-2 disabled:opacity-60",
                  isTypedConfirmationValid
                    ? "border-success-500/70 focus-visible:border-success-500 focus-visible:ring-success-500/20"
                    : "border-neutral-600/80 dark:border-white/18 focus-visible:border-danger-500 focus-visible:ring-danger-500/20",
                )}
              />
              {isTypedConfirmationValid && (
                <Check
                  size={15}
                  className="absolute right-3 text-success-400 pointer-events-none"
                  aria-hidden="true"
                />
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 pt-4 border-t border-neutral-700/65 dark:border-white/10">
          <button
            type="button"
            // biome-ignore lint/a11y/noAutofocus: Dialog destrutivo ou de alerta deve focar a ação segura (Cancelar) por padrão
            autoFocus={isDanger || isWarning}
            onClick={onClose}
            disabled={isLoading || disableActions}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto justify-center px-4 py-2 text-xs",
            )}
          >
            {resolvedCancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={
              isLoading ||
              disableActions ||
              confirmDisabled ||
              !isTypedConfirmationValid
            }
            className={cn(
              "w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors duration-150 cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-background",
              variantStyle.confirmBtnClass,
            )}
          >
            {isLoading ? (
              <>
                <Loader2
                  size={14}
                  className="motion-safe:animate-spin"
                  aria-hidden="true"
                />
                <span>{t("processing")}</span>
              </>
            ) : (
              <span>{resolvedConfirmText}</span>
            )}
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
