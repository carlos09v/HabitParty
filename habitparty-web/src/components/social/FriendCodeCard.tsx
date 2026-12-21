"use client";

import { Check, Copy, RefreshCw } from "lucide-react";
import { type ReactNode, useState } from "react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import { useFriendCodeActions } from "@/hooks/useFriendCodeActions";
import { cn } from "@/utils/cn";

interface FriendCodeCardProps {
  friendCode: string;
  title: ReactNode;
  description: ReactNode;
  copyLabel: string;
  regenerateLabel: string;
  regeneratingLabel?: string;
  confirmRegenerate?: {
    title: string;
    description: string;
    confirmLabel: string;
    cancelLabel: string;
  };
  messages: {
    copied: string;
    copyError: string;
    regenerated: string;
    regenerateError: string;
  };
  onRegenerated?: (nextCode: string) => void;
  leadingIcon?: ReactNode;
  titleBadge?: ReactNode;
  extraActions?: ReactNode;
  variant?: "embedded" | "card";
}

/**
 * Cartão compartilhado de exibição, cópia e regeneração do Código de Amigo
 * reutilizado entre Privacidade (Settings) e Rede de Amigos (Profile).
 */
export function FriendCodeCard({
  friendCode,
  title,
  description,
  copyLabel,
  regenerateLabel,
  regeneratingLabel,
  confirmRegenerate,
  messages,
  onRegenerated,
  leadingIcon,
  titleBadge,
  extraActions,
  variant = "embedded",
}: FriendCodeCardProps) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const { copiedCode, isRegenerating, handleCopyCode, handleRegenerateCode } =
    useFriendCodeActions({
      friendCode,
      messages,
      onRegenerated,
    });

  const handleRegenerateClick = () => {
    if (confirmRegenerate) {
      setIsConfirmOpen(true);
    } else {
      handleRegenerateCode();
    }
  };

  const isCard = variant === "card";

  const textBlock = (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-2">
        {isCard ? (
          <h2 className="text-subtitle-s font-bold text-neutral-50">{title}</h2>
        ) : (
          <h3 className="text-body-s font-bold text-neutral-100">{title}</h3>
        )}
        {titleBadge}
      </div>
      <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
        {description}
      </p>
    </div>
  );

  return (
    <section
      className={cn(
        "@container flex flex-col justify-between gap-4",
        isCard
          ? "app-card rounded-2xl p-5 @3xl:flex-row @3xl:items-center"
          : "rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.03] p-4 @2xl:flex-row @2xl:items-center",
      )}
    >
      {leadingIcon ? (
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {leadingIcon}
          {textBlock}
        </div>
      ) : (
        textBlock
      )}

      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <code
          className={cn(
            "bg-background border border-neutral-700/80 dark:border-white/14 font-mono font-semibold tabular-nums tracking-wider text-gold-ink dark:text-gold select-all",
            isCard
              ? "px-3.5 py-2 rounded-xl text-sm"
              : "px-3 py-1.5 rounded-lg text-sm",
          )}
        >
          {friendCode || "HP-......"}
        </code>

        <button
          type="button"
          onClick={handleCopyCode}
          disabled={!friendCode}
          className={cn(APP_ACTION_SECONDARY, isCard && "py-2 rounded-xl")}
        >
          {copiedCode ? (
            <Check
              size={14}
              className="text-success-300 dark:text-emerald-400 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <Copy size={14} className="shrink-0" aria-hidden="true" />
          )}
          <span>{copyLabel}</span>
        </button>

        <button
          type="button"
          onClick={handleRegenerateClick}
          disabled={isRegenerating}
          className={cn(
            APP_ACTION_SECONDARY,
            isCard && "py-2 rounded-xl",
            "border-amber-500/40 dark:border-amber-400/35 text-gold-ink dark:text-amber-300 hover:border-amber-600 dark:hover:border-amber-400/60 hover:text-gold-ink dark:hover:text-amber-200",
          )}
        >
          <RefreshCw
            size={14}
            className={cn(
              "shrink-0",
              isRegenerating && "motion-safe:animate-spin",
            )}
            aria-hidden="true"
          />
          <span>
            {isRegenerating && regeneratingLabel
              ? regeneratingLabel
              : regenerateLabel}
          </span>
        </button>

        {extraActions}
      </div>

      {confirmRegenerate && isConfirmOpen && (
        <LazyConfirmationModal
          isOpen={isConfirmOpen}
          onClose={() => {
            if (!isRegenerating) {
              setIsConfirmOpen(false);
            }
          }}
          onConfirm={() => {
            handleRegenerateCode(() => setIsConfirmOpen(false));
          }}
          title={confirmRegenerate.title}
          description={confirmRegenerate.description}
          confirmText={confirmRegenerate.confirmLabel}
          cancelText={confirmRegenerate.cancelLabel}
          variant="warning"
          isLoading={isRegenerating}
        />
      )}
    </section>
  );
}
