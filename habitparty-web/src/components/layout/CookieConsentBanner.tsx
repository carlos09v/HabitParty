"use client";

import { Cookie, ShieldCheck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

const COOKIE_CONSENT_KEY = "habitparty_cookie_consent";

/**
 * Banner informativo de cookies estritamente essenciais e conformidade com a LGPD.
 * Como o HabitParty utiliza apenas cookies necessários para autenticação e preferências,
 * este componente foca na transparência sem bloquear o fluxo do usuário.
 */
export function CookieConsentBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const t = useTranslations("cookieBanner");

  useEffect(() => {
    try {
      const hasConsented = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!hasConsented) {
        setIsVisible(true);
      }
    } catch {
      // Caso localStorage esteja desativado ou bloqueado no navegador
      setIsVisible(true);
    }
  }, []);

  const handleAccept = () => {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, "accepted");
    } catch {
      // Falha silenciosa em navegadores com restrições estritas de storage
    }
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <aside
      data-cookie-banner-visible="true"
      aria-label={t("ariaLabel")}
      className="cookie-consent-banner fixed bottom-4 left-4 right-4 sm:left-6 sm:right-auto xl:left-auto xl:right-6 sm:max-w-md z-50 pointer-events-auto animate-in fade-in slide-in-from-bottom-5 duration-300"
    >
      <div className="relative p-4 sm:p-5 rounded-2xl bg-card dark:bg-surface border border-neutral-700 dark:border-primary/40 shadow-card-active dark:shadow-2xl flex flex-col gap-3.5 text-neutral-100">
        <button
          type="button"
          onClick={handleAccept}
          className="absolute top-2.5 right-2.5 text-neutral-400 hover:text-neutral-200 transition-colors p-2 rounded-md hover:bg-surface-hover dark:hover:bg-white/5 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
          aria-label={t("closeAriaLabel")}
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div className="flex items-start gap-3.5 pr-7">
          <div className="p-2.5 rounded-xl bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold shrink-0 border border-amber-500/30 dark:border-gold/30 shadow-glow-gold-xs">
            <Cookie size={22} aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex items-center flex-wrap gap-1.5">
              <p className="text-body-s font-bold text-neutral-50">
                {t("title")}
              </p>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded-full">
                <ShieldCheck size={11} aria-hidden="true" />
                {t("badge")}
              </span>
            </div>
            <p className="text-neutral-300 text-xs leading-relaxed">
              {t("description")}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-neutral-700 dark:border-white/10">
          <button
            type="button"
            onClick={handleAccept}
            className="px-4 py-2 rounded-lg bg-gold hover:bg-gold-hover text-on-gold font-bold text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card shadow-sm cursor-pointer"
          >
            {t("acceptButton")}
          </button>
        </div>
      </div>
    </aside>
  );
}
