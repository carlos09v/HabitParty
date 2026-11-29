"use client";

import { AlertTriangle, Flame, Lock, ShieldAlert, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/utils";

interface DebtHardcoreModeToggleProps {
  isHardcore: boolean;
  onChange: (value: boolean) => void;
  isGamified: boolean;
  disabled?: boolean;
  isLocked?: boolean;
}

/**
 * Toggle de Modo Hardcore para Dívidas — espelha visual e semanticamente o
 * `HardcoreModeToggle` das Tarefas, travando resgates na Loja enquanto esta
 * dívida não for quitada. Quando já ativado em uma dívida existente (`isLocked`),
 * o compromisso é rígido e irreversível até a quitação total.
 */
export function DebtHardcoreModeToggle({
  isHardcore,
  onChange,
  isGamified,
  disabled = false,
  isLocked = false,
}: DebtHardcoreModeToggleProps) {
  const t = useTranslations("rewards.formModal.debtHardcore");
  const switchId = useId();

  const title = isGamified ? t("title") : t("titleProductivity");
  const tooltipTitle = isGamified
    ? t("tooltipTitle")
    : t("tooltipTitleProductivity");
  const subtitle = isGamified ? t("subtitle") : t("subtitleProductivity");

  return (
    <div
      className={cn(
        "flex flex-col gap-2 p-3 rounded-xl border transition-colors",
        isHardcore
          ? "bg-danger-500/8 border-danger-500/35 dark:bg-danger-500/10 dark:border-danger-500/35"
          : "bg-background border-neutral-700 dark:bg-surface/30 dark:border-white/10",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={switchId}
              className={cn(
                "text-body-s font-semibold text-neutral-100 select-none",
                isLocked || disabled ? "cursor-default" : "cursor-pointer",
              )}
            >
              {title}
            </label>

            <InfoTooltip
              title={tooltipTitle}
              icon={
                <Zap
                  size={14}
                  className="fill-gold text-gold"
                  aria-hidden="true"
                />
              }
              ariaLabel={
                isGamified ? t("tooltipAria") : t("tooltipAriaProductivity")
              }
            >
              <p className="text-neutral-300 leading-relaxed text-label-g">
                {t.rich(isGamified ? "intro" : "introProductivity", {
                  bold: (chunks) => <strong>{chunks}</strong>,
                })}
              </p>

              <ul className="flex flex-col gap-1.5 py-1 text-label-g text-neutral-200">
                <li className="flex items-start gap-1.5">
                  <span className="text-danger-400 font-bold shrink-0 flex items-center gap-1">
                    <Lock size={12} className="shrink-0" aria-hidden="true" />{" "}
                    {isGamified
                      ? t("lockStoreTitle")
                      : t("lockStoreTitleProductivity")}
                  </span>
                  <span className="text-neutral-300">
                    {isGamified
                      ? t("lockStoreDesc")
                      : t("lockStoreDescProductivity")}
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-rose-400 font-bold shrink-0 flex items-center gap-1">
                    <ShieldAlert
                      size={12}
                      className="shrink-0"
                      aria-hidden="true"
                    />{" "}
                    {t("strictCommitmentTitle")}
                  </span>
                  <span className="text-neutral-300">
                    {t("strictCommitmentDesc")}
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-gold font-bold shrink-0 flex items-center gap-1">
                    <Flame size={12} className="shrink-0" aria-hidden="true" />{" "}
                    {t("priorityTitle")}
                  </span>
                  <span className="text-neutral-300">{t("priorityDesc")}</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <span className="text-amber-400 font-bold shrink-0 flex items-center gap-1">
                    <AlertTriangle
                      size={12}
                      className="shrink-0"
                      aria-hidden="true"
                    />{" "}
                    {isGamified
                      ? t("interestContinuesTitle")
                      : t("interestContinuesTitleProductivity")}
                  </span>
                  <span className="text-neutral-300">
                    {isGamified
                      ? t("interestContinuesDesc")
                      : t("interestContinuesDescProductivity")}
                  </span>
                </li>
              </ul>

              <div className="text-tiny text-neutral-300 bg-white/5 rounded-md p-2 border border-white/10 flex flex-col gap-1">
                <div>
                  <strong className="text-gold block mb-0.5">
                    {t("whenToActivateTitle")}
                  </strong>
                  {isGamified
                    ? t("whenToActivateDesc")
                    : t("whenToActivateDescProductivity")}
                </div>
                <div className="pt-1 border-t border-white/10 text-emerald-300/95">
                  <strong>{t("streakRecoveryExemptTitle")}</strong>{" "}
                  {t("streakRecoveryExemptDesc")}
                </div>
              </div>
            </InfoTooltip>
          </div>
          <span className="text-tiny text-neutral-400 leading-snug">
            {subtitle}
          </span>
        </div>

        <Switch
          id={switchId}
          checked={isHardcore}
          onCheckedChange={(next) => {
            if (isLocked && !next) return;
            onChange(next);
          }}
          disabled={disabled || isLocked}
          aria-label={
            isGamified ? t("switchAria") : t("switchAriaProductivity")
          }
          className={cn(
            isHardcore &&
              "bg-danger-500 border-danger-500 shadow-[0_0_10px_rgba(251,44,54,0.5)]",
          )}
        />
      </div>

      {isHardcore && (
        <output className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-danger-500/10 border border-danger-500/30 text-danger-400 text-tiny font-medium animate-in fade-in duration-200">
          {isLocked ? (
            <Lock
              size={13}
              className="shrink-0 text-danger-400"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              size={13}
              className="shrink-0 text-danger-400"
              aria-hidden="true"
            />
          )}
          <span>
            {isLocked
              ? isGamified
                ? t("lockedAlert")
                : t("lockedAlertProductivity")
              : isGamified
                ? t("activeAlert")
                : t("activeAlertProductivity")}
          </span>
        </output>
      )}
    </div>
  );
}
