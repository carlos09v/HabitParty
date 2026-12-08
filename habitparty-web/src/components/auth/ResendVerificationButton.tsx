"use client";

import { CheckCircle2, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { resendVerificationEmailAction } from "@/actions/auth";
import { cn } from "@/utils";

const RESEND_COOLDOWN_SECONDS = 60;

// Sincroniza o cooldown entre múltiplas instâncias montadas na mesma página
// (ex.: EmailVerificationBanner no topo e 5º passo opcional em DashboardOnboardingGuide).
let sharedCooldownUntilMs = 0;
const cooldownListeners = new Set<() => void>();

function readRemainingCooldownSeconds(): number {
  if (sharedCooldownUntilMs <= 0) return 0;
  const diffMs = sharedCooldownUntilMs - Date.now();
  return diffMs > 0 ? Math.ceil(diffMs / 1000) : 0;
}

function broadcastCooldownChange(): void {
  for (const listener of cooldownListeners) {
    listener();
  }
}

function startSharedResendCooldown(): void {
  sharedCooldownUntilMs = Date.now() + RESEND_COOLDOWN_SECONDS * 1000;
  broadcastCooldownChange();
}

export function resetResendVerificationCooldown(): void {
  sharedCooldownUntilMs = 0;
  broadcastCooldownChange();
}

interface ResendVerificationButtonProps {
  email?: string;
}

export function ResendVerificationButton({
  email,
}: ResendVerificationButtonProps) {
  const t = useTranslations("emailVerificationBanner");
  const [isPending, startTransition] = useTransition();
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    const sync = () => {
      setCooldownSeconds(readRemainingCooldownSeconds());
    };
    sync();
    cooldownListeners.add(sync);
    return () => {
      cooldownListeners.delete(sync);
    };
  }, []);

  const isCoolingDown = cooldownSeconds > 0;

  useEffect(() => {
    if (!isCoolingDown) return;
    const timer = window.setInterval(() => {
      const remaining = readRemainingCooldownSeconds();
      setCooldownSeconds(remaining);
      if (remaining <= 0) {
        sharedCooldownUntilMs = 0;
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isCoolingDown]);

  const handleResend = () => {
    startTransition(async () => {
      try {
        const res = await resendVerificationEmailAction();
        if (res.success) {
          startSharedResendCooldown();
          toast.success(
            t("resendSuccessToast", {
              target: email || t("resendDefaultTarget"),
            }),
          );
        } else {
          toast.error(res.error || t("resendErrorToast"));
        }
      } catch {
        toast.error(t("resendErrorToast"));
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleResend}
      disabled={isPending || isCoolingDown}
      className={cn(
        "shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer border outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        isCoolingDown
          ? "border-success-500/40 bg-success-500/15 text-success-400 cursor-default"
          : "border-gold/40 bg-gold text-on-gold hover:bg-gold-hover",
        "disabled:opacity-70 disabled:cursor-not-allowed",
      )}
    >
      {isCoolingDown ? (
        <>
          <CheckCircle2 size={13} aria-hidden="true" />
          <span>{t("resendCooldown", { seconds: cooldownSeconds })}</span>
        </>
      ) : (
        <>
          <RefreshCw
            size={13}
            aria-hidden="true"
            className={cn(isPending && "animate-spin")}
          />
          <span>{isPending ? t("sending") : t("resendButton")}</span>
        </>
      )}
    </button>
  );
}
