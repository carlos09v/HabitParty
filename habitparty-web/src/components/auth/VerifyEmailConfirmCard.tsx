"use client";

import { CheckCircle2, MailCheck, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import {
  redirectAfterEmailVerificationAction,
  verifyEmailAction,
} from "@/actions/auth";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { isNextRedirectError } from "@/utils/authRedirect";

interface VerifyEmailConfirmCardProps {
  token: string;
}

export function VerifyEmailConfirmCard({ token }: VerifyEmailConfirmCardProps) {
  const t = useTranslations("auth.verifyEmail");
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleConfirm = () => {
    if (isPending || status !== "idle") return;
    startTransition(async () => {
      try {
        const result = await verifyEmailAction(token);
        if (!result.success) {
          setErrorMessage(result.error || t("fallbackError"));
          setStatus("error");
          return;
        }
        setStatus("success");
      } catch (err) {
        if (isNextRedirectError(err)) return;
        setErrorMessage(t("fallbackError"));
        setStatus("error");
      }
    });
  };

  if (status === "error") {
    return (
      <div className="flex flex-col items-center text-center gap-6 w-full animate-in fade-in duration-300">
        <div className="w-14 h-14 rounded-2xl bg-danger-500/15 border border-danger-500/35 flex items-center justify-center text-danger-400">
          <ShieldAlert size={28} aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="display-heading text-2xl sm:text-[1.75rem] font-bold tracking-[-0.025em] text-neutral-50">
            {t("errorTitle")}
          </h1>
          <p className="editorial-prose text-sm text-neutral-300 leading-relaxed">
            {errorMessage || t("fallbackError")}
          </p>
        </div>
        <Link
          href="/dashboard"
          className="w-full py-3.5 px-6 rounded-xl bg-gold hover:bg-gold-hover active:bg-gold-pressed text-on-gold font-bold transition-colors text-center outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {t("backToHabitParty")}
        </Link>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex flex-col items-center text-center gap-6 w-full animate-in fade-in duration-300">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-800 dark:text-emerald-400">
          <CheckCircle2 size={28} aria-hidden="true" />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="display-heading text-2xl sm:text-[1.75rem] font-bold tracking-[-0.025em] text-neutral-50">
            {t("successTitle")}
          </h1>
          <p className="editorial-prose text-sm text-neutral-300 leading-relaxed">
            {t("successDesc")}
          </p>
        </div>
        <form action={redirectAfterEmailVerificationAction} className="w-full">
          <button
            type="submit"
            className="w-full py-3.5 px-6 rounded-xl bg-gold hover:bg-gold-hover active:bg-gold-pressed text-on-gold font-bold transition-colors text-center cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            {t("continueToApp")}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center gap-6 w-full animate-in fade-in duration-300">
      <div className="w-14 h-14 rounded-2xl bg-amber-500/15 dark:bg-gold/15 border border-amber-500/35 dark:border-gold/35 flex items-center justify-center text-gold-ink dark:text-gold">
        <MailCheck size={28} aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="display-heading text-2xl sm:text-[1.75rem] font-bold tracking-[-0.025em] text-neutral-50">
          {t("confirmTitle")}
        </h1>
        <p className="editorial-prose text-sm text-neutral-300 leading-relaxed">
          {t("confirmDesc")}
        </p>
      </div>
      <SubmitButton
        type="button"
        variant="gold"
        isPending={isPending}
        loadingText={t("confirmingButton")}
        onClick={handleConfirm}
        className="w-full"
      >
        {t("confirmButton")}
      </SubmitButton>
    </div>
  );
}
