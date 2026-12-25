import {
  Bug,
  ExternalLink,
  GitBranch,
  History,
  Mail,
  MessageSquareHeart,
} from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { HelpChangelogSection } from "@/components/help/HelpChangelogSection";
import { HelpFaqSection } from "@/components/help/HelpFaqSection";
import { HelpProductivityCycle } from "@/components/help/HelpProductivityCycle";
import { PageWrapper } from "@/components/layout/PageWrapper";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import { getHelpFaqs } from "@/constants/help";
import { buildHelpTables } from "@/constants/helpTables";
import { SUPPORT_LINKS } from "@/constants/links";
import type { AppLocale } from "@/i18n/config";
import { setStaticLocale } from "@/i18n/request";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { cn } from "@/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("help.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

async function HelpStaticContent({ locale }: { locale: AppLocale }) {
  "use cache";
  cacheLife("static");
  cacheTag("help-content");

  setStaticLocale(locale);
  const t = await getTranslations({ locale, namespace: "help.page" });
  const faqs = getHelpFaqs(locale);
  const tables = buildHelpTables(locale);

  return (
    <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
      <div className="flex flex-col gap-7 w-full max-w-5xl mx-auto pb-14">
        {/* CABEÇALHO DA PÁGINA */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-neutral-700/75 dark:border-white/9 pb-4">
          <div className="min-w-0">
            <h1 className="display-heading text-2xl sm:text-headline-s font-bold text-neutral-50 tracking-[-0.02em]">
              {t("title")}
            </h1>
            <p className="editorial-prose max-w-[68ch] text-body-s sm:text-body-m text-neutral-300 mt-1.5 leading-relaxed">
              {t("subtitle")}
            </p>
          </div>
          <a
            href="#novidades"
            className={cn(
              APP_ACTION_SECONDARY,
              "shrink-0 self-start sm:self-auto whitespace-nowrap",
            )}
          >
            <History
              size={14}
              className="text-neutral-300 shrink-0"
              aria-hidden="true"
            />
            <span>{t("changelogJump")}</span>
          </a>
        </header>

        {/* CICLO DE PRODUTIVIDADE (Server Component) */}
        <HelpProductivityCycle locale={locale} />

        {/* FAQ INTERATIVO + TABELAS DETALHADAS RECOLHÍVEIS */}
        <HelpFaqSection faqs={faqs} tables={tables} />

        {/* CHANGELOG & ROADMAP DO ECOSSISTEMA */}
        <HelpChangelogSection />

        {/* CARD DE SUPORTE, CONTATO E REPORT DE BUGS */}
        <section
          aria-labelledby="help-support-heading"
          className="app-card rounded-2xl p-5 sm:p-6 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-5 sm:gap-6"
        >
          <div className="flex items-start gap-3.5 flex-1 min-w-0">
            <div className="size-9 rounded-full bg-surface dark:bg-white/6 border border-neutral-700/75 dark:border-white/10 flex items-center justify-center text-neutral-300 shrink-0 mt-0.5">
              <MessageSquareHeart size={18} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="help-support-heading"
                className="text-subtitle-s font-bold text-neutral-50 leading-snug"
              >
                {t("support.title")}
              </h2>
              <p className="editorial-prose text-body-s text-neutral-300 mt-1 leading-relaxed wrap-break-word">
                {t("support.descriptionBeforeIssue")}
                <strong className="font-semibold text-neutral-100">
                  {t("support.githubIssueHighlight")}
                </strong>
                {t("support.descriptionMiddle")}
                <a
                  href={SUPPORT_LINKS.contactMailto}
                  className="text-primary dark:text-primary-light font-semibold hover:underline wrap-break-word sm:whitespace-nowrap rounded outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  {SUPPORT_LINKS.contactEmail}
                </a>
                .
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 xl:flex xl:items-center gap-2.5 w-full xl:w-auto shrink-0">
            <a
              href={SUPPORT_LINKS.githubIssues}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                APP_ACTION_SECONDARY,
                "justify-center py-2 whitespace-nowrap",
              )}
            >
              <Bug
                size={14}
                className="text-neutral-300 shrink-0"
                aria-hidden="true"
              />
              <span>{t("support.reportBug")}</span>
              <ExternalLink
                size={12}
                aria-hidden="true"
                className="shrink-0 opacity-75"
              />
              <span className="sr-only"> ({t("support.opensInNewTab")})</span>
            </a>
            <a
              href={SUPPORT_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                APP_ACTION_SECONDARY,
                "justify-center py-2 whitespace-nowrap",
              )}
            >
              <GitBranch
                size={14}
                className="text-neutral-300 shrink-0"
                aria-hidden="true"
              />
              <span>{t("support.repository")}</span>
              <ExternalLink
                size={12}
                aria-hidden="true"
                className="shrink-0 opacity-75"
              />
              <span className="sr-only"> ({t("support.opensInNewTab")})</span>
            </a>
            <a
              href={SUPPORT_LINKS.contactMailto}
              className={cn(
                APP_ACTION_PRIMARY,
                "justify-center py-2 whitespace-nowrap",
              )}
            >
              <Mail size={14} className="shrink-0" aria-hidden="true" />
              <span>{t("support.sendEmail")}</span>
            </a>
          </div>
        </section>
      </div>
    </PageWrapper>
  );
}

export default async function HelpPage() {
  const locale = (await getLocale()) as AppLocale;

  return (
    <ScopedIntlProvider scope="help" locale={locale}>
      <HelpStaticContent locale={locale} />
    </ScopedIntlProvider>
  );
}
