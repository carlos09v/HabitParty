"use client";

import {
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  Flame,
  QrCode,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createCheckoutSessionAction,
  getFoundersQuotaAction,
} from "@/actions/paymentActions";
import { BaseModal } from "@/components/ui/BaseModal";
import { useCustomerPortal } from "@/hooks/useCustomerPortal";
import { useUserStore } from "@/store/userStore";
import type {
  FoundersQuotaDTO,
  PaymentMethodType,
  PlanType,
} from "@/types/payment";
import { cn } from "@/utils";
import { isNextRedirectError } from "@/utils/authRedirect";

interface UpgradePremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPlan?: PlanType | null;
}

/** Preços exibidos por idioma (BRL no Brasil, USD no exterior). */
const PLAN_PRICES: Record<"pt-BR" | "en", Record<PlanType, string>> = {
  "pt-BR": {
    FOUNDER_ANNUAL: "R$ 59,90",
    MONTHLY: "R$ 9,90",
    ANNUAL: "R$ 99,00",
  },
  en: {
    FOUNDER_ANNUAL: "$10.90",
    MONTHLY: "$1.99",
    ANNUAL: "$19.90",
  },
};

export function UpgradePremiumModal({
  isOpen,
  onClose,
  initialPlan,
}: UpgradePremiumModalProps) {
  const t = useTranslations("settings.upgradeModal");
  const locale = useLocale();
  const isEnglish = locale === "en";

  const isFounder = useUserStore((s) => Boolean(s.user?.isFounder));
  const hasActiveRecurring = useUserStore((s) =>
    Boolean(s.user?.hasActiveRecurringSubscription),
  );
  const isEmailUnverified = useUserStore(
    (s) => s.user?.emailVerified === false,
  );
  const userEmail = useUserStore((s) => s.user?.email ?? "");

  const [quota, setQuota] = useState<FoundersQuotaDTO | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanType>(
    initialPlan ?? "FOUNDER_ANNUAL",
  );
  const [selectedMethod, setSelectedMethod] =
    useState<PaymentMethodType>("CREDIT_CARD");
  const [isPending, startTransition] = useTransition();
  const { isPendingPortal, openCustomerPortal } = useCustomerPortal({
    redirecting: t("portalRedirect"),
    error: t("portalError"),
  });
  const isActionPending = isPending || isPendingPortal;

  // Pix é exclusivo do Brasil: no idioma inglês, apenas cartão é oferecido.
  const prices = PLAN_PRICES[isEnglish ? "en" : "pt-BR"];
  const effectiveMethod: PaymentMethodType = isEnglish
    ? "CREDIT_CARD"
    : selectedMethod;

  useEffect(() => {
    if (isOpen && initialPlan) {
      setSelectedPlan(initialPlan);
    }
  }, [isOpen, initialPlan]);

  useEffect(() => {
    if (isOpen) {
      getFoundersQuotaAction().then((res) => {
        if (res.success && res.data) {
          setQuota(res.data);
          if (!res.data.isAvailable && !isFounder) {
            setSelectedPlan((current) =>
              current === "FOUNDER_ANNUAL" ? "ANNUAL" : current,
            );
          }
        }
      });
    }
  }, [isOpen, isFounder]);

  const handleCheckout = () => {
    startTransition(async () => {
      try {
        const res = await createCheckoutSessionAction({
          plan: selectedPlan,
          paymentMethod: effectiveMethod,
        });

        if (res.success) {
          toast.success(t("redirectingStripe"));
          window.location.href = res.data.checkoutUrl;
        } else {
          toast.error(res.error || t("checkoutErrorToast"));
        }
      } catch (err) {
        if (isNextRedirectError(err)) return;
        console.error(err);
        toast.error(t("checkoutErrorToast"));
      }
    });
  };

  const isFounderAvailable =
    Boolean(isFounder) || (quota ? quota.isAvailable : true);
  const remainingSlots = quota ? quota.remainingSlots : 30;
  const perksList: string[] = t.raw("perks") as string[];

  const [isZenDimmed, setIsZenDimmed] = useState(false);

  useEffect(() => {
    if (!isOpen || typeof document === "undefined") {
      setIsZenDimmed(false);
      return;
    }
    setIsZenDimmed(Boolean(document.querySelector(".zen-dimmed-dark")));
  }, [isOpen]);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      containerClassName={cn("z-[200]", isZenDimmed && "zen-dimmed-dark")}
      maxWidth="max-w-xl"
      borderColor="border-gold/50"
      preventClose={isActionPending}
      headerExtra={
        <Crown className="w-6 h-6 text-gold-ink fill-gold-ink dark:text-gold dark:fill-gold" />
      }
      title={t("modalTitle")}
      description={t("modalSubtitle")}
    >
      <div className="flex flex-col gap-6">
        {/* SELEÇÃO DO PLANO: MEMBRO FUNDADOR (SE DISPONÍVEL OU PARA RENOVAÇÃO DE FUNDADOR), ANUAL OU MENSAL */}
        <div
          className={cn(
            "grid gap-2.5 p-1.5 bg-surface dark:bg-surface/50 border border-neutral-700 dark:border-primary/20 rounded-2xl",
            isFounderAvailable ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2",
          )}
        >
          {isFounderAvailable && (
            <button
              type="button"
              onClick={() => setSelectedPlan("FOUNDER_ANNUAL")}
              className={cn(
                "flex flex-col items-center justify-center p-3 rounded-xl transition-colors relative cursor-pointer",
                selectedPlan === "FOUNDER_ANNUAL"
                  ? "bg-gold text-on-gold dark:text-neutral-950 font-bold shadow-glow-gold"
                  : "text-neutral-300 hover:text-neutral-50 hover:bg-card/80 dark:hover:bg-white/5",
              )}
            >
              <span className="absolute -top-2.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-gold text-on-gold dark:text-neutral-950 border border-neutral-950/20 shadow-xs flex items-center gap-1">
                {isFounder ? (
                  t("founderRenewBadge")
                ) : (
                  <>
                    <Flame className="w-2.5 h-2.5 fill-current" />
                    {t("remainingSlots", { count: remainingSlots })}
                  </>
                )}
              </span>
              <span className="text-xs font-semibold">
                {t("founderAnnual")}
              </span>
              <span className="text-base font-black font-mono">
                {prices.FOUNDER_ANNUAL}
              </span>
              <span className="text-[10px] opacity-80">
                {t("founderPeriod")}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSelectedPlan("MONTHLY")}
            className={cn(
              "flex flex-col items-center justify-center p-3 rounded-xl transition-colors cursor-pointer",
              selectedPlan === "MONTHLY"
                ? "bg-gold text-on-gold dark:text-neutral-950 font-bold shadow-glow-gold"
                : "text-neutral-300 hover:text-neutral-50 hover:bg-card/80 dark:hover:bg-white/5",
            )}
          >
            <span className="text-xs font-semibold">{t("monthlyPlan")}</span>
            <span className="text-base font-black font-mono">
              {prices.MONTHLY}
            </span>
            <span className="text-[10px] opacity-80">{t("monthlyPeriod")}</span>
          </button>

          <button
            type="button"
            onClick={() => setSelectedPlan("ANNUAL")}
            className={cn(
              "flex flex-col items-center justify-center p-3 rounded-xl transition-colors relative cursor-pointer",
              selectedPlan === "ANNUAL"
                ? "bg-gold text-on-gold dark:text-neutral-950 font-bold shadow-glow-gold"
                : "text-neutral-300 hover:text-neutral-50 hover:bg-card/80 dark:hover:bg-white/5",
            )}
          >
            <span className="text-xs font-semibold">{t("annualPlan")}</span>
            <span className="text-base font-black font-mono">
              {prices.ANNUAL}
            </span>
            <span className="text-[10px] opacity-80">{t("annualPeriod")}</span>
          </button>
        </div>

        {/* CALLOUT PARA MEMBROS FUNDADORES */}
        {selectedPlan === "FOUNDER_ANNUAL" && (
          <div className="p-3.5 rounded-2xl bg-gold/10 border border-gold/40 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold/20 border border-gold/40 flex items-center justify-center shrink-0 text-gold shadow-glow-gold-xs">
              <Shield className="w-5 h-5 fill-gold/40" />
            </div>
            <div>
              <span className="text-xs font-black text-gold uppercase tracking-wider block">
                {t("founderCalloutTitle")}
              </span>
              <p className="text-tiny text-neutral-200">
                {t("founderCalloutDesc")}
              </p>
            </div>
          </div>
        )}

        {/* FORMA DE PAGAMENTO: CARTÃO RECORRENTE OU PIX AVULSO */}
        <div className="flex flex-col gap-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
            {t("paymentMethodTitle")}
          </span>
          <div
            className={cn(
              "grid grid-cols-1 gap-3",
              !isEnglish && "sm:grid-cols-2",
            )}
          >
            {/* CARTÃO */}
            <button
              type="button"
              onClick={() => setSelectedMethod("CREDIT_CARD")}
              className={cn(
                "flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer",
                effectiveMethod === "CREDIT_CARD"
                  ? "border-gold bg-gold/10 text-neutral-50 shadow-xs"
                  : "border-neutral-700 bg-card hover:border-primary/40 hover:bg-surface/50 dark:border-primary/20 dark:bg-surface/30 dark:hover:border-primary/40 dark:hover:bg-surface/50 text-neutral-300",
              )}
            >
              <div
                className={cn(
                  "p-2 rounded-lg shrink-0 mt-0.5",
                  effectiveMethod === "CREDIT_CARD"
                    ? "bg-gold text-on-gold dark:text-neutral-950"
                    : "bg-surface text-neutral-300",
                )}
              >
                <CreditCard size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-bold text-sm text-neutral-100">
                  {t("creditCardTitle")}
                </div>
                <p className="text-tiny text-neutral-400 mt-0.5 leading-snug">
                  {t("creditCardDesc")}
                </p>
              </div>
            </button>

            {/* PIX (exclusivo do Brasil — oculto no idioma inglês) */}
            {!isEnglish && (
              <button
                type="button"
                onClick={() => setSelectedMethod("PIX")}
                className={cn(
                  "flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer",
                  effectiveMethod === "PIX"
                    ? "border-gold bg-gold/10 text-neutral-50 shadow-xs"
                    : "border-neutral-700 bg-card hover:border-primary/40 hover:bg-surface/50 dark:border-primary/20 dark:bg-surface/30 dark:hover:border-primary/40 dark:hover:bg-surface/50 text-neutral-300",
                )}
              >
                <div
                  className={cn(
                    "p-2 rounded-lg shrink-0 mt-0.5",
                    effectiveMethod === "PIX"
                      ? "bg-gold text-on-gold dark:text-neutral-950"
                      : "bg-surface text-neutral-300",
                  )}
                >
                  <QrCode size={18} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-neutral-100">
                    {t("pixTitle")}
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-primary/15 dark:bg-primary/20 text-primary dark:text-primary-light">
                      {t("pixBadge")}
                    </span>
                  </div>
                  <p className="text-tiny text-neutral-400 mt-0.5 leading-snug">
                    {t("pixDesc", {
                      days: selectedPlan === "MONTHLY" ? "30" : "365",
                    })}
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>

        {/* BENEFÍCIOS */}
        <div className="p-4 rounded-xl bg-surface/50 border border-neutral-700 dark:bg-surface/30 dark:border-primary/20 space-y-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-gold flex items-center gap-1.5">
            <Sparkles size={14} /> {t("whatYouGet")}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {perksList.map((perk) => (
              <div
                key={perk}
                className="flex items-start gap-2 text-tiny text-neutral-200"
              >
                <Check size={14} className="text-gold shrink-0 mt-0.5" />
                <span className="leading-tight">{perk}</span>
              </div>
            ))}
          </div>
        </div>

        {/* BOTÃO DE CONFIRMAÇÃO & REDIRECIONAMENTO */}
        <div className="flex flex-col gap-2 pt-2">
          {isEmailUnverified && (
            <div className="p-3 rounded-xl bg-gold/10 border border-gold/30 text-xs text-neutral-200 leading-relaxed mb-1">
              <strong className="text-gold font-bold">
                {t("emailWarningTitle")}
              </strong>{" "}
              {t("emailWarningDesc", {
                email: userEmail,
              })}
            </div>
          )}
          {hasActiveRecurring ? (
            <div className="flex flex-col gap-3">
              <div className="p-3.5 rounded-xl bg-gold/10 border border-gold/30 text-xs text-neutral-200 flex items-start gap-2.5">
                <Sparkles size={16} className="text-gold shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold text-gold">
                    {t("activeSubscriptionNotice")}
                  </span>
                  <p className="text-neutral-300 mt-0.5 text-tiny">
                    {t("activeSubscriptionDesc")}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isActionPending}
                onClick={openCustomerPortal}
                className={cn(
                  "w-full py-3.5 px-6 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-[transform,background-color,color,opacity] cursor-pointer",
                  "bg-gold hover:bg-gold-hover text-neutral-950 shadow-glow-gold",
                  "disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]",
                )}
              >
                <ExternalLink size={16} />
                <span>
                  {isPendingPortal
                    ? t("openingStripeBtn")
                    : t("manageStripeBtn")}
                </span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isPending || isEmailUnverified}
              onClick={handleCheckout}
              className={cn(
                "w-full py-3.5 px-6 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-[transform,background-color,color,opacity] cursor-pointer",
                "bg-gold hover:bg-gold-hover text-neutral-950 shadow-glow-gold",
                "disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]",
              )}
            >
              {isPending ? (
                <>
                  <div className="w-4 h-4 border-2 border-neutral-950 border-t-transparent rounded-full animate-spin" />
                  <span>{t("generatingSession")}</span>
                </>
              ) : (
                <>
                  <Zap size={18} className="fill-neutral-950" />
                  <span>
                    {effectiveMethod === "PIX"
                      ? t("payWithPix", { price: prices[selectedPlan] })
                      : t("subscribePlan", {
                          plan:
                            selectedPlan === "FOUNDER_ANNUAL"
                              ? t("planFounderAnnual")
                              : selectedPlan === "ANNUAL"
                                ? t("planAnnual")
                                : t("planMonthly"),
                          price: prices[selectedPlan],
                        })}
                  </span>
                </>
              )}
            </button>
          )}

          <p className="text-center text-[11px] text-neutral-400">
            {t("securityNote")}
          </p>
        </div>
      </div>
    </BaseModal>
  );
}
