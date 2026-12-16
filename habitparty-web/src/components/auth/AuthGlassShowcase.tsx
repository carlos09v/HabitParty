import {
  Briefcase,
  Calendar,
  Check,
  CheckSquare,
  Flame,
  Layers,
  Minus,
  Plus,
  Sun,
  Timer,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { APP_SECTION_COUNT } from "@/components/ui/appActionStyles";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/utils";

const PREVIEW_EDGE_FADE_MASK =
  "radial-gradient(108% 100% at 42% 30%, #000 32%, rgba(0, 0, 0, 0.55) 62%, transparent 94%)";

type PreviewTaskKind = "habit" | "daily" | "todo";

interface PreviewCardData {
  id: string;
  kind: PreviewTaskKind;
  typeLabel: string;
  title: string;
  completed?: boolean;
  dueLabel?: string;
  checklistLabel?: string;
  focusLabel?: string;
  focusHighlighted?: boolean;
  tagLabel?: string;
}

function PreviewTypePill({ label }: { label: string }) {
  return (
    <span className="inline-flex h-5 items-center rounded-sm border border-neutral-700/60 bg-surface/65 px-2 text-label-m font-semibold tracking-wide text-neutral-400 leading-none shrink-0 dark:border-white/8 dark:bg-white/4">
      {label}
    </span>
  );
}

function PreviewCard({ card }: { card: PreviewCardData }) {
  const isDaily = card.kind === "daily";
  const isHabit = card.kind === "habit";

  return (
    <div
      className={cn(
        "relative flex w-full shrink-0 flex-col gap-2.5 overflow-hidden rounded-xl border border-neutral-700/60 p-3.5 dark:border-white/8",
        card.completed
          ? "bg-card/45 opacity-70 dark:bg-surface/20"
          : "bg-card/75 dark:bg-surface/40",
      )}
    >
      <div className="flex min-h-5 items-center justify-between gap-2 min-w-0">
        <PreviewTypePill label={card.typeLabel} />
      </div>

      <div className="flex items-start gap-2.5 min-w-0">
        {isHabit ? (
          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            <span className="flex size-5 items-center justify-center rounded-md border border-neutral-600/60 bg-surface/75 text-neutral-300 dark:border-white/10 dark:bg-white/5">
              <Plus size={12} className="stroke-[2.5]" />
            </span>
            <span className="flex size-5 items-center justify-center rounded-md border border-neutral-600/60 bg-surface/75 text-neutral-400 dark:border-white/10 dark:bg-white/5">
              <Minus size={12} className="stroke-[2.5]" />
            </span>
          </div>
        ) : (
          <span
            className={cn(
              "mt-0.5 flex size-5 shrink-0 items-center justify-center border",
              isDaily ? "rounded-full" : "rounded-md",
              card.completed
                ? "border-primary/50 bg-primary/15 text-primary dark:border-primary-light/40 dark:bg-primary/25 dark:text-primary-light"
                : "border-neutral-600/65 bg-transparent dark:border-white/18",
            )}
          >
            {card.completed && <Check size={11} className="stroke-[2.5]" />}
          </span>
        )}

        <span
          className={cn(
            "min-w-0 flex-1 text-body-s leading-snug",
            card.completed
              ? "line-through text-neutral-400 font-medium"
              : "font-semibold text-neutral-200",
          )}
        >
          {card.title}
        </span>
      </div>

      {(card.dueLabel ||
        card.checklistLabel ||
        card.focusLabel ||
        card.tagLabel) && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-tiny text-neutral-400 min-w-0">
          {card.dueLabel && (
            <span className="inline-flex h-5 items-center gap-1 rounded-md border border-neutral-700/60 bg-surface/65 px-1.5 font-mono font-medium tabular-nums leading-none text-neutral-300 dark:border-white/8 dark:bg-white/4">
              <Calendar size={10} className="shrink-0" />
              <span>{card.dueLabel}</span>
            </span>
          )}
          {card.checklistLabel && (
            <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums leading-none">
              <CheckSquare size={11} className="shrink-0" />
              <span>{card.checklistLabel}</span>
            </span>
          )}
          {card.focusLabel && (
            <span
              className={cn(
                "inline-flex items-center gap-1 font-mono tabular-nums leading-none",
                card.focusHighlighted
                  ? "h-5 rounded-md border border-primary/25 bg-primary/8 px-1.5 font-semibold text-primary dark:border-primary-light/25 dark:bg-primary/15 dark:text-primary-light"
                  : "font-medium",
              )}
            >
              <Timer size={10} className="shrink-0" />
              <span>{card.focusLabel}</span>
            </span>
          )}
          {card.tagLabel && (
            <span className="inline-flex h-4.5 items-center rounded-sm bg-surface/70 px-1.5 font-medium leading-none text-neutral-400 dark:bg-white/5">
              {card.tagLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function PreviewColumn({
  icon,
  title,
  count,
  percent,
  widthClass,
  cards,
}: {
  icon: "sun" | "briefcase";
  title: string;
  count: string;
  percent: number;
  widthClass: string;
  cards: PreviewCardData[];
}) {
  const Icon = icon === "sun" ? Sun : Briefcase;

  return (
    <div
      className={cn(
        "flex min-h-full shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-x border-neutral-700/55 bg-surface/45 dark:border-white/8 dark:bg-surface/22",
        widthClass,
      )}
    >
      <div className="flex shrink-0 flex-col border-b border-neutral-700/50 px-4 pt-3.5 pb-2.5 dark:border-white/6">
        <div className="flex items-center gap-2 min-w-0">
          <Icon size={14} className="shrink-0 text-neutral-400" />
          <span className="truncate text-body-s font-semibold text-neutral-200">
            {title}
          </span>
          <span className={cn(APP_SECTION_COUNT, "text-xs text-neutral-400")}>
            {count}
          </span>
        </div>

        <ProgressBar
          decorative
          percent={percent}
          className="mt-2.5 h-1.5 bg-neutral-700/60 dark:bg-white/10"
          fillClassName="bg-primary/65 dark:bg-primary-light/60"
        />
      </div>

      <div className="flex flex-col gap-3 p-3.5">
        {cards.map((card) => (
          <PreviewCard key={card.id} card={card} />
        ))}
      </div>
    </div>
  );
}

/**
 * Palco visual lateral das telas de autenticação (desktop `lg+`).
 * Mantém o lado direito calmo, monocromático com acento discreto `--color-primary`
 * (zero dourado para preservar a One CTA Rule no formulário à esquerda),
 * com briefing 3:1 e 2 colunas em fade suave sem salto de layout entre rotas.
 */
export async function AuthGlassShowcase() {
  const t = await getTranslations("auth.layout.showcase");

  const typeHabit = t("typeHabit");
  const typeDaily = t("typeDaily");
  const typeTodo = t("typeTodo");

  const columns: {
    id: string;
    icon: "sun" | "briefcase";
    title: string;
    count: string;
    percent: number;
    widthClass: string;
    cards: PreviewCardData[];
  }[] = [
    {
      id: "col-1",
      icon: "sun",
      title: t("col1Title"),
      count: t("col1Count"),
      percent: 67,
      widthClass: "w-76 xl:w-84",
      cards: [
        {
          id: "c1-1",
          kind: "daily",
          typeLabel: typeDaily,
          title: t("col1Task1Title"),
          completed: true,
        },
        {
          id: "c1-2",
          kind: "todo",
          typeLabel: typeTodo,
          title: t("col1Task2Title"),
          dueLabel: t("col1Task2Due"),
          checklistLabel: t("col1Task2Checklist"),
          focusLabel: t("col1Task2Focus"),
          tagLabel: t("col1Task2Tag"),
        },
        {
          id: "c1-3",
          kind: "habit",
          typeLabel: typeHabit,
          title: t("col1Task3Title"),
          tagLabel: t("col1Task3Cycle"),
        },
      ],
    },
    {
      id: "col-2",
      icon: "briefcase",
      title: t("col2Title"),
      count: t("col2Count"),
      percent: 50,
      widthClass: "w-76 xl:w-80",
      cards: [
        {
          id: "c2-1",
          kind: "daily",
          typeLabel: typeDaily,
          title: t("col2Task1Title"),
          focusLabel: t("col2Task1Focus"),
          focusHighlighted: true,
          tagLabel: t("col2Task1Tag"),
        },
        {
          id: "c2-2",
          kind: "todo",
          typeLabel: typeTodo,
          title: t("col2Task2Title"),
          completed: true,
        },
      ],
    },
  ];

  return (
    <aside
      aria-hidden="true"
      className="relative hidden lg:flex lg:w-[44%] xl:w-[42%] self-start lg:sticky lg:top-0 lg:h-dvh flex-col overflow-hidden select-none pointer-events-none border-l border-neutral-700/40 bg-surface/40 dark:border-white/6 dark:bg-background"
    >
      <div
        className="absolute inset-0 z-0 opacity-35 dark:opacity-50"
        style={{
          background:
            "radial-gradient(480px 360px at 62% 38%, var(--ambient-auth-2), transparent 76%)",
        }}
      />

      <div className="relative z-10 shrink-0 pt-10 xl:pt-12 pl-8 xl:pl-11 pr-8">
        <h2 className="text-base xl:text-lg font-semibold leading-snug tracking-tight text-neutral-300 max-w-[30ch]">
          {t("headline")}
        </h2>
        <p className="editorial-prose mt-1.5 text-xs xl:text-body-s leading-relaxed text-neutral-400 max-w-[40ch]">
          {t("subtitle")}
        </p>
      </div>

      <div
        className="relative z-10 mt-7 ml-8 xl:ml-11 flex-1 min-h-0 opacity-75 dark:opacity-65"
        style={{
          WebkitMaskImage: PREVIEW_EDGE_FADE_MASK,
          maskImage: PREVIEW_EDGE_FADE_MASK,
        }}
      >
        <div className="flex h-full w-full flex-col overflow-hidden rounded-tl-2xl border-t border-l border-neutral-700/55 bg-card/40 dark:border-white/8 dark:bg-surface/20">
          <div className="flex shrink-0 items-center gap-2.5 border-b border-neutral-700/50 bg-card/45 px-5 py-3 dark:border-white/6 dark:bg-surface/25">
            <span className="flex size-5.5 shrink-0 items-center justify-center rounded-md border border-neutral-700/55 bg-surface/70 text-neutral-300 dark:border-white/10 dark:bg-white/5">
              <Layers size={12} />
            </span>
            <span className="truncate text-xs font-semibold text-neutral-200">
              {t("workspaceName")}
            </span>
          </div>

          <div className="w-full shrink-0 px-5 pt-4 pb-3.5">
            <div className="app-card overflow-hidden rounded-2xl border-neutral-700/55 bg-card/60 dark:border-white/8 dark:bg-surface/30">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-2.5 min-w-0">
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="font-mono text-label-g font-medium text-neutral-400 shrink-0">
                    {t("briefingDate")}
                  </span>
                  <span className="truncate text-body-s font-semibold text-neutral-200">
                    {t("briefingGreeting")}
                  </span>
                </div>

                <span className="shrink-0 rounded-full border border-neutral-700/55 bg-surface/65 px-2.5 py-0.5 font-mono text-label-g font-medium tabular-nums text-neutral-400 dark:border-white/8 dark:bg-white/4">
                  {t("ratioBadge")}
                </span>
              </div>

              <div className="grid grid-cols-2 border-t border-neutral-700/50 divide-x divide-neutral-700/50 dark:border-white/6 dark:divide-white/6">
                <div className="min-w-0 px-4 py-2.5">
                  <span className="metric-label inline-flex items-center gap-1.5 text-neutral-400">
                    <Flame size={12} className="shrink-0 text-neutral-400" />
                    <span className="truncate">{t("kpiStreakLabel")}</span>
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1.5 min-w-0">
                    <span className="metric-value text-base text-neutral-200">
                      {t("kpiStreakValue")}
                    </span>
                    <span className="text-xs text-neutral-400 truncate">
                      {t("kpiStreakUnit")}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 px-4 py-2.5">
                  <span className="metric-label inline-flex items-center gap-1.5 text-neutral-400">
                    <Timer size={12} className="shrink-0 text-neutral-400" />
                    <span className="truncate">{t("kpiFocusLabel")}</span>
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1.5 min-w-0">
                    <span className="metric-value text-base text-neutral-200 shrink-0">
                      {t("kpiFocusValue")}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-neutral-400 shrink-0">
                      {t("kpiFocusGoal")}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 min-w-0">
                    <ProgressBar
                      as="span"
                      decorative
                      percent={83}
                      className="h-1.5 flex-1 bg-neutral-700/60 dark:bg-white/10"
                      fillClassName="bg-primary/65 dark:bg-primary-light/60"
                    />
                    <span className="font-mono text-label-g font-semibold tabular-nums text-neutral-300 shrink-0">
                      {t("kpiFocusPercent")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-1 min-h-0 items-stretch gap-3.5 px-5">
            {columns.map((column) => (
              <PreviewColumn key={column.id} {...column} />
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
