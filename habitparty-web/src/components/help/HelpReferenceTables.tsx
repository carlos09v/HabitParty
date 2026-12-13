import {
  BarChart3,
  ChevronsUp,
  Coins,
  Dices,
  Flame,
  type LucideIcon,
  Scale,
  SlidersHorizontal,
  Timer,
  Trophy,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { HelpReferenceTable } from "@/components/help/HelpReferenceTable";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import { APP_SECTION_COUNT } from "@/components/ui/appActionStyles";
import type { HelpCategory, HelpTableEntry } from "@/types/help";
import { normalizeSearchText } from "@/utils";

interface HelpTableMeta {
  id: string;
  icon: LucideIcon;
  iconClassName: string;
  highlightColumnIndex: number;
  highlightColorClass: string;
  secondaryBoldColumnIndex?: number;
  monoColumnIndexes?: readonly number[];
}

export interface ResolvedHelpTable extends HelpTableMeta {
  entry: HelpTableEntry;
}

const HELP_TABLE_DEFINITIONS: readonly HelpTableMeta[] = [
  {
    id: "experienceModes",
    icon: SlidersHorizontal,
    iconClassName: "text-primary dark:text-primary-light",
    highlightColumnIndex: 3,
    highlightColorClass: "text-primary dark:text-primary-light",
    secondaryBoldColumnIndex: 0,
  },
  {
    id: "difficulties",
    icon: Coins,
    iconClassName: "text-gold-ink dark:text-gold",
    highlightColumnIndex: 2,
    highlightColorClass: "text-gold-ink dark:text-gold",
    secondaryBoldColumnIndex: 1,
    monoColumnIndexes: [0, 2],
  },
  {
    id: "taskFocusEffort",
    icon: ChevronsUp,
    iconClassName: "text-primary dark:text-primary-light",
    highlightColumnIndex: 2,
    highlightColorClass: "text-gold-ink dark:text-gold",
    secondaryBoldColumnIndex: 1,
    monoColumnIndexes: [0, 2],
  },
  {
    id: "habitImportance",
    icon: BarChart3,
    iconClassName: "text-success-300 dark:text-emerald-400",
    highlightColumnIndex: 2,
    highlightColorClass: "text-gold-ink dark:text-gold",
    secondaryBoldColumnIndex: 1,
    monoColumnIndexes: [0, 2],
  },
  {
    id: "habitDecay",
    icon: Flame,
    iconClassName: "text-warning-500",
    highlightColumnIndex: 2,
    highlightColorClass: "text-gold-ink dark:text-gold",
    monoColumnIndexes: [2],
  },
  {
    id: "rewardPricing",
    icon: Scale,
    iconClassName: "text-neutral-300",
    highlightColumnIndex: 1,
    highlightColorClass: "text-gold-ink dark:text-gold",
    secondaryBoldColumnIndex: 0,
    monoColumnIndexes: [1],
  },
  {
    id: "focusRewards",
    icon: Timer,
    iconClassName: "text-info dark:text-sky-300",
    highlightColumnIndex: 2,
    highlightColorClass: "text-gold-ink dark:text-gold",
    monoColumnIndexes: [1, 2],
  },
  {
    id: "mysteryBoxes",
    icon: Dices,
    iconClassName: "text-magenta dark:text-fuchsia-300",
    highlightColumnIndex: 1,
    highlightColorClass: "text-gold-ink dark:text-gold",
    monoColumnIndexes: [1],
  },
  {
    id: "userLevels",
    icon: Trophy,
    iconClassName: "text-neutral-300",
    highlightColumnIndex: 2,
    highlightColorClass: "text-magenta dark:text-fuchsia-300",
    secondaryBoldColumnIndex: 1,
    monoColumnIndexes: [2],
  },
  {
    id: "achievementRarities",
    icon: Trophy,
    iconClassName: "text-neutral-300",
    highlightColumnIndex: 1,
    highlightColorClass: "text-gold-ink dark:text-gold",
    secondaryBoldColumnIndex: 0,
    monoColumnIndexes: [1, 2],
  },
] as const;

/**
 * Filtra as tabelas de referência por categoria e termo de busca normalizado (sem diacríticos).
 */
export function filterHelpTables(
  helpTables: Record<string, HelpTableEntry>,
  activeCategory: HelpCategory,
  normalizedQuery: string,
): ResolvedHelpTable[] {
  const results: ResolvedHelpTable[] = [];

  for (const def of HELP_TABLE_DEFINITIONS) {
    const entry = helpTables[def.id];
    if (!entry) continue;

    const matchesCategory =
      activeCategory === "ALL" ||
      entry.category === activeCategory ||
      (entry.categories?.includes(activeCategory) ?? false);

    if (!matchesCategory) continue;

    if (!normalizedQuery) {
      results.push({ ...def, entry });
      continue;
    }

    const titleMatch =
      normalizeSearchText(entry.title).includes(normalizedQuery) ||
      normalizeSearchText(entry.description).includes(normalizedQuery);

    if (titleMatch) {
      results.push({ ...def, entry });
      continue;
    }

    const matchingRows = entry.rows.filter((row) =>
      row.some((cell) =>
        normalizeSearchText(String(cell)).includes(normalizedQuery),
      ),
    );

    if (matchingRows.length > 0) {
      results.push({
        ...def,
        entry: {
          ...entry,
          rows: matchingRows,
        },
      });
    }
  }

  return results;
}

interface HelpReferenceTablesProps {
  /** Tabelas já filtradas conforme busca e categoria ativas. */
  tables: readonly ResolvedHelpTable[];
}

export function HelpReferenceTables({ tables }: HelpReferenceTablesProps) {
  const t = useTranslations("help.tables");
  const headingId = useId();

  if (tables.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-5 pt-6 border-t border-neutral-700/75 dark:border-white/[0.09]"
    >
      <AppSectionHeader title={t("sectionTitle")} titleId={headingId}>
        <span className={APP_SECTION_COUNT}>
          {tables.length}{" "}
          {tables.length === 1 ? t("tableSingular") : t("tablePlural")}
        </span>
      </AppSectionHeader>

      {tables.map((table) => {
        const Icon = table.icon;
        return (
          <HelpReferenceTable
            key={table.id}
            entry={table.entry}
            icon={
              <Icon
                className={table.iconClassName}
                size={16}
                aria-hidden="true"
              />
            }
            highlightColumnIndex={table.highlightColumnIndex}
            highlightColorClass={table.highlightColorClass}
            secondaryBoldColumnIndex={table.secondaryBoldColumnIndex}
            monoColumnIndexes={table.monoColumnIndexes}
          />
        );
      })}
    </section>
  );
}
