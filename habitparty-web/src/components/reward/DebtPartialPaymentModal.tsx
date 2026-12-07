"use client";

import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  Receipt,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type FormEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { BaseModal } from "@/components/ui/BaseModal";
import { CoinIcon } from "@/components/ui/CoinIcon";
import {
  roundMoneyHalfUp,
  simulateDebtPartialPayment,
} from "@/constants/reward";
import type { AppLocale } from "@/i18n/config";
import type { Reward } from "@/types/reward";
import { cn, formatCoins } from "@/utils";
import { parseLocalizedPrice } from "@/utils/rewardEconomy";

interface DebtPartialPaymentModalProps {
  isOpen: boolean;
  reward: Reward | null;
  currentCoins: number;
  isGamified: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (
    amount: number,
    options?: { payFull?: boolean; expectedMaxAmount?: number },
  ) => Promise<boolean>;
}

function formatInputValue(value: number, locale: AppLocale): string {
  const fixed = roundMoneyHalfUp(value)
    .toFixed(2)
    .replace(/\.?0+$/, "");
  return locale === "pt-BR" ? fixed.replace(".", ",") : fixed;
}

export function DebtPartialPaymentModal({
  isOpen,
  reward,
  currentCoins,
  isGamified,
  isSubmitting,
  onClose,
  onConfirm,
}: DebtPartialPaymentModalProps) {
  const t = useTranslations("rewards.container.partialPaymentModal");
  const locale = useLocale() as AppLocale;
  const amountInputId = useId();
  const errorId = useId();

  const debtInterest = reward?.debtInterest;
  const effectivePrice = roundMoneyHalfUp(
    Math.max(0, debtInterest?.effectivePrice ?? reward?.price ?? 0),
  );
  const principalPrice = roundMoneyHalfUp(
    Math.max(0, debtInterest?.principalPrice ?? reward?.price ?? 0),
  );
  const accruedInterest = roundMoneyHalfUp(
    Math.max(0, debtInterest?.accruedInterest ?? 0),
  );
  const totalPaidSoFar = roundMoneyHalfUp(
    Math.max(0, debtInterest?.totalPaidSoFar ?? 0),
  );
  const safeCoins = roundMoneyHalfUp(Math.max(0, currentCoins));
  const maxPayable = roundMoneyHalfUp(Math.min(safeCoins, effectivePrice));

  const [amountInput, setAmountInput] = useState("");
  const initializedRewardIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isOpen || !reward) {
      initializedRewardIdRef.current = null;
      return;
    }
    if (initializedRewardIdRef.current === reward.id) {
      return;
    }
    initializedRewardIdRef.current = reward.id;
    if (maxPayable <= 0) {
      setAmountInput("");
      return;
    }
    // Se o usuário não tem saldo para quitar 100%, sugere todo o saldo disponível;
    // se já tem saldo para quitar 100% mas abriu o modal de abatimento, sugere 50%.
    const suggested =
      safeCoins < effectivePrice
        ? maxPayable
        : Math.max(
            0.01,
            Math.min(maxPayable, roundMoneyHalfUp(effectivePrice * 0.5)),
          );
    setAmountInput(formatInputValue(suggested, locale));
  }, [isOpen, reward, maxPayable, safeCoins, effectivePrice, locale]);

  const parsedAmount = useMemo(
    () => parseLocalizedPrice(amountInput),
    [amountInput],
  );
  const roundedAmount = Number.isFinite(parsedAmount)
    ? roundMoneyHalfUp(parsedAmount)
    : Number.NaN;

  const validationError = useMemo(() => {
    if (!amountInput.trim()) return null;
    if (!Number.isFinite(roundedAmount) || roundedAmount < 0.01) {
      return t("errors.minAmount");
    }
    if (roundedAmount > safeCoins) {
      return t(
        isGamified
          ? "errors.exceedsBalance"
          : "errors.exceedsBalanceProductivity",
        {
          balance: formatCoins(safeCoins, { locale }),
        },
      );
    }
    if (roundedAmount > effectivePrice) {
      return t("errors.exceedsDebt", {
        total: formatCoins(effectivePrice, { locale }),
      });
    }
    return null;
  }, [
    amountInput,
    roundedAmount,
    safeCoins,
    effectivePrice,
    isGamified,
    locale,
    t,
  ]);

  const isAmountValid =
    Number.isFinite(roundedAmount) &&
    roundedAmount >= 0.01 &&
    roundedAmount <= safeCoins &&
    roundedAmount <= effectivePrice;

  const simulation = useMemo(() => {
    if (!reward || !isAmountValid) return null;
    return simulateDebtPartialPayment(
      debtInterest,
      roundedAmount,
      effectivePrice,
    );
  }, [reward, isAmountValid, debtInterest, roundedAmount, effectivePrice]);

  const presets = useMemo(() => {
    if (!reward || maxPayable < 0.01) return [];
    const items: Array<{ id: string; label: string; value: number }> = [];
    const pushUnique = (id: string, label: string, value: number) => {
      const clean = roundMoneyHalfUp(value);
      if (clean < 0.01 || clean > maxPayable) return;
      if (items.some((item) => Math.abs(item.value - clean) < 0.005)) return;
      items.push({ id, label, value: clean });
    };

    if (accruedInterest >= 0.01 && accruedInterest < effectivePrice) {
      pushUnique(
        "interest",
        t(
          isGamified
            ? "presets.interestOnly"
            : "presets.interestOnlyProductivity",
        ),
        accruedInterest,
      );
    }

    const q25 = roundMoneyHalfUp(effectivePrice * 0.25);
    if (q25 >= 0.01 && q25 < effectivePrice) {
      pushUnique("p25", "25%", q25);
    }

    const q50 = roundMoneyHalfUp(effectivePrice * 0.5);
    if (q50 >= 0.01 && q50 < effectivePrice) {
      pushUnique("p50", "50%", q50);
    }

    if (safeCoins < effectivePrice && safeCoins >= 0.01) {
      pushUnique(
        "allBalance",
        t(isGamified ? "presets.allBalance" : "presets.allBalanceProductivity"),
        safeCoins,
      );
    } else if (safeCoins >= effectivePrice && effectivePrice >= 0.01) {
      pushUnique("payAll", t("presets.payAll"), effectivePrice);
    }

    return items;
  }, [
    reward,
    maxPayable,
    accruedInterest,
    effectivePrice,
    safeCoins,
    isGamified,
    t,
  ]);

  if (!isOpen || !reward) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAmountValid || isSubmitting) return;
    const isFullPayoff = Boolean(simulation?.fullyPaid);
    await onConfirm(
      roundedAmount,
      isFullPayoff
        ? { payFull: true, expectedMaxAmount: effectivePrice }
        : undefined,
    );
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      preventClose={isSubmitting}
      maxWidth="max-w-md"
      borderColor="border-rose-500/40"
      headerIcon={<Receipt size={20} aria-hidden="true" />}
      headerIconClassName="bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300 shadow-none"
      title={t("title")}
      description={
        <span className="font-semibold text-neutral-200">{reward.title}</span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {/* Resumo atual da dívida + saldo */}
        <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-surface/70 border border-neutral-700/80 dark:border-white/10">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-[11px] font-medium text-neutral-400">
              {t("currentDebtLabel")}
            </span>
            <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-rose-700 dark:text-rose-300 tabular-nums">
              <CoinIcon size={14} />
              <span>{formatCoins(effectivePrice, { locale })}</span>
            </div>
            <span className="text-[10.5px] text-neutral-400 tabular-nums truncate">
              {accruedInterest > 0
                ? t(
                    isGamified
                      ? "debtBreakdownWithInterest"
                      : "debtBreakdownWithInterestProductivity",
                    {
                      base: formatCoins(principalPrice, { locale }),
                      interest: formatCoins(accruedInterest, { locale }),
                    },
                  )
                : t("debtBreakdownNoInterest", {
                    base: formatCoins(principalPrice, { locale }),
                  })}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 items-end text-right min-w-0">
            <span className="text-[11px] font-medium text-neutral-400">
              {t(
                isGamified
                  ? "availableBalanceLabel"
                  : "availableBalanceLabelProductivity",
              )}
            </span>
            <div className="inline-flex items-center gap-1.5 text-sm font-extrabold text-neutral-100 tabular-nums">
              <CoinIcon size={14} withGlow={safeCoins > 0} />
              <span>{formatCoins(safeCoins, { locale })}</span>
            </div>
            {totalPaidSoFar > 0 && (
              <span className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {t("alreadyPaidHint", {
                  amount: formatCoins(totalPaidSoFar, { locale }),
                })}
              </span>
            )}
          </div>
        </div>

        {/* Input de valor + chips de atalho */}
        <div className="flex flex-col gap-2">
          <label
            htmlFor={amountInputId}
            className="text-xs font-bold text-neutral-200 flex items-center justify-between gap-2"
          >
            <span>
              {t(isGamified ? "amountLabel" : "amountLabelProductivity")}
            </span>
            <span className="text-[11px] font-medium text-neutral-400 tabular-nums">
              {t("maxHint", { amount: formatCoins(maxPayable, { locale }) })}
            </span>
          </label>

          <div className="relative">
            <span
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              <CoinIcon size={16} />
            </span>
            <input
              id={amountInputId}
              type="text"
              inputMode="decimal"
              // biome-ignore lint/a11y/noAutofocus: Regra do guia nativo de <dialog> — foca o primeiro controle do modal ao abrir
              autoFocus
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              disabled={isSubmitting || maxPayable < 0.01}
              placeholder={formatInputValue(
                Math.min(maxPayable || 1, effectivePrice),
                locale,
              )}
              aria-invalid={Boolean(validationError)}
              aria-describedby={validationError ? errorId : undefined}
              className={cn(
                "w-full rounded-xl border bg-surface/90 pl-9 pr-3 py-2.5 text-sm font-bold text-neutral-100 tabular-nums outline-none transition-colors",
                validationError
                  ? "border-danger-500/70 focus:border-danger-500 focus:ring-2 focus:ring-danger-500/20"
                  : "border-neutral-700 dark:border-white/15 focus:border-rose-500/70 focus:ring-2 focus:ring-rose-500/20",
                "disabled:opacity-60 disabled:cursor-not-allowed",
              )}
            />
          </div>

          {validationError && (
            <p
              id={errorId}
              role="alert"
              className="text-xs font-medium text-danger-400"
            >
              {validationError}
            </p>
          )}

          {presets.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              {presets.map((preset) => {
                const isSelected =
                  isAmountValid &&
                  Math.abs(roundedAmount - preset.value) < 0.005;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      setAmountInput(formatInputValue(preset.value, locale))
                    }
                    className={cn(
                      "px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer tabular-nums",
                      isSelected
                        ? "border-rose-500 bg-rose-500/18 text-rose-700 dark:text-rose-200"
                        : "border-neutral-700/80 dark:border-white/12 bg-surface/70 text-neutral-300 hover:border-rose-500/50 hover:text-neutral-100",
                    )}
                  >
                    {preset.label} · {formatCoins(preset.value, { locale })}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Simulação em tempo real */}
        {simulation && (
          <section
            aria-live="polite"
            aria-label={t("simulation.title")}
            className={cn(
              "flex flex-col gap-2.5 p-3.5 rounded-xl border text-xs",
              simulation.fullyPaid
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-neutral-700/80 dark:border-white/12 bg-surface/60",
            )}
          >
            {simulation.fullyPaid ? (
              <div className="flex items-start gap-2 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2
                  size={16}
                  className="shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <span className="font-bold">
                    {t("simulation.fullPayoffTitle")}
                  </span>
                  <span className="text-[11px] opacity-90">
                    {t(
                      isGamified
                        ? "simulation.fullPayoffHint"
                        : "simulation.fullPayoffHintProductivity",
                    )}
                  </span>
                </div>
              </div>
            ) : (
              <>
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                  <Sparkles
                    size={12}
                    className="text-rose-400"
                    aria-hidden="true"
                  />
                  <span>{t("simulation.title")}</span>
                </span>

                <dl className="flex flex-col gap-1.5 tabular-nums">
                  {accruedInterest > 0 && (
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-neutral-400">
                        {t(
                          isGamified
                            ? "simulation.interestCovered"
                            : "simulation.interestCoveredProductivity",
                        )}
                      </dt>
                      <dd className="font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                        <span>
                          {formatCoins(simulation.interestPaid, { locale })}
                        </span>
                        <CoinIcon size={11} />
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-neutral-400">
                      {t("simulation.principalReduced")}
                    </dt>
                    <dd className="font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                      <span>
                        {formatCoins(simulation.principalPaid, { locale })}
                      </span>
                      <CoinIcon size={11} />
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-neutral-700/60 dark:border-white/10">
                    <dt className="font-semibold text-neutral-200">
                      {t("simulation.remainingDebt")}
                    </dt>
                    <dd className="font-extrabold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1">
                      <span>
                        {formatCoins(simulation.remainingBalance, { locale })}
                      </span>
                      <CoinIcon size={12} />
                    </dd>
                  </div>
                </dl>

                {simulation.dailySavings > 0 ? (
                  <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold tabular-nums">
                    <TrendingDown
                      size={13}
                      className="shrink-0"
                      aria-hidden="true"
                    />
                    <span className="inline-flex items-center gap-1 flex-wrap">
                      <span>
                        {t(
                          isGamified
                            ? "simulation.dailyInterestDropsPrefix"
                            : "simulation.dailyInterestDropsPrefixProductivity",
                        )}
                      </span>
                      <span className="line-through opacity-75">
                        +
                        {formatCoins(simulation.currentDailyIncrement, {
                          locale,
                        })}
                        /d
                      </span>
                      <ArrowRight size={11} aria-hidden="true" />
                      <span className="font-extrabold">
                        +
                        {formatCoins(simulation.nextDailyIncrement, { locale })}
                        /d
                      </span>
                    </span>
                  </div>
                ) : simulation.willBeCappedAfter ? (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-2.5 py-1.5">
                    {t(
                      isGamified
                        ? "simulation.cappedAfterHint"
                        : "simulation.cappedAfterHintProductivity",
                    )}
                  </p>
                ) : simulation.principalPaid <= 0 &&
                  simulation.remainingInterest > 0 ? (
                  <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5">
                    {t(
                      isGamified
                        ? "simulation.interestOnlyHint"
                        : "simulation.interestOnlyHintProductivity",
                    )}
                  </p>
                ) : null}
              </>
            )}
          </section>
        )}

        {/* Nota de regra: juros quitados primeiro */}
        {accruedInterest > 0 && (
          <p className="text-[11px] text-neutral-400 leading-relaxed">
            {t(
              isGamified
                ? "interestFirstNote"
                : "interestFirstNoteProductivity",
            )}
          </p>
        )}

        {/* Rodapé */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-3.5 py-2 rounded-lg border border-neutral-700 dark:border-white/15 bg-surface text-xs font-semibold text-neutral-300 hover:text-neutral-100 hover:bg-surface-hover transition-colors cursor-pointer disabled:opacity-50"
          >
            {t("cancelButton")}
          </button>

          <button
            type="submit"
            disabled={!isAmountValid || isSubmitting}
            aria-busy={isSubmitting}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer tabular-nums",
              simulation?.fullyPaid
                ? "bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500"
                : "bg-rose-600 hover:bg-rose-500 text-white border border-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.25)]",
              "disabled:opacity-50 disabled:cursor-not-allowed",
            )}
          >
            {isSubmitting && (
              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
            )}
            <span>
              {simulation?.fullyPaid
                ? t("confirmFullButton", {
                    amount: formatCoins(roundedAmount, { locale }),
                  })
                : isAmountValid
                  ? t("confirmPartialButton", {
                      amount: formatCoins(roundedAmount, { locale }),
                    })
                  : t("confirmDefaultButton")}
            </span>
          </button>
        </div>
      </form>
    </BaseModal>
  );
}
