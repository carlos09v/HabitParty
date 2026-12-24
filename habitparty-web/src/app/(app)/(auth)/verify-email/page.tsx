import { ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { VerifyEmailConfirmCard } from "@/components/auth/VerifyEmailConfirmCard";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.verifyEmail.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

interface VerifyEmailPageProps {
  searchParams: Promise<{ token?: string }>;
}

function VerifyEmailErrorState({
  title,
  description,
  ctaLabel,
}: {
  title: string;
  description: string;
  ctaLabel: string;
}) {
  return (
    <div className="flex flex-col items-center text-center gap-6 w-full animate-in fade-in duration-300">
      <div className="w-14 h-14 rounded-2xl bg-danger-500/15 border border-danger-500/35 flex items-center justify-center text-danger-400">
        <ShieldAlert size={28} aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="display-heading text-2xl sm:text-[1.75rem] font-bold tracking-[-0.025em] text-neutral-50">
          {title}
        </h1>
        <p className="editorial-prose text-sm text-neutral-300 leading-relaxed">
          {description}
        </p>
      </div>
      <Link
        href="/dashboard"
        className="w-full py-3.5 px-6 rounded-xl bg-gold hover:bg-gold-hover active:bg-gold-pressed text-on-gold font-bold transition-colors text-center outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {ctaLabel}
      </Link>
    </div>
  );
}

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  const [resolvedParams, t] = await Promise.all([
    searchParams,
    getTranslations("auth.verifyEmail"),
  ]);
  const cleanToken = resolvedParams.token?.trim();

  if (!cleanToken || cleanToken.length > 255) {
    return (
      <VerifyEmailErrorState
        title={t("errorTitle")}
        description={t("invalidTokenDesc")}
        ctaLabel={t("backToHabitParty")}
      />
    );
  }

  // Confirmação explícita no cliente (POST) evita consumo do token de uso único por prefetches/scanners de e-mail em GET SSR
  return <VerifyEmailConfirmCard token={cleanToken} />;
}
