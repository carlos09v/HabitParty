"use client";

import {
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  Flame,
  Loader2,
  QrCode,
  Shield,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  createCheckoutSessionAction,
  getFoundersQuotaAction,
} from "@/actions/paymentActions";
import { APP_ACTION_PRIMARY } from "@/components/ui/appActionStyles";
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
import { hasCancelableStripeSubscription } from "@/utils/subscription";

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
  const hasCancelableStripe = useUserStore((s) =>
    hasCancelableStripeSubscription(s.user),
  );
  const isPastDue = useUserStore(
    (s) => s.user?.subscriptionStatus === "PAST_DUE",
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
      borderColor="border-neutral-700/80 dark:border-white/14"
      preventClose={isActionPending}
      headerIcon={<Crown size={18} aria-hidden="true" />}
      headerIconClassName="bg-amber-500/12 dark:bg-gold/15 border-amber-500/35 dark:border-gold/30 text-gold-ink dark:text-gold"
      title={t("modalTitle")}
      description={t("modalSubtitle")}
    >
      <div className="flex flex-col gap-5 pt-3 border-t border-neutral-700/65 dark:border-white/10">
        {/* SELEÇÃO DO PLANO: MEMBRO FUNDADOR (SE DISPONÍVEL OU PARA RENOVAÇÃO DE FUNDADOR), ANUAL OU MENSAL */}
        <fieldset className="m-0 p-0 border-0">
          <legend className="sr-only">{t("modalTitle")}</legend>
          <div
            className={cn(
              "grid gap-1.5 p-1.5 bg-surface/85 dark:bg-black/25 border border-neutral-700/75 dark:border-white/12 rounded-2xl",
              isFounderAvailable ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2",
            )}
          >
            {isFounderAvailable && (
              <button
                type="button"
                aria-pressed={selectedPlan === "FOUNDER_ANNUAL"}
                onClick={() => setSelectedPlan("FOUNDER_ANNUAL")}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-xl border transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  selectedPlan === "FOUNDER_ANNUAL"
                    ? "bg-primary text-on-primary border-transparent"
                    : "border-transparent text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/6",
                )}
              >
                <span
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-tiny font-semibold tabular-nums mb-1 border",
                    selectedPlan === "FOUNDER_ANNUAL"
                      ? "bg-white/15 border-white/25 text-on-primary"
                      : "bg-amber-500/12 dark:bg-gold/15 border-amber-500/35 dark:border-gold/30 text-gold-ink dark:text-gold",
                  )}
                >
                  {isFounder ? (
                    t("founderRenewBadge")
                  ) : (
                    <>
                      <Flame className="size-2.5 shrink-0" aria-hidden="true" />
                      {t("remainingSlots", { count: remainingSlots })}
                    </>
                  )}
                </span>
                <span className="text-xs font-semibold">
                  {t("founderAnnual")}
                </span>
                <span className="metric-value text-base mt-0.5">
                  {prices.FOUNDER_ANNUAL}
                </span>
                <span
                  className={cn(
                    "text-tiny mt-0.5",
                    selectedPlan === "FOUNDER_ANNUAL"
                      ? "text-white/85"
                      : "text-neutral-400",
                  )}
                >
                  {t("founderPeriod")}
                </span>
              </button>
            )}

            <button
              type="button"
              aria-pressed={selectedPlan === "MONTHLY"}
              onClick={() => setSelectedPlan("MONTHLY")}
              className={cn(
                "flex flex-col items-center justify-center p-3 rounded-xl border transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                selectedPlan === "MONTHLY"
                  ? "bg-primary text-on-primary border-transparent"
                  : "border-transparent text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/6",
              )}
            >
              <span className="text-xs font-semibold">{t("monthlyPlan")}</span>
              <span className="metric-value text-base mt-0.5">
                {prices.MONTHLY}
              </span>
              <span
                className={cn(
                  "text-tiny mt-0.5",
                  selectedPlan === "MONTHLY"
                    ? "text-white/85"
                    : "text-neutral-400",
                )}
              >
                {t("monthlyPeriod")}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={selectedPlan === "ANNUAL"}
              onClick={() => setSelectedPlan("ANNUAL")}
              className={cn(
                "flex flex-col items-center justify-center p-3 rounded-xl border transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                selectedPlan === "ANNUAL"
                  ? "bg-primary text-on-primary border-transparent"
                  : "border-transparent text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/6",
              )}
            >
              <span className="text-xs font-semibold">{t("annualPlan")}</span>
              <span className="metric-value text-base mt-0.5">
                {prices.ANNUAL}
              </span>
              <span
                className={cn(
                  "text-tiny mt-0.5",
                  selectedPlan === "ANNUAL"
                    ? "text-white/85"
                    : "text-neutral-400",
                )}
              >
                {t("annualPeriod")}
              </span>
            </button>
          </div>
        </fieldset>

        {/* CALLOUT PARA MEMBROS FUNDADORES */}
        {selectedPlan === "FOUNDER_ANNUAL" && (
          <div className="p-3.5 rounded-xl bg-amber-500/[0.08] dark:bg-gold/[0.08] border border-amber-500/35 dark:border-gold/30 flex items-center gap-3">
            <div className="size-9 rounded-lg bg-amber-500/15 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/30 flex items-center justify-center shrink-0 text-gold-ink dark:text-gold">
              <Shield className="size-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-gold-ink dark:text-gold block">
                {t("founderCalloutTitle")}
              </span>
              <p className="text-label-g text-neutral-300 leading-snug mt-0.5">
                {t("founderCalloutDesc")}
              </p>
            </div>
          </div>
        )}

        {/* FORMA DE PAGAMENTO: CARTÃO RECORRENTE OU PIX AVULSO */}
        <div className="flex flex-col gap-2">
          <span className="text-xs font-bold text-neutral-200">
            {t("paymentMethodTitle")}
          </span>
          <div
            className={cn(
              "grid grid-cols-1 gap-2.5",
              !isEnglish && "sm:grid-cols-2",
            )}
          >
            {/* CARTÃO */}
            <button
              type="button"
              aria-pressed={effectiveMethod === "CREDIT_CARD"}
              onClick={() => setSelectedMethod("CREDIT_CARD")}
              className={cn(
                "flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                effectiveMethod === "CREDIT_CARD"
                  ? "border-primary/70 dark:border-primary-light/70 bg-primary/10 dark:bg-primary/20 text-neutral-50"
                  : "border-neutral-700/75 bg-card hover:border-primary/45 hover:bg-card-hover dark:border-white/12 dark:bg-surface/45 dark:hover:border-white/25 dark:hover:bg-surface/70 text-neutral-300",
              )}
            >
              <div
                className={cn(
                  "p-2 rounded-lg shrink-0 mt-0.5 transition-colors",
                  effectiveMethod === "CREDIT_CARD"
                    ? "bg-primary text-on-primary"
                    : "bg-surface dark:bg-white/[0.06] text-neutral-300",
                )}
              >
                <CreditCard size={17} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-bold text-sm text-neutral-100">
                  {t("creditCardTitle")}
                </div>
                <p className="text-label-g text-neutral-400 mt-0.5 leading-snug">
                  {t("creditCardDesc")}
                </p>
              </div>
            </button>

            {/* PIX (exclusivo do Brasil — oculto no idioma inglês) */}
            {!isEnglish && (
              <button
                type="button"
                aria-pressed={effectiveMethod === "PIX"}
                onClick={() => setSelectedMethod("PIX")}
                className={cn(
                  "flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  effectiveMethod === "PIX"
                    ? "border-primary/70 dark:border-primary-light/70 bg-primary/10 dark:bg-primary/20 text-neutral-50"
                    : "border-neutral-700/75 bg-card hover:border-primary/45 hover:bg-card-hover dark:border-white/12 dark:bg-surface/45 dark:hover:border-white/25 dark:hover:bg-surface/70 text-neutral-300",
                )}
              >
                <div
                  className={cn(
                    "p-2 rounded-lg shrink-0 mt-0.5 transition-colors",
                    effectiveMethod === "PIX"
                      ? "bg-primary text-on-primary"
                      : "bg-surface dark:bg-white/[0.06] text-neutral-300",
                  )}
                >
                  <QrCode size={17} aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-neutral-100">
                    {t("pixTitle")}
                    <span className="px-1.5 py-0.5 rounded text-tiny font-semibold bg-primary/15 dark:bg-primary/25 text-primary dark:text-primary-light">
                      {t("pixBadge")}
                    </span>
                  </div>
                  <p className="text-label-g text-neutral-400 mt-0.5 leading-snug">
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
        <div className="p-4 rounded-xl bg-surface/55 dark:bg-white/[0.03] border border-neutral-700/75 dark:border-white/12 space-y-2.5">
          <span className="text-xs font-bold text-gold-ink dark:text-gold flex items-center gap-1.5">
            <Crown size={14} aria-hidden="true" className="shrink-0" />
            {t("whatYouGet")}
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {perksList.map((perk) => (
              <div
                key={perk}
                className="flex items-start gap-2 text-label-g text-neutral-200"
              >
                <Check
                  size={14}
                  aria-hidden="true"
                  className="text-success-400 shrink-0 mt-0.5"
                />
                <span className="leading-snug">{perk}</span>
              </div>
            ))}
          </div>
        </div>

        {/* BOTÃO DE CONFIRMAÇÃO & REDIRECIONAMENTO */}
        <div className="flex flex-col gap-2 pt-1">
          {isEmailUnverified && (
            <div className="p-3 rounded-xl bg-amber-500/10 dark:bg-gold/10 border border-amber-500/35 dark:border-gold/30 text-xs text-neutral-200 leading-relaxed mb-1">
              <strong className="text-gold-ink dark:text-gold font-bold">
                {t("emailWarningTitle")}
              </strong>{" "}
              {t("emailWarningDesc", {
                email: userEmail,
              })}
            </div>
          )}
          {effectiveMethod === "CREDIT_CARD" && hasCancelableStripe ? (
            <div className="flex flex-col gap-3">
              <div className="p-3.5 rounded-xl bg-amber-500/10 dark:bg-gold/10 border border-amber-500/35 dark:border-gold/30 text-xs text-neutral-200 flex items-start gap-2.5">
                <ShieldCheck
                  size={16}
                  aria-hidden="true"
                  className="text-gold-ink dark:text-gold shrink-0 mt-0.5"
                />
                <div className="leading-relaxed">
                  <span className="font-bold text-gold-ink dark:text-gold">
                    {isPastDue
                      ? t("pastDueSubscriptionNotice")
                      : t("activeSubscriptionNotice")}
                  </span>
                  <p className="text-neutral-300 mt-0.5 text-label-g leading-snug">
                    {isPastDue
                      ? t("pastDueSubscriptionDesc")
                      : t("activeSubscriptionDesc")}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isActionPending}
                onClick={openCustomerPortal}
                className={cn(
                  APP_ACTION_PRIMARY,
                  "w-full justify-center py-3 px-5 rounded-xl text-sm sm:text-base",
                )}
              >
                {isPendingPortal ? (
                  <Loader2
                    size={16}
                    aria-hidden="true"
                    className="motion-safe:animate-spin text-on-gold shrink-0"
                  />
                ) : (
                  <ExternalLink
                    size={16}
                    aria-hidden="true"
                    className="text-on-gold shrink-0"
                  />
                )}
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
                APP_ACTION_PRIMARY,
                "w-full justify-center py-3 px-5 rounded-xl text-sm sm:text-base",
              )}
            >
              {isPending ? (
                <>
                  <Loader2
                    size={17}
                    aria-hidden="true"
                    className="motion-safe:animate-spin text-on-gold shrink-0"
                  />
                  <span>{t("generatingSession")}</span>
                </>
              ) : (
                <>
                  <Zap
                    size={17}
                    aria-hidden="true"
                    className="text-on-gold shrink-0"
                  />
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

          <p className="text-center text-label-g text-neutral-400">
            {t("securityNote")}
          </p>
        </div>
      </div>
    </BaseModal>
  );
}
