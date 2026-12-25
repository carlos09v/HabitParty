import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { ACCESS_COOKIE_NAME, readJwtExpiresInMs } from "@/api/jwtUtils";
import { SessionKeepAlive } from "@/components/auth/SessionKeepAlive";
import { LanguageToggleBtn } from "@/components/layout/LanguageToggleBtn";
import { ThemeInitializer } from "@/components/layout/ThemeInitializer";
import { ThemeToggleBtn } from "@/components/layout/ThemeToggleBtn";
import { OnboardingSignOutButton } from "@/components/onboarding/OnboardingSignOutButton";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SkipLink } from "@/components/ui/SkipLink";
import { getDefaultThemeForPolarity } from "@/constants/themes";
import { DEFAULT_UI_STYLE } from "@/constants/uiStyle";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import {
  getOptionalThemeCookie,
  getOptionalUiStyleCookie,
  getSitePolarity,
} from "@/utils/cookies";

export const instant = false;

export default async function OnboardingLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [cookieStore, t, tUi, cookieTheme, sitePolarity, cookieUiStyle] =
    await Promise.all([
      cookies(),
      getTranslations("onboarding.layout"),
      getTranslations("ui"),
      getOptionalThemeCookie(),
      getSitePolarity(),
      getOptionalUiStyleCookie(),
    ]);
  const initialTheme = cookieTheme ?? getDefaultThemeForPolarity(sitePolarity);
  const initialUiStyle = cookieUiStyle ?? DEFAULT_UI_STYLE;
  const sessionExpiresInMs = readJwtExpiresInMs(
    cookieStore.get(ACCESS_COOKIE_NAME)?.value,
  );

  return (
    <ScopedIntlProvider scope="onboarding">
      <ThemeInitializer
        theme={initialTheme}
        uiStyle={initialUiStyle}
        allowCustomThemes={true}
      />
      <SessionKeepAlive initialExpiresInMs={sessionExpiresInMs} />
      <SkipLink label={tUi("skipToContent")} />

      <div className="relative min-h-[100dvh] w-full flex flex-col justify-between bg-background overflow-x-clip custom-scrollbar">
        {/* Orbes de luz cósmicos sutis */}
        <div
          aria-hidden="true"
          className="cosmic-ambient-onboarding absolute inset-0 pointer-events-none z-0"
        />

        {/* TOP HEADER: Branding, Indicador de Etapa, Preferências e Sair */}
        <header className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 pt-3 sm:pt-4 pb-1.5 flex items-center justify-between gap-2 shrink-0">
          <div className="inline-flex items-center shrink-0">
            <BrandLogo
              alt="HabitParty"
              width={200}
              height={44}
              className="w-auto h-7 sm:h-9 lg:h-10"
              priority
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-surface/75 dark:bg-white/[0.04] border border-neutral-700/75 dark:border-white/12 text-label-g text-neutral-300 whitespace-nowrap">
              <span className="font-semibold text-neutral-100 dark:text-neutral-200">
                {t("headerBadge")}
              </span>
              <span aria-hidden="true" className="text-neutral-400">
                •
              </span>
              <span className="text-neutral-400">{t("quickSetupHint")}</span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <LanguageToggleBtn variant="icon" />
              <ThemeToggleBtn variant="icon" />
              <OnboardingSignOutButton
                label={t("signOut")}
                ariaLabel={t("signOutAria")}
              />
            </div>
          </div>
        </header>

        {/* ÁREA PRINCIPAL */}
        <main
          id="main-content"
          tabIndex={-1}
          className="relative z-10 flex-1 min-h-0 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 flex flex-col py-2 outline-hidden"
        >
          {children}
        </main>

        {/* RODAPÉ DISCRETO */}
        <footer className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 pt-2.5 pb-20 sm:pb-3 text-center text-xs text-neutral-400 shrink-0">
          {t("copyright", { year: new Date().getFullYear() })}
        </footer>
      </div>
    </ScopedIntlProvider>
  );
}
