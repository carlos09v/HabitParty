"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useDeferredValue, useId, useState } from "react";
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
import { normalizeSearchText } from "@/utils";

interface HelpFaqSectionProps {
  /** Perguntas frequentes já resolvidas no idioma ativo (via servidor). */
  faqs: HelpFaqItem[];
  /** Tabelas de referência já resolvidas no idioma ativo (via servidor). */
  tables: Record<string, HelpTableEntry>;
}

export function HelpFaqSection({ faqs, tables }: HelpFaqSectionProps) {
  const t = useTranslations("help.faq");
  const faqHeadingId = useId();
  const [activeCategory, setActiveCategory] = useState<HelpCategory>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [expandedFaqIds, setExpandedFaqIds] = useState<Set<string>>(
    () => new Set(["philosophy", "task-types"]),
  );
  const [showReferenceTables, setShowReferenceTables] = useState(false);

  const toggleFaq = (id: string) => {
    setExpandedFaqIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSelectTag = (tag: string) => {
    setActiveCategory("ALL");
    setSearchQuery(tag);
  };

  const categoryOptions = HELP_CATEGORY_IDS.map((tabId) => ({
    id: tabId,
    label: t(`categories.${tabId}`),
  }));

  const trimmedDeferredQuery = deferredSearchQuery.trim();
  const normalizedQuery = normalizeSearchText(trimmedDeferredQuery);
  const isSearching = normalizedQuery.length > 0;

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

  const handleExpandAll = () => {
    setExpandedFaqIds((prev) => {
      const next = new Set(prev);
      for (const faq of filteredFaqs) {
        next.add(faq.id);
      }
      return next;
    });
  };

  const handleCollapseAll = () => {
    setExpandedFaqIds((prev) => {
      const next = new Set(prev);
      for (const faq of filteredFaqs) {
        next.delete(faq.id);
      }
      return next;
    });
  };

  const filteredTables = filterHelpTables(
    tables,
    activeCategory,
    normalizedQuery,
  );

  const hasNoResults = filteredFaqs.length === 0 && filteredTables.length === 0;

  return (
    <div className="flex flex-col gap-6">
      {/* BARRA DE FILTROS & BUSCA */}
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

      {/* ESTADO VAZIO UNIFICADO (0 FAQs e 0 Tabelas) */}
      {hasNoResults ? (
        <output aria-live="polite" className="block">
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
        </output>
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
                      className={APP_ACTION_GHOST}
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
                      className={APP_ACTION_GHOST}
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
                    isExpanded={expandedFaqIds.has(faq.id)}
                    showCategoryBadge={activeCategory === "ALL"}
                    categoryLabel={t(`categories.${faq.category}`)}
                    tagsLabel={t("tagsLabel")}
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
