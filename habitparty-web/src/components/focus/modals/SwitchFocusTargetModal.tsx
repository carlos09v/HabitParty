"use client";

import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Timer,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { BaseModal } from "@/components/ui/BaseModal";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { cn } from "@/utils";
import {
  canCompleteFocusSession,
  formatDurationMinSec,
} from "@/utils/focusFormatters";

/**
 * Folha isolada para o tempo decorrido na comparação de sessão (evita 1Hz no modal inteiro).
 */
function SwitchTargetElapsedBadge({ isGamified }: { isGamified: boolean }) {
  const t = useTranslations("focus.switchTargetModal");
  const elapsedSeconds = useFocusTimerStore((s) => s.elapsedSeconds);
  return (
    <span
      className={cn(
        "flex items-center gap-1 text-label-g font-mono tabular-nums font-semibold mt-0.5",
        isGamified
          ? "text-gold-ink dark:text-gold"
          : "text-sky-700 dark:text-info",
      )}
    >
      <Timer size={12} aria-hidden="true" />
      {t("elapsed", { time: formatDurationMinSec(elapsedSeconds) })}
    </span>
  );
}

/**
 * Folha isolada para o texto com tempo na opção de transferência direta.
 */
function SwitchTargetTransferDescription({
  newTargetName,
}: {
  newTargetName: string;
}) {
  const t = useTranslations("focus.switchTargetModal");
  const elapsedSeconds = useFocusTimerStore((s) => s.elapsedSeconds);
  return (
    <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
      {t.rich("transferDescription", {
        time: formatDurationMinSec(elapsedSeconds),
        target: newTargetName,
        gold: (chunks) => (
          <strong className="text-gold-ink dark:text-gold font-semibold">
            {chunks}
          </strong>
        ),
        strong: (chunks) => (
          <strong className="text-neutral-200 font-semibold">{chunks}</strong>
        ),
      })}
    </p>
  );
}

/**
 * Botão isolado de "Salvar e Iniciar Nova" — o estado `canSaveCurrent` só muda uma vez ao atingir 60s.
 */
function SwitchTargetSaveOption({
  currentName,
  newTargetName,
  canTransfer,
  isSaving,
  onSave,
}: {
  currentName: string;
  newTargetName: string;
  canTransfer: boolean;
  isSaving: boolean;
  onSave: () => void;
}) {
  const t = useTranslations("focus.switchTargetModal");
  const canSaveCurrent = useFocusTimerStore(canCompleteFocusSession);

  return (
    <button
      type="button"
      onClick={onSave}
      disabled={!canSaveCurrent || isSaving}
      className={cn(
        "w-full text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
        canSaveCurrent
          ? "border-emerald-500/35 bg-emerald-500/8 hover:bg-emerald-500/14 hover:border-emerald-500/55 dark:border-emerald-500/30 dark:hover:bg-emerald-500/18 cursor-pointer disabled:opacity-50"
          : "border-neutral-700/75 bg-surface/60 dark:border-white/10 dark:bg-white/3 opacity-60 cursor-not-allowed",
      )}
    >
      <div
        className={cn(
          "size-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border",
          canSaveCurrent
            ? "bg-emerald-500/12 border-emerald-500/30 text-success-300 dark:bg-emerald-500/18 dark:text-emerald-400"
            : "bg-surface dark:bg-white/6 border-neutral-700/75 dark:border-white/10 text-neutral-400",
        )}
      >
        {isSaving ? (
          <Loader2
            size={18}
            aria-hidden="true"
            className="motion-safe:animate-spin"
          />
        ) : (
          <CheckCircle2 size={18} aria-hidden="true" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={cn(
              "text-body-s font-bold",
              canSaveCurrent ? "text-neutral-100" : "text-neutral-300",
            )}
          >
            {t("saveAndStartTitle")}
          </span>
          {!canSaveCurrent && <SwitchTargetMinOneMinBadge />}
        </div>
        {canSaveCurrent ? (
          <SaveCurrentDurationDescription
            currentName={currentName}
            newTargetName={newTargetName}
          />
        ) : (
          <p className="text-label-g text-neutral-400 mt-0.5 leading-relaxed">
            {t.rich("cannotSaveUnderOneMinDescription", {
              fallbackAction: canTransfer
                ? t("fallbackTransfer")
                : t("fallbackKeepSession"),
              strong: (chunks) => (
                <strong className="text-neutral-300">{chunks}</strong>
              ),
            })}
          </p>
        )}
      </div>
    </button>
  );
}

function SwitchTargetMinOneMinBadge() {
  const t = useTranslations("focus.switchTargetModal");
  const elapsedSeconds = useFocusTimerStore((s) => s.elapsedSeconds);
  const secondsUntilCanSave = Math.max(0, 60 - elapsedSeconds);
  return (
    <span className="px-1.5 py-0.5 rounded text-tiny font-mono font-semibold bg-surface dark:bg-white/6 text-neutral-400 border border-neutral-700/75 dark:border-white/12 tabular-nums">
      {t("minOneMinBadge", { seconds: secondsUntilCanSave })}
    </span>
  );
}

function SaveCurrentDurationDescription({
  currentName,
  newTargetName,
}: {
  currentName: string;
  newTargetName: string;
}) {
  const t = useTranslations("focus.switchTargetModal");
  const elapsedSeconds = useFocusTimerStore((s) => s.elapsedSeconds);
  return (
    <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
      {t.rich("saveAndStartDescription", {
        time: formatDurationMinSec(elapsedSeconds),
        current: currentName,
        target: newTargetName,
        emerald: (chunks) => (
          <strong className="text-success-300 dark:text-emerald-400 font-semibold">
            {chunks}
          </strong>
        ),
        currentSpan: (chunks) => (
          <span className="text-neutral-300">{chunks}</span>
        ),
        strong: (chunks) => (
          <strong className="text-neutral-200 font-semibold">{chunks}</strong>
        ),
      })}
    </p>
  );
}

interface SwitchFocusTargetModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentName: string;
  newTargetName: string;
  isCurrentInventory?: boolean;
  isCurrentTask?: boolean;
  isNewInventory?: boolean;
  isNewTask?: boolean;
  onTransfer: () => void;
  onSaveAndStartNew: () => Promise<boolean> | boolean;
  onDiscardAndStartNew: () => void;
}

export function SwitchFocusTargetModal({
  isOpen,
  onClose,
  currentName,
  newTargetName,
  isCurrentInventory = false,
  isCurrentTask = false,
  isNewInventory = false,
  isNewTask = false,
  onTransfer,
  onSaveAndStartNew,
  onDiscardAndStartNew,
}: SwitchFocusTargetModalProps) {
  const t = useTranslations("focus.switchTargetModal");
  const { isGamified } = useExperienceMode();
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen) return null;

  // Transferência direta é permitida entre quaisquer alvos produtivos (atividades e tarefas)
  const canTransfer = !isCurrentInventory && !isNewInventory;

  const handleSave = async () => {
    const canSave = canCompleteFocusSession(useFocusTimerStore.getState());
    if (!canSave || isSaving) return;
    setIsSaving(true);
    try {
      const saved = await onSaveAndStartNew();
      if (saved !== false) {
        onClose();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleTransfer = () => {
    onTransfer();
    onClose();
  };

  const handleDiscard = () => {
    onDiscardAndStartNew();
    onClose();
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      preventClose={isSaving}
      maxWidth="max-w-lg"
      headerIconVariant="plain"
      headerIconClassName="text-neutral-300"
      headerIcon={<ArrowRightLeft size={20} aria-hidden="true" />}
      title={t("title")}
      description={t("description")}
    >
      <div className="flex flex-col gap-4 mt-2">
        {/* Banner de Comparação Visual */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface/65 dark:bg-white/4 border border-neutral-700/75 dark:border-white/10">
          <div className="flex flex-col min-w-0 flex-1">
            <span className="text-label-g text-neutral-400 font-medium">
              {t("currentSessionLabel")}
            </span>
            <span
              className="text-body-s font-bold text-neutral-200 truncate"
              title={currentName}
            >
              {currentName}
            </span>
            <SwitchTargetElapsedBadge isGamified={isGamified} />
            <span className="text-label-g text-neutral-400 mt-0.5">
              {isCurrentInventory
                ? isGamified
                  ? t("targetTypeInventory")
                  : t("targetTypeInventoryProductivity")
                : isCurrentTask
                  ? t("targetTypeTask")
                  : t("targetTypeActivity")}
            </span>
          </div>

          <div className="size-8 rounded-full bg-surface dark:bg-white/8 border border-neutral-700/75 dark:border-white/12 text-neutral-300 flex items-center justify-center shrink-0">
            <ArrowRight size={15} aria-hidden="true" />
          </div>

          <div className="flex flex-col min-w-0 flex-1 text-right">
            <span className="text-label-g text-primary dark:text-primary-light font-medium">
              {t("newTargetLabel")}
            </span>
            <span
              className="text-body-s font-bold text-neutral-100 truncate"
              title={newTargetName}
            >
              {newTargetName}
            </span>
            <span className="text-label-g text-neutral-400 mt-0.5">
              {isNewInventory
                ? isGamified
                  ? t("targetTypeInventory")
                  : t("targetTypeInventoryProductivity")
                : isNewTask
                  ? t("targetTypeTask")
                  : t("targetTypeActivity")}
            </span>
          </div>
        </div>

        {/* Escolhas de Ação (Opções 1, 2 e 3) */}
        <div className="flex flex-col gap-2.5">
          {/* Opção 1: Transferir Tempo Atual (Recomendado entre Atividades) */}
          {canTransfer ? (
            <button
              type="button"
              onClick={handleTransfer}
              disabled={isSaving}
              className="w-full text-left p-3.5 rounded-xl border border-primary/45 bg-primary/8 hover:bg-primary/14 hover:border-primary/65 dark:bg-primary/12 dark:hover:bg-primary/18 transition-colors flex items-start gap-3 cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <div className="size-9 rounded-lg bg-primary/15 border border-primary/30 text-primary dark:bg-primary/20 dark:text-primary-light flex items-center justify-center shrink-0 mt-0.5">
                <ArrowRightLeft size={18} aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body-s font-bold text-neutral-100">
                    {t("transferTitle")}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-tiny font-semibold bg-primary text-on-primary">
                    {t("recommendedBadge")}
                  </span>
                </div>
                <SwitchTargetTransferDescription
                  newTargetName={newTargetName}
                />
              </div>
            </button>
          ) : (
            <div className="w-full text-left p-3 rounded-xl border border-neutral-700/75 bg-surface/60 dark:border-white/10 dark:bg-white/3 opacity-60 flex items-start gap-3">
              <div className="size-8 rounded-lg bg-surface dark:bg-white/6 border border-neutral-700/75 dark:border-white/10 text-neutral-400 flex items-center justify-center shrink-0 mt-0.5">
                <ArrowRightLeft size={16} aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs font-semibold text-neutral-300">
                  {t("transferUnavailableTitle")}
                </span>
                <p className="text-label-g text-neutral-400 mt-0.5">
                  {t("transferUnavailableDescription")}
                </p>
              </div>
            </div>
          )}

          {/* Opção 2: Salvar Atual e Iniciar Nova */}
          <SwitchTargetSaveOption
            currentName={currentName}
            newTargetName={newTargetName}
            canTransfer={canTransfer}
            isSaving={isSaving}
            onSave={handleSave}
          />

          {/* Opção 3: Descartar Atual e Começar Nova */}
          <button
            type="button"
            onClick={handleDiscard}
            disabled={isSaving}
            className="w-full text-left p-3.5 rounded-xl border border-rose-500/25 bg-rose-500/6 hover:bg-rose-500/12 hover:border-rose-500/45 transition-colors flex items-start gap-3 cursor-pointer disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <div className="size-9 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-700 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
              <RotateCcw size={18} aria-hidden="true" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-body-s font-bold text-neutral-100">
                {t("discardAndStartTitle")}
              </span>
              <p className="text-xs text-neutral-400 mt-0.5 leading-relaxed">
                {t.rich("discardAndStartDescription", {
                  target: newTargetName,
                  strong: (chunks) => (
                    <strong className="text-neutral-200 font-semibold">
                      {chunks}
                    </strong>
                  ),
                })}
              </p>
            </div>
          </button>
        </div>

        {/* Rodapé com botão de Cancelar / Manter Atual */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end pt-3 border-t border-neutral-700/75 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className={cn(
              APP_ACTION_SECONDARY,
              "w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-lg text-xs",
            )}
          >
            {t("keepCurrentSession")}
          </button>
        </div>
      </div>
    </BaseModal>
  );
}
