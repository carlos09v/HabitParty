"use client";

import { CheckCircle2, Mail, RotateCw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { requestPasswordReset } from "@/actions/auth";
import { AuthFormAlert } from "@/components/auth/AuthFormAlert";
import {
  TurnstileWidget,
  useTurnstileField,
} from "@/components/auth/TurnstileWidget";
import { Input } from "@/components/ui/Input";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { validateEmail } from "@/utils/validators";

export function ForgotPasswordForm() {
  const t = useTranslations("auth.forgotPassword");
  const tValidation = useTranslations("auth.validation");
  const [isPending, startTransition] = useTransition();
  const emailRef = useRef<HTMLInputElement>(null);

  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const turnstile = useTurnstileField();

  const emailValidation = validateEmail(email);
  const emailError =
    touched && !emailValidation.isValid && emailValidation.errorKey
      ? tValidation(emailValidation.errorKey)
      : undefined;

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setTouched(true);
    setFormError(null);

    if (!validateEmail(email).isValid) {
      emailRef.current?.focus();
      return;
    }

    if (!turnstile.validate()) {
      return;
    }

    startTransition(async () => {
      try {
        const result = await requestPasswordReset(
          email,
          turnstile.token || undefined,
        );

        if (!result.success) {
          setFormError(result.error);
          toast.error(result.error);
          turnstile.reset();
          return;
        }

        setIsSubmitted(true);
        toast.success(t("instructionsSentToast"));
      } catch {
        const fallbackError = t("connectionError");
        setFormError(fallbackError);
        toast.error(fallbackError);
        turnstile.reset();
      }
    });
  };

  if (isSubmitted) {
    return (
      <div className="flex flex-col gap-6 w-full animate-in fade-in duration-300">
        <div className="rounded-xl border border-neutral-700 bg-surface/60 dark:border-primary/40 dark:bg-primary-dark/30 p-6 flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/35 dark:bg-gold/10 dark:border-gold/40 flex items-center justify-center text-gold-ink dark:text-gold shadow-none dark:shadow-glow-gold-sm">
            <CheckCircle2 size={26} aria-hidden="true" />
          </div>

          <h2 className="text-lg font-bold text-neutral-50">
            {t("emailSentTitle")}
          </h2>

          <p className="text-sm text-neutral-300 leading-relaxed max-w-sm">
            {t("emailSentBody", { email })}
          </p>

          <p className="text-xs text-neutral-400 mt-1">{t("checkSpam")}</p>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              turnstile.reset();
              setIsSubmitted(false);
            }}
            className="w-full py-3 px-4 rounded-lg border border-neutral-700 hover:border-neutral-500 text-sm font-semibold text-neutral-300 hover:text-neutral-100 bg-surface hover:bg-surface-hover dark:bg-transparent dark:hover:bg-white/5 transition-colors flex items-center justify-center gap-2 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <RotateCw size={16} aria-hidden="true" />
            {t("tryAnotherEmail")}
          </button>

          <Link
            href="/signIn"
            className="w-full text-center py-2 text-sm text-neutral-400 hover:text-primary dark:hover:text-gold transition-colors rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {t("backToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-4 w-full"
    >
      <AuthFormAlert message={formError} />

      <Input
        ref={emailRef}
        label={t("emailLabel")}
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          if (formError) setFormError(null);
        }}
        onBlur={() => setTouched(true)}
        error={emailError}
        placeholder={t("emailPlaceholder")}
        icon={<Mail size={18} aria-hidden="true" />}
        required
        disabled={isPending}
      />

      <TurnstileWidget {...turnstile.widgetProps} />

      <SubmitButton
        isPending={isPending}
        loadingText={t("submitting")}
        className="mt-2"
      >
        {t("submit")}
      </SubmitButton>
    </form>
  );
}
