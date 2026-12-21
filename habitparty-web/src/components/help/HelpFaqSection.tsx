"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDeferredValue, useId, useRef, useState } from "react";
import { HelpFaqCard } from "@/components/help/HelpFaqCard";
import {
  filterHelpTables,
  HelpReferenceTables,
} from "@/components/help/HelpReferenceTables";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_GHOST,
  APP_ACTION_SECONDARY,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { CatalogEmptyState } from "@/components/ui/CatalogEmptyState";
import { FilterBar } from "@/components/ui/FilterBar";
import { FilterTabStrip } from "@/components/ui/FilterTabStrip";
import { HELP_CATEGORY_IDS } from "@/constants/helpConfig";
import type { HelpCategory, HelpFaqItem, HelpTableEntry } from "@/types/help";
import { cn, normalizeSearchText } from "@/utils";

interface HelpFaqSectionProps {
  /** Perguntas frequentes já resolvidas no idioma ativo (via servidor). */
  faqs: HelpFaqItem[];
  /** Tabelas de referência já resolvidas no idioma ativo (via servidor). */
  tables: Record<string, HelpTableEntry>;
}

export function HelpFaqSection({ faqs, tables }: HelpFaqSectionProps) {
  const t = useTranslations("help.faq");
  const faqHeadingId = useId();
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const [activeCategory, setActiveCategory] = useState<HelpCategory>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [expandedFaqIds, setExpandedFaqIds] = useState<Set<string>>(
    () => new Set(["philosophy", "task-types"]),
  );
  const [searchExpansionOverrides, setSearchExpansionOverrides] = useState<{
    query: string;
    overrides: Map<string, boolean>;
  }>(() => ({ query: "", overrides: new Map() }));
  const [showReferenceTables, setShowReferenceTables] = useState(false);

  const categoryOptions = HELP_CATEGORY_IDS.map((tabId) => ({
    id: tabId,
    label: t(`categories.${tabId}`),
  }));

  const trimmedDeferredQuery = deferredSearchQuery.trim();
  const normalizedQuery = normalizeSearchText(trimmedDeferredQuery);
  const isSearching = normalizedQuery.length > 0;
  const isAutoExpandingSearch = normalizedQuery.length >= 2;

  // Filtragem normalizada (sem acentos) unificada entre FAQs e Tabelas de Referência
  const filteredFaqs = faqs.filter((faq) => {
    const matchesCategory =
      activeCategory === "ALL" || faq.category === activeCategory;

    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;

    const inQuestion = normalizeSearchText(faq.question).includes(
      normalizedQuery,
    );
    const inAnswer = normalizeSearchText(faq.answer).includes(normalizedQuery);
    const inTags = faq.tags.some((tag) =>
      normalizeSearchText(tag).includes(normalizedQuery),
    );
    const inBullets = faq.bullets?.some((b) =>
      normalizeSearchText(b).includes(normalizedQuery),
    );

    return inQuestion || inAnswer || inTags || inBullets;
  });

  // Na busca com 2+ caracteres, auto-expande resultados (até 8, priorizando
  // correspondências fora do título quando houver muitos resultados).
  const autoExpandedIds = new Set<string>();
  if (isAutoExpandingSearch) {
    const nonTitleMatches = filteredFaqs.filter(
      (faq) => !normalizeSearchText(faq.question).includes(normalizedQuery),
    );
    const candidates =
      filteredFaqs.length <= 8 ? filteredFaqs : nonTitleMatches;
    for (const faq of candidates.slice(0, 8)) {
      autoExpandedIds.add(faq.id);
    }
  }

  const isFaqExpanded = (id: string): boolean => {
    if (
      isAutoExpandingSearch &&
      searchExpansionOverrides.query === normalizedQuery &&
      searchExpansionOverrides.overrides.has(id)
    ) {
      return searchExpansionOverrides.overrides.get(id) ?? false;
    }
    return expandedFaqIds.has(id) || autoExpandedIds.has(id);
  };

  const toggleFaq = (id: string) => {
    const currentlyExpanded = isFaqExpanded(id);
    const nextExpanded = !currentlyExpanded;

    if (isAutoExpandingSearch) {
      setSearchExpansionOverrides((prev) => {
        const nextOverrides =
          prev.query === normalizedQuery ? new Map(prev.overrides) : new Map();
        nextOverrides.set(id, nextExpanded);
        return { query: normalizedQuery, overrides: nextOverrides };
      });
      return;
    }

    setExpandedFaqIds((prev) => {
      const next = new Set(prev);
      if (nextExpanded) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };

  const handleSelectTag = (tag: string) => {
    setActiveCategory("ALL");
    setSearchQuery(tag);
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    filterBarRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const handleExpandAll = () => {
    if (isAutoExpandingSearch) {
      setSearchExpansionOverrides((prev) => {
        const nextOverrides =
          prev.query === normalizedQuery ? new Map(prev.overrides) : new Map();
        for (const faq of filteredFaqs) {
          nextOverrides.set(faq.id, true);
        }
        return { query: normalizedQuery, overrides: nextOverrides };
      });
      return;
    }

    setExpandedFaqIds((prev) => {
      const next = new Set(prev);
      for (const faq of filteredFaqs) {
        next.add(faq.id);
      }
      return next;
    });
  };

  const handleCollapseAll = () => {
    if (isAutoExpandingSearch) {
      setSearchExpansionOverrides((prev) => {
        const nextOverrides =
          prev.query === normalizedQuery ? new Map(prev.overrides) : new Map();
        for (const faq of filteredFaqs) {
          nextOverrides.set(faq.id, false);
        }
        return { query: normalizedQuery, overrides: nextOverrides };
      });
      return;
    }

    setExpandedFaqIds((prev) => {
      const next = new Set(prev);
      for (const faq of filteredFaqs) {
        next.delete(faq.id);
      }
      return next;
    });
  };

  const expandedVisibleCount = filteredFaqs.filter((faq) =>
    isFaqExpanded(faq.id),
  ).length;
  const allVisibleExpanded =
    filteredFaqs.length > 0 && expandedVisibleCount === filteredFaqs.length;
  const noneVisibleExpanded = expandedVisibleCount === 0;

  const filteredTables = filterHelpTables(
    tables,
    activeCategory,
    normalizedQuery,
  );

  const hasNoResults = filteredFaqs.length === 0 && filteredTables.length === 0;

  const resultsAnnouncement = hasNoResults
    ? t("resultsAnnouncementEmpty")
    : filteredFaqs.length > 0 && filteredTables.length > 0
      ? t("resultsAnnouncementBoth", {
          faqCount: filteredFaqs.length,
          tableCount: filteredTables.length,
        })
      : filteredFaqs.length > 0
        ? t("resultsAnnouncementFaqs", { faqCount: filteredFaqs.length })
        : t("resultsAnnouncementTables", { tableCount: filteredTables.length });

  const formatTagAriaLabel = (tag: string) => t("filterByTagAria", { tag });

  return (
    <div className="flex flex-col gap-6">
      {/* BARRA DE FILTROS & BUSCA */}
      <div ref={filterBarRef} className="scroll-mt-24">
        <FilterBar
          search={{
            value: searchQuery,
            onChange: setSearchQuery,
            placeholder: t("searchPlaceholder"),
          }}
          leftActions={
            <FilterTabStrip
              options={categoryOptions}
              value={activeCategory}
              onChange={setActiveCategory}
              ariaLabel={t("categoriesAriaLabel")}
            />
          }
        />
      </div>

      {/* Anúncio acessível de atualização de resultados para leitores de tela */}
      <output aria-live="polite" className="sr-only">
        {resultsAnnouncement}
      </output>

      {/* ESTADO VAZIO UNIFICADO (0 FAQs e 0 Tabelas) */}
      {hasNoResults ? (
        <section aria-labelledby={faqHeadingId}>
          <h2 id={faqHeadingId} className="sr-only">
            {t("resultsStatusHeading")}
          </h2>
          <CatalogEmptyState
            icon={Search}
            title={
              trimmedDeferredQuery
                ? t("emptyTitle", { query: trimmedDeferredQuery })
                : t("emptyCategoryTitle")
            }
            description={t("emptyDescription")}
            action={
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setActiveCategory("ALL");
                }}
                className={APP_ACTION_SECONDARY}
              >
                {t("viewAllTopics")}
              </button>
            }
          />
        </section>
      ) : (
        <>
          {/* PERGUNTAS FREQUENTES */}
          {filteredFaqs.length > 0 && (
            <section
              aria-labelledby={faqHeadingId}
              className="flex flex-col gap-4"
            >
              <AppSectionHeader
                title={t("sectionTitle")}
                titleId={faqHeadingId}
                actions={
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleExpandAll}
                      disabled={allVisibleExpanded}
                      className={cn(
                        APP_ACTION_GHOST,
                        "disabled:opacity-45 disabled:cursor-not-allowed",
                      )}
                    >
                      {t("expandAll")}
                    </button>
                    <span
                      aria-hidden="true"
                      className="text-neutral-400 dark:text-neutral-600 select-none"
                    >
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={handleCollapseAll}
                      disabled={noneVisibleExpanded}
                      className={cn(
                        APP_ACTION_GHOST,
                        "disabled:opacity-45 disabled:cursor-not-allowed",
                      )}
                    >
                      {t("collapseAll")}
                    </button>
                  </div>
                }
              >
                <span className={APP_SECTION_COUNT}>
                  {filteredFaqs.length}{" "}
                  {filteredFaqs.length === 1
                    ? t("topicSingular")
                    : t("topicPlural")}
                </span>
              </AppSectionHeader>

              <div className="flex flex-col gap-2.5">
                {filteredFaqs.map((faq) => (
                  <HelpFaqCard
                    key={faq.id}
                    faq={faq}
                    isExpanded={isFaqExpanded(faq.id)}
                    showCategoryBadge={activeCategory === "ALL"}
                    categoryLabel={t(`categories.${faq.category}`)}
                    tagsLabel={t("tagsLabel")}
                    formatTagAriaLabel={formatTagAriaLabel}
                    onToggle={toggleFaq}
                    onSelectTag={handleSelectTag}
                  />
                ))}
              </div>
            </section>
          )}

          {/* TABELAS DETALHADAS (recolhidas por padrão; abrem automaticamente na busca) */}
          <HelpReferenceTables
            tables={filteredTables}
            isExpanded={isSearching || showReferenceTables}
            hideToggle={isSearching}
            onToggleExpanded={() => setShowReferenceTables((prev) => !prev)}
          />
        </>
      )}
    </div>
  );
}
