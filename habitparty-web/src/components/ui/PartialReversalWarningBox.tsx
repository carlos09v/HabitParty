"use client";

import { AlertTriangle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import type { PartialReversalConfirmationData } from "@/types/task";
import { formatCoins } from "@/utils/economy";

interface PartialReversalWarningBoxProps {
  details: PartialReversalConfirmationData;
  /** Quando verdadeiro, exibe cabeçalho destacando que faltam moedas/XP para o estorno integral. */
  showShortfallSummary?: boolean;
  /** Explicação específica de consequência (ex.: trava de recompensa ou limite de saldo/nível). */
  consequence?: ReactNode;
  /** Aviso sobre comprometer o equilíbrio da experiência (usa padrão traduzido se omitido). */
  experienceNotice?: ReactNode;
  /** Oculta o bloco de aviso de experiência quando o chamador já renderiza fora. */
  hideExperienceNotice?: boolean;
}

/**
 * Bloco reutilizável de alerta de estorno incompleto (moedas e/ou XP insuficientes),
 * compartilhado entre desmarcação de tarefas e exclusão/edição de registros e atividades de foco.
 */
export function PartialReversalWarningBox({
  details,
  showShortfallSummary = false,
  consequence,
  experienceNotice,
  hideExperienceNotice = false,
}: PartialReversalWarningBoxProps) {
  const t = useTranslations("ui.confirmationModal.partialReversal");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const goldLabel = isGamified ? t("goldLabel") : t("goldLabelProductivity");
  const xpLabel = isGamified ? t("xpLabel") : t("xpLabelProductivity");

  const bothInsufficient = details.insufficientCoins && details.insufficientXp;
  const summaryText = bothInsufficient
    ? t("insufficientSummaryBoth", { goldLabel, xpLabel })
    : details.insufficientCoins
      ? t("insufficientSummaryCoins", { goldLabel })
      : t("insufficientSummaryXp", { xpLabel });

  const formattedRequiredCoins = formatCoins(details.requiredCoins, { locale });
  const formattedAvailableCoins = formatCoins(details.availableCoins, {
    locale,
  });
  const formattedMissingCoins = formatCoins(details.missingCoins, { locale });

  const resolvedConsequence =
    consequence ??
    t(isGamified ? "defaultConsequence" : "defaultConsequenceProductivity");
  const resolvedExperienceNotice = experienceNotice ?? t("experienceNotice");

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 dark:bg-amber-500/10 p-3 text-xs">
      {showShortfallSummary && (
        <div className="flex items-start gap-2 text-amber-800 dark:text-amber-300 font-semibold leading-snug">
          <AlertTriangle
            size={14}
            aria-hidden="true"
            className="shrink-0 mt-0.5"
          />
          <span>{summaryText}</span>
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-lg border border-amber-500/25 bg-surface/80 dark:bg-black/25 p-2.5">
        {details.insufficientCoins && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-neutral-200">
                {goldLabel}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-gold-ink dark:text-amber-300 font-mono font-semibold tabular-nums">
                {t("missingBadge", { amount: formattedMissingCoins })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-neutral-400 tabular-nums">
              <span>
                {t("availableLabel")}:{" "}
                <strong className="text-neutral-100 font-mono">
                  {formattedAvailableCoins}
                </strong>
              </span>
              <span>
                {t("requiredLabel")}:{" "}
                <strong className="text-neutral-200 font-mono">
                  {formattedRequiredCoins}
                </strong>
              </span>
            </div>
          </div>
        )}

        {details.insufficientCoins && details.insufficientXp && (
          <div className="border-t border-neutral-700/60 dark:border-white/10" />
        )}

        {details.insufficientXp && (
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-neutral-200">{xpLabel}</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-gold-ink dark:text-amber-300 font-mono font-semibold tabular-nums">
                {t("missingBadge", { amount: String(details.missingXp) })}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 text-neutral-400 tabular-nums">
              <span>
                {t("availableLabel")}:{" "}
                <strong className="text-neutral-100 font-mono">
                  {details.availableXp}
                </strong>
              </span>
              <span>
                {t("requiredLabel")}:{" "}
                <strong className="text-neutral-200 font-mono">
                  {details.requiredXp}
                </strong>
              </span>
            </div>
          </div>
        )}
      </div>

      {resolvedConsequence && (
        <p className="text-label-g text-neutral-300 leading-relaxed">
          {resolvedConsequence}
        </p>
      )}

      {!hideExperienceNotice && resolvedExperienceNotice && (
        <p className="text-label-g text-amber-900 dark:text-amber-200 font-medium leading-relaxed">
          {resolvedExperienceNotice}
        </p>
      )}
    </div>
  );
}
