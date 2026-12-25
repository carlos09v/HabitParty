"use client";

import { CheckCircle2, CircleDot, History, Rocket } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useId, useRef, useState } from "react";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import {
  RELEASED_APP_VERSIONS_DESC,
  UPCOMING_APP_VERSIONS,
} from "@/constants/releases";
import { cn } from "@/utils";

type HelpUpdatesTab = "changelog" | "roadmap";
const HELP_UPDATES_TABS: readonly HelpUpdatesTab[] = [
  "changelog",
  "roadmap",
] as const;

function formatVersionRange(first?: string, last?: string): string {
  if (!first) return "";
  if (!last || first === last) return first;
  return `${first} – ${last}`;
}

const RELEASED_RANGE = formatVersionRange(
  RELEASED_APP_VERSIONS_DESC.at(-1)?.version,
  RELEASED_APP_VERSIONS_DESC[0]?.version,
);
const UPCOMING_RANGE = formatVersionRange(
  UPCOMING_APP_VERSIONS[0]?.version,
  UPCOMING_APP_VERSIONS.at(-1)?.version,
);

/**
 * Seção de Novidades, Changelog e Roadmap na Central de Ajuda.
 * Implementa o padrão WAI-ARIA Tabs (com navegação por setas e foco sincronizado)
 * e consome a lista canônica de versões em `constants/releases.ts`.
 */
export function HelpChangelogSection() {
  const t = useTranslations("help.changelog");
  const baseId = useId();
  const headingId = `${baseId}-heading`;
  const [activeTab, setActiveTab] = useState<HelpUpdatesTab>("changelog");
  const tabRefs = useRef<Record<HelpUpdatesTab, HTMLButtonElement | null>>({
    changelog: null,
    roadmap: null,
  });

  const items =
    activeTab === "changelog"
      ? RELEASED_APP_VERSIONS_DESC
      : UPCOMING_APP_VERSIONS;

  const getTabId = (tab: HelpUpdatesTab) => `${baseId}-tab-${tab}`;
  const getPanelId = (tab: HelpUpdatesTab) => `${baseId}-panel-${tab}`;
  const activeTabId = getTabId(activeTab);
  const activePanelId = getPanelId(activeTab);

  const handleTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number,
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % HELP_UPDATES_TABS.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex =
        (currentIndex - 1 + HELP_UPDATES_TABS.length) %
        HELP_UPDATES_TABS.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = HELP_UPDATES_TABS.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = HELP_UPDATES_TABS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  return (
    <section
      id="novidades"
      tabIndex={-1}
      aria-labelledby={headingId}
      className="flex flex-col gap-4 pt-6 border-t border-neutral-700/75 dark:border-white/9 scroll-mt-24 rounded-xl outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <div className="flex flex-col gap-1.5">
        <AppSectionHeader
          title={t("sectionTitle")}
          titleId={headingId}
          actions={
            <div
              role="tablist"
              aria-label={t("tabsAriaLabel")}
              className={cn(
                APP_SEGMENT_CONTAINER,
                "shrink-0 self-start sm:self-auto overflow-x-auto max-w-full horizontal-scroll-fade py-1 px-1 custom-scrollbar",
              )}
            >
              {HELP_UPDATES_TABS.map((tab, index) => {
                const isSelected = activeTab === tab;
                const isChangelog = tab === "changelog";

                return (
                  <button
                    key={tab}
                    ref={(el) => {
                      tabRefs.current[tab] = el;
                    }}
                    id={getTabId(tab)}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-controls={isSelected ? getPanelId(tab) : undefined}
                    tabIndex={isSelected ? 0 : -1}
                    onClick={() => setActiveTab(tab)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1.5 pointer-coarse:min-h-10 rounded-md text-xs transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer select-none outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                      isSelected ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
                    )}
                  >
                    {isChangelog ? (
                      <History
                        size={13}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Rocket
                        size={13}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>
                      {t(`tabs.${tab}`, {
                        range: isChangelog ? RELEASED_RANGE : UPCOMING_RANGE,
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
          }
        />
        <p className="editorial-prose max-w-[68ch] text-body-s text-neutral-300 leading-relaxed">
          {t("sectionSubtitle")}
        </p>
      </div>

      <div
        id={activePanelId}
        role="tabpanel"
        aria-labelledby={activeTabId}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Painel de aba focável conforme padrão WAI-ARIA quando não contém controles interativos
        tabIndex={0}
        className="grid grid-cols-1 md:grid-cols-2 gap-3.5 rounded-xl outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
      >
        {items.map((item, idx) => {
          const highlights = t.raw(
            `items.${item.helpId}.highlights`,
          ) as string[];
          const isLastOdd = idx === items.length - 1 && items.length % 2 === 1;

          return (
            <article
              key={item.helpId}
              className={cn(
                "app-card rounded-xl p-4 sm:p-5 flex flex-col gap-3",
                item.isCurrent &&
                  "border-emerald-500/40 dark:border-emerald-400/35",
                isLastOdd && "md:col-span-2",
              )}
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "px-2.5 py-0.5 rounded-md text-xs font-mono font-semibold tabular-nums border",
                      item.isReleased
                        ? "bg-emerald-500/12 border-emerald-500/30 text-success-300 dark:text-emerald-300"
                        : "bg-primary/10 border-primary/25 text-primary dark:bg-primary/20 dark:border-primary-light/30 dark:text-primary-light",
                    )}
                  >
                    {item.version}
                  </span>
                  <span className="text-label-g font-semibold text-neutral-400">
                    {t(`items.${item.helpId}.statusLabel`)}
                  </span>
                </div>

                {item.isCurrent && (
                  <span className="px-2 py-0.5 rounded-md text-label-g font-semibold bg-emerald-500/12 border border-emerald-500/30 text-success-300 dark:text-emerald-300">
                    {t("currentBadge")}
                  </span>
                )}
              </div>

              <div>
                <h3 className="text-body-m font-bold text-neutral-50 leading-snug">
                  {t(`items.${item.helpId}.title`)}
                </h3>
                <p className="editorial-prose text-xs text-neutral-300 mt-1 leading-relaxed">
                  {t(`items.${item.helpId}.summary`)}
                </p>
              </div>

              <ul
                className={cn(
                  "editorial-prose space-y-2 pt-3 border-t border-neutral-700/60 dark:border-white/8",
                  isLastOdd &&
                    "md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-2 md:space-y-0",
                )}
              >
                {highlights.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-xs text-neutral-200 leading-relaxed"
                  >
                    {item.isReleased ? (
                      <CheckCircle2
                        size={14}
                        aria-hidden="true"
                        className="text-success-300 dark:text-emerald-400 shrink-0 mt-0.5"
                      />
                    ) : (
                      <CircleDot
                        size={14}
                        aria-hidden="true"
                        className="text-primary dark:text-primary-light shrink-0 mt-0.5"
                      />
                    )}
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
    </section>
  );
}
