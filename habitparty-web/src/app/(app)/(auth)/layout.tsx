import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { AuthGlassShowcase } from "@/components/auth/AuthGlassShowcase";
import { LanguageToggleBtn } from "@/components/layout/LanguageToggleBtn";
import { ThemeInitializer } from "@/components/layout/ThemeInitializer";
import { ThemeToggleBtn } from "@/components/layout/ThemeToggleBtn";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SkipLink } from "@/components/ui/SkipLink";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";

export const instant = false;

export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [t, tUi, locale] = await Promise.all([
    getTranslations("auth.layout"),
    getTranslations("ui"),
    getLocale(),
  ]);

  return (
    <ScopedIntlProvider scope="auth">
      <ThemeInitializer allowCustomThemes={false} />
      <SkipLink label={tUi("skipToContent")} />

      <div className="relative min-h-[100dvh] w-full flex bg-background overflow-x-clip">
        {/* LADO ESQUERDO: Branding + Formulário focado (modo Operate) */}
        <div className="w-full lg:w-[54%] xl:w-1/2 min-h-[100dvh] flex flex-col justify-between px-5 py-4 sm:px-8 sm:py-6 lg:px-10 lg:py-6 xl:px-14 xl:py-8 relative z-10">
          {/* Top bar: Logo + cluster Liquid Glass de Idioma e Tema */}
          <header className="flex items-center justify-between gap-3 w-full max-w-[464px] mx-auto">
            <Link
              href={`/${locale}`}
              aria-label={t("backToHome")}
              className="inline-block shrink-0 rounded-lg transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <BrandLogo
                alt="HabitParty"
                width={184}
                height={40}
                className="w-auto h-7 sm:h-8"
                priority
              />
            </Link>

            <div className="liquid-glass-pill inline-flex items-center gap-0.5 rounded-full p-1 shrink-0">
              <LanguageToggleBtn
                variant="icon"
                className="h-8 rounded-full border-0 bg-transparent shadow-none hover:bg-surface-hover/80 dark:border-0 dark:bg-transparent dark:hover:bg-white/10"
              />
              <span
                aria-hidden="true"
                className="h-4 w-px bg-neutral-600/50 dark:bg-white/12"
              />
              <ThemeToggleBtn
                variant="icon"
                className="h-8 w-8 rounded-full border-0 bg-transparent shadow-none hover:bg-surface-hover/80 dark:border-0 dark:bg-transparent dark:hover:bg-white/10"
              />
            </div>
          </header>

          {/* Container de Formulário */}
          <main
            id="main-content"
            tabIndex={-1}
            className="w-full max-w-[464px] mx-auto my-auto py-4 sm:py-5 outline-hidden"
          >
            {children}
          </main>

          {/* Rodapé sutil com respiro inferior garantido */}
          <footer className="w-full max-w-[464px] mx-auto pt-4 pb-4 text-xs text-neutral-400 text-center lg:text-left">
            {t("copyright", { year: new Date().getFullYear() })}
          </footer>
        </div>

        {/* LADO DIREITO: Palco Atmosférico Liquid Glass sobre a Galáxia */}
        <AuthGlassShowcase />
      </div>
    </ScopedIntlProvider>
  );
}
