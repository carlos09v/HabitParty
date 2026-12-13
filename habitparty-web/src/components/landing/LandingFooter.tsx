import { Bug, GitBranch, Mail } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { LanguageToggleBtn } from "@/components/layout/LanguageToggleBtn";
import { ThemeToggleBtn } from "@/components/layout/ThemeToggleBtn";
import { BrandLogo } from "@/components/ui/BrandLogo";
import {
  LANDING_ANCHORS,
  LANDING_NAV_LINK_CONFIGS,
  SUPPORT_LINKS,
} from "@/constants/landing";

export function LandingFooter() {
  const currentYear = new Date().getFullYear();
  const locale = useLocale();
  const t = useTranslations("landing.footer");
  const tNav = useTranslations("landing.navbar");

  return (
    <footer className="landing-section-deferred border-t border-neutral-700/75 dark:border-white/[0.08] bg-card/60 dark:bg-background pt-16 pb-12 relative z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
          {/* Coluna 1: Marca */}
          <div className="lg:col-span-2 space-y-4">
            <Link
              href={`/${locale}`}
              aria-label={tNav("homeAria")}
              className="inline-block rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <BrandLogo
                alt="HabitParty"
                width={150}
                height={34}
                className="w-auto h-8"
              />
            </Link>
            <p className="editorial-prose text-sm text-neutral-300 max-w-sm leading-relaxed">
              {t("brandDescription")}
            </p>
            <div className="flex items-center flex-wrap gap-2.5 pt-1">
              <a
                href={SUPPORT_LINKS.githubRepo}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface/80 hover:bg-surface-hover dark:bg-white/[0.04] dark:hover:bg-white/[0.09] border border-neutral-700/75 dark:border-white/10 text-xs font-medium text-neutral-300 hover:text-neutral-50 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                aria-label={t("githubAria")}
              >
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                <span>GitHub</span>
              </a>
              <a
                href={SUPPORT_LINKS.contactMailto}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface/80 hover:bg-surface-hover dark:bg-white/[0.04] dark:hover:bg-white/[0.09] border border-neutral-700/75 dark:border-white/10 text-xs font-medium text-neutral-300 hover:text-neutral-50 transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <Mail
                  className="w-3.5 h-3.5 text-neutral-400"
                  aria-hidden="true"
                />
                <span>{SUPPORT_LINKS.contactEmail}</span>
              </a>
            </div>
          </div>

          {/* Coluna 2: Navegação (mantém todos os 6 links, incluindo Roadmap) */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-400 mb-4">
              {t("exploreTitle")}
            </h2>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              {LANDING_NAV_LINK_CONFIGS.map((link) => (
                <li key={link.id}>
                  <a
                    href={link.href}
                    className="hover:text-neutral-50 transition-colors rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    {tNav(`links.${link.id}`)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Coluna 3: Acesso */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-400 mb-4">
              {t("accessTitle")}
            </h2>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li>
                <Link
                  href="/signIn"
                  className="hover:text-neutral-50 transition-colors rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {t("signInLink")}
                </Link>
              </li>
              <li>
                <Link
                  href="/signUp"
                  className="hover:text-neutral-50 transition-colors rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {t("signUpFreeLink")}
                </Link>
              </li>
              <li>
                <a
                  href={`#${LANDING_ANCHORS.faq}`}
                  className="hover:text-neutral-50 transition-colors rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {t("helpCenterLink")}
                </a>
              </li>
            </ul>
          </div>

          {/* Coluna 4: Suporte & Contato */}
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-400 mb-4">
              {t("supportTitle")}
            </h2>
            <ul className="space-y-2.5 text-sm text-neutral-300">
              <li>
                <a
                  href={SUPPORT_LINKS.githubIssues}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-neutral-50 transition-colors inline-flex items-center gap-1.5 rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <Bug
                    className="w-3.5 h-3.5 text-neutral-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t("reportBugLink")}</span>
                </a>
              </li>
              <li>
                <a
                  href={SUPPORT_LINKS.githubRepo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-neutral-50 transition-colors inline-flex items-center gap-1.5 rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <GitBranch
                    className="w-3.5 h-3.5 text-neutral-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{t("officialRepoLink")}</span>
                </a>
              </li>
              <li>
                <a
                  href={SUPPORT_LINKS.contactMailto}
                  className="hover:text-neutral-50 transition-colors inline-flex items-center gap-1.5 break-all rounded-sm focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <Mail
                    className="w-3.5 h-3.5 text-neutral-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{SUPPORT_LINKS.contactEmail}</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Linha Inferior com Copyright + Pílula unificada de Idioma e Tema */}
        <div className="pt-8 border-t border-neutral-700/70 dark:border-white/[0.07] flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-neutral-400 text-center md:text-left">
          <p>{t("copyright", { year: currentYear })}</p>
          <div className="flex items-center flex-wrap justify-center gap-4">
            <p className="text-center sm:text-right">{t("tagline")}</p>
            <div className="liquid-glass-subtle inline-flex items-center gap-0.5 rounded-full p-0.5">
              <LanguageToggleBtn
                variant="icon"
                className="h-8 rounded-full border-0 bg-transparent shadow-none hover:bg-surface-hover/80 dark:border-0 dark:bg-transparent dark:hover:bg-white/10"
              />
              <span
                aria-hidden="true"
                className="h-3.5 w-px bg-neutral-600/50 dark:bg-white/12"
              />
              <ThemeToggleBtn
                variant="icon"
                className="h-8 w-8 rounded-full border-0 bg-transparent shadow-none hover:bg-surface-hover/80 dark:border-0 dark:bg-transparent dark:hover:bg-white/10"
              />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
