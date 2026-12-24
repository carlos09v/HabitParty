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
import { EMAIL_MAX_LENGTH, validateEmail } from "@/utils/validators";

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
        <div className="rounded-2xl border border-neutral-700/80 bg-surface/60 dark:border-white/10 dark:bg-surface/55 p-6 flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/35 dark:bg-gold/10 dark:border-gold/35 flex items-center justify-center text-gold-ink dark:text-gold">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>

          <h2 className="display-heading text-xl font-bold text-neutral-50">
            {t("emailSentTitle")}
          </h2>

          <p className="editorial-prose text-sm text-neutral-300 leading-relaxed max-w-sm">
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
            className="w-full py-3 px-4 rounded-xl border border-neutral-700 hover:border-neutral-500 text-sm font-semibold text-neutral-200 hover:text-neutral-50 bg-surface hover:bg-surface-hover dark:border-white/15 dark:bg-white/[0.05] dark:hover:bg-white/[0.1] transition-colors flex items-center justify-center gap-2 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <RotateCw size={16} aria-hidden="true" />
            {t("tryAnotherEmail")}
          </button>

          <Link
            href="/signIn"
            className="w-full text-center py-2 text-sm text-neutral-400 hover:text-primary dark:hover:text-gold transition-colors rounded-md outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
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
        surface="auth"
        label={t("emailLabel")}
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        maxLength={EMAIL_MAX_LENGTH}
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
        variant="gold"
        isPending={isPending}
        loadingText={t("submitting")}
        className="mt-1"
      >
        {t("submit")}
      </SubmitButton>
    </form>
  );
}
