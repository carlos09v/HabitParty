import {
  Bricolage_Grotesque,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { type ReactNode, Suspense } from "react";
import { AppToaster } from "@/components/layout/AppToaster";
import { CookieConsentBanner } from "@/components/layout/CookieConsentBanner";
import { LocaleSwitchWatcher } from "@/components/layout/LocaleSwitchWatcher";
import { NavigationTracker } from "@/components/layout/NavigationTracker";
import { ThemeInitializer } from "@/components/layout/ThemeInitializer";
import { ThemeInitScript } from "@/components/layout/ThemeInitScript";
import { TopProgressBar } from "@/components/layout/TopProgressBar";
import {
  APP_THEMES,
  DEFAULT_THEME_ID,
  getThemePolarity,
  toDefaultPolarityTheme,
} from "@/constants/themes";
import {
  DEFAULT_UI_STYLE,
  resolveUiStyle,
  toUiStyleAttribute,
} from "@/constants/uiStyle";
import type { AppLocale } from "@/i18n/config";
import { loadLocaleMessages, pickClientMessages } from "@/i18n/request";
import type { MessageScope } from "@/i18n/scopes";
import type { ThemeMode, UiStyle } from "@/types/ui";
import "@/app/globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-bricolage",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const ALL_THEME_IDS_PATTERN = [...APP_THEMES]
  .sort((a, b) => b.id.length - a.id.length)
  .map((item) => item.id)
  .join("|");

const LIGHT_THEME_CHECK_EXPR = APP_THEMES.filter(
  (item) => item.polarity === "light",
)
  .map((item) => `id===${JSON.stringify(item.id)}`)
  .join("||");

/**
 * Scripts inline síncronos para aplicar o tema/polaridade diretamente no `<html>`
 * antes do first paint do navegador.
 * - `THEME_INIT_SCRIPT_APP`: áreas autenticadas da aplicação (`(main)`, `(onboarding)`).
 * - `THEME_INIT_SCRIPT_DEFAULT`: áreas públicas/auth (`(public)`, `(auth)`), restritas a `dark` / `light`.
 */
const THEME_INIT_SCRIPT_APP = `(function(){try{var c=document.cookie;var d=document.documentElement;var u=c.match(/(?:^|;\\s*)uiStyle=(clean|colorful)(?:;|$)/);d.setAttribute("data-ui-style",u&&u[1]?u[1]:"clean");var m=c.match(/(?:^|;\\s*)theme=(${ALL_THEME_IDS_PATTERN})(?:;|$)/);if(m&&m[1]){var id=m[1];var pol=(${LIGHT_THEME_CHECK_EXPR})?"light":"dark";d.classList.remove("light","dark");d.classList.add(pol);d.setAttribute("data-theme",id);return;}var p=c.match(/(?:^|;\\s*)sitePolarity=(light|dark)(?:;|$)/);if(p&&p[1]){d.classList.remove("light","dark");d.classList.add(p[1]);d.setAttribute("data-theme",p[1]);}}catch(e){}})();`;

const THEME_INIT_SCRIPT_DEFAULT = `(function(){try{var c=document.cookie;var d=document.documentElement;d.setAttribute("data-ui-style","clean");var pol=null;var p=c.match(/(?:^|;\\s*)sitePolarity=(light|dark)(?:;|$)/);if(p&&p[1]){pol=p[1];}else{var m=c.match(/(?:^|;\\s*)theme=(${ALL_THEME_IDS_PATTERN})(?:;|$)/);if(m&&m[1]){var id=m[1];pol=(${LIGHT_THEME_CHECK_EXPR})?"light":"dark";}}if(pol){d.classList.remove("light","dark");d.classList.add(pol);d.setAttribute("data-theme",pol);}}catch(e){}})();`;

interface RootShellProps {
  locale: AppLocale;
  theme?: ThemeMode;
  uiStyle?: UiStyle;
  allowCustomThemes?: boolean;
  scope?: MessageScope;
  children: ReactNode;
}

export async function RootShell({
  locale,
  theme = DEFAULT_THEME_ID,
  uiStyle = DEFAULT_UI_STYLE,
  allowCustomThemes = true,
  scope = "base",
  children,
}: RootShellProps) {
  const allMessages = await loadLocaleMessages(locale);
  const clientMessages = pickClientMessages(allMessages, scope, locale);
  const initialTheme = allowCustomThemes
    ? theme
    : toDefaultPolarityTheme(theme);
  const initialUiStyle = allowCustomThemes
    ? resolveUiStyle(uiStyle)
    : DEFAULT_UI_STYLE;
  const polarity = getThemePolarity(initialTheme);
  const initScript = allowCustomThemes
    ? THEME_INIT_SCRIPT_APP
    : THEME_INIT_SCRIPT_DEFAULT;

  return (
    <html
      lang={locale}
      className={polarity}
      data-theme={initialTheme}
      data-ui-style={toUiStyleAttribute(initialUiStyle)}
      suppressHydrationWarning
    >
      <body
        className={`${plusJakarta.variable} ${bricolageGrotesque.variable} ${jetbrainsMono.variable} font-sans antialiased overflow-x-hidden`}
      >
        <ThemeInitScript script={initScript} />
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <ThemeInitializer
            theme={initialTheme}
            uiStyle={initialUiStyle}
            allowCustomThemes={allowCustomThemes}
          />
          <TopProgressBar />
          <LocaleSwitchWatcher />
          <Suspense fallback={null}>
            <NavigationTracker />
          </Suspense>
          {children}
          <AppToaster />
          <CookieConsentBanner />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
