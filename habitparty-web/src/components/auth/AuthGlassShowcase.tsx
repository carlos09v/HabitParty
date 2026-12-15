import {
  Briefcase,
  Calendar,
  Check,
  CheckSquare,
  Flame,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sun,
  Target,
  Timer,
  Zap,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { APP_SECTION_COUNT } from "@/components/ui/appActionStyles";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { cn } from "@/utils";

const PREVIEW_EDGE_FADE_MASK =
  "radial-gradient(112% 108% at 16% 18%, #000 42%, rgba(0, 0, 0, 0.65) 66%, transparent 95%)";

type PreviewTaskKind = "habit" | "daily" | "todo";

interface PreviewCardData {
  id: string;
  kind: PreviewTaskKind;
  typeLabel: string;
  title: string;
  completed?: boolean;
  borderClass: string;
  dueLabel?: string;
  checklistLabel?: string;
  focusLabel?: string;
  focusHighlighted?: boolean;
  habitScore?: string;
  habitCycle?: string;
  streakDays?: number;
  xpLabel?: string;
  coinsLabel?: string;
  tagLabel?: string;
}

function PreviewTypeBadge({
  kind,
  label,
}: {
  kind: PreviewTaskKind;
  label: string;
}) {
  if (kind === "habit") {
    return (
      <span className="inline-flex h-5 items-center gap-1 rounded-sm border border-info/35 bg-info/12 px-2 text-label-m font-semibold tracking-wide text-info leading-none shrink-0">
        <Flame size={10} className="shrink-0 fill-info/25 text-info" />
        <span>{label}</span>
      </span>
    );
  }
  if (kind === "daily") {
    return (
      <span className="inline-flex h-5 items-center gap-1 rounded-sm border border-magenta/30 bg-magenta/10 px-2 text-label-m font-semibold tracking-wide text-magenta dark:border-magenta/35 dark:bg-magenta/12 dark:text-fuchsia-300 leading-none shrink-0">
        <RotateCcw
          size={10}
          className="shrink-0 stroke-[2.5] text-magenta dark:text-fuchsia-300"
        />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex h-5 items-center gap-1 rounded-sm border border-amber-500/35 bg-amber-500/12 px-2 text-label-m font-semibold tracking-wide text-gold-ink dark:border-gold/35 dark:bg-gold/12 dark:text-gold leading-none shrink-0">
      <CheckSquare
        size={10}
        className="shrink-0 stroke-[2.5] text-gold-ink dark:text-gold"
      />
      <span>{label}</span>
    </span>
  );
}

function PreviewCard({ card }: { card: PreviewCardData }) {
  const isDaily = card.kind === "daily";
  const isHabit = card.kind === "habit";

  return (
    <div
      className={cn(
        "relative flex w-full shrink-0 flex-col gap-2.5 overflow-hidden rounded-xl border border-l-[3px] p-3.5",
        card.borderClass,
        card.completed
          ? "border-y-neutral-700/70 border-r-neutral-700/70 bg-card/70 opacity-75 dark:border-y-white/8 dark:border-r-white/8 dark:bg-surface/35"
          : "app-card",
      )}
    >
      <div className="flex min-h-5 items-center justify-between gap-2 min-w-0">
        <PreviewTypeBadge kind={card.kind} label={card.typeLabel} />
      </div>

      <div className="flex items-start gap-2.5 min-w-0">
        {isHabit ? (
          <div className="flex items-center gap-1 shrink-0 pt-0.5">
            <span className="flex size-5 items-center justify-center rounded-md border border-success-500/40 bg-success-500/12 text-success-500">
              <Plus size={12} className="stroke-3" />
            </span>
            <span className="flex size-5 items-center justify-center rounded-md border border-danger-500/40 bg-danger-500/12 text-danger-500">
              <Minus size={12} className="stroke-3" />
            </span>
          </div>
        ) : (
          <span
            className={cn(
              "mt-0.5 flex size-5 shrink-0 items-center justify-center border-2",
              isDaily ? "rounded-full" : "rounded-md",
              card.completed
                ? "border-gold/85 bg-gold/85 text-on-gold"
                : isDaily
                  ? "border-magenta/55 bg-magenta/10"
                  : "border-neutral-500/65 bg-transparent dark:border-white/25",
            )}
          >
            {card.completed && (
              <Check size={11} className="stroke-3 text-on-gold" />
            )}
          </span>
        )}

        <span
          className={cn(
            "min-w-0 flex-1 text-sm leading-snug",
            card.completed
              ? "line-through text-neutral-400 font-medium"
              : "font-semibold text-neutral-100",
          )}
        >
          {card.title}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-tiny text-neutral-300 min-w-0">
        {card.dueLabel && (
          <span className="inline-flex h-5 items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-1.5 font-mono font-semibold tabular-nums leading-none text-primary dark:border-primary-light/30 dark:bg-primary/15 dark:text-primary-light">
            <Calendar size={10} className="shrink-0" />
            <span>{card.dueLabel}</span>
          </span>
        )}
        {card.checklistLabel && (
          <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums leading-none text-neutral-300">
            <CheckSquare size={11} className="text-neutral-400 shrink-0" />
            <span>{card.checklistLabel}</span>
          </span>
        )}
        {card.focusLabel && (
          <span
            className={cn(
              "inline-flex items-center gap-1 font-mono tabular-nums leading-none",
              card.focusHighlighted
                ? "h-5 rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 font-semibold text-gold-ink dark:border-gold/30 dark:bg-gold/10 dark:text-gold"
                : "font-medium text-neutral-300",
            )}
          >
            <Timer size={10} className="shrink-0" />
            <span>{card.focusLabel}</span>
          </span>
        )}
        {card.habitScore && card.habitCycle && (
          <span className="inline-flex h-4.5 items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 font-bold leading-none text-success-300 dark:text-emerald-300">
            <span className="font-mono tabular-nums">{card.habitScore}</span>
            <span className="font-normal">{card.habitCycle}</span>
          </span>
        )}
        {card.streakDays && (
          <span className="inline-flex items-center gap-0.5 font-mono font-semibold tabular-nums leading-none text-warning-400/90 dark:text-warning-500/90">
            <Flame size={10} className="fill-current shrink-0" />
            <span>{card.streakDays}d</span>
          </span>
        )}
        {card.xpLabel && (
          <span className="inline-flex items-center gap-0.5 font-mono font-medium tabular-nums leading-none text-magenta/90 dark:text-fuchsia-300/90">
            <Zap size={9} className="shrink-0" />
            <span>{card.xpLabel}</span>
          </span>
        )}
        {card.coinsLabel && (
          <span className="inline-flex items-center gap-0.5 font-mono font-medium tabular-nums leading-none text-gold-ink/90 dark:text-gold/90">
            <CoinIcon size={10} variant="coin" />
            <span>{card.coinsLabel}</span>
          </span>
        )}
        {card.tagLabel && (
          <span className="inline-flex h-4.5 items-center rounded-sm bg-surface/80 px-1.5 font-medium leading-none text-neutral-300 dark:bg-white/6">
            {card.tagLabel}
          </span>
        )}
      </div>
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
  icon: "sun" | "briefcase" | "target";
  title: string;
  count: string;
  percent: number;
  widthClass: string;
  cards: PreviewCardData[];
}) {
  const Icon = icon === "sun" ? Sun : icon === "briefcase" ? Briefcase : Target;

  return (
    <div
      className={cn(
        "flex min-h-full shrink-0 flex-col overflow-hidden rounded-t-2xl border-t border-x border-b-0 border-neutral-700/65 bg-surface/55 dark:border-white/8 dark:bg-surface/30",
        widthClass,
      )}
    >
      <div className="flex shrink-0 flex-col border-b border-neutral-700/55 px-4 pt-3.5 pb-2.5 dark:border-white/8">
        <div className="flex items-center gap-2 min-w-0">
          <Icon size={15} className="shrink-0 text-neutral-300" />
          <span className="truncate text-sm font-bold text-neutral-100">
            {title}
          </span>
          <span className={cn(APP_SECTION_COUNT, "text-xs")}>{count}</span>
        </div>

        <ProgressBar
          decorative
          percent={percent}
          className="mt-2.5 h-1.5 bg-neutral-700/70 dark:bg-white/15"
          fillClassName="bg-primary/80 dark:bg-primary-light/80"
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
 * Mantém a janela Operate sangrando nas bordas direita e inferior com cabeçalho
 * de foco em largura total, 1ª coluna nítida e colunas adjacentes espiando sob
 * fade suave para que o formulário à esquerda permaneça como protagonista.
 */
export async function AuthGlassShowcase() {
  const t = await getTranslations("auth.layout.showcase");

  const typeHabit = t("typeHabit");
  const typeDaily = t("typeDaily");
  const typeTodo = t("typeTodo");

  const columns: {
    id: string;
    icon: "sun" | "briefcase" | "target";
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
      widthClass: "w-[310px] xl:w-[356px]",
      cards: [
        {
          id: "c1-1",
          kind: "daily",
          typeLabel: typeDaily,
          title: t("col1Task1Title"),
          completed: true,
          borderClass: "border-l-success-500/80",
          streakDays: 14,
          xpLabel: t("col1Task1Xp"),
          coinsLabel: t("col1Task1Coins"),
        },
        {
          id: "c1-2",
          kind: "todo",
          typeLabel: typeTodo,
          title: t("col1Task2Title"),
          borderClass: "border-l-purple-600/80 dark:border-l-purple-400/80",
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
          borderClass: "border-l-info/80",
          habitScore: t("col1Task3Score"),
          habitCycle: t("col1Task3Cycle"),
          streakDays: 9,
          xpLabel: t("col1Task3Xp"),
        },
      ],
    },
    {
      id: "col-2",
      icon: "briefcase",
      title: t("col2Title"),
      count: t("col2Count"),
      percent: 50,
      widthClass: "w-[310px] xl:w-[340px]",
      cards: [
        {
          id: "c2-1",
          kind: "daily",
          typeLabel: typeDaily,
          title: t("col2Task1Title"),
          borderClass: "border-l-warning-500/80",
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
          borderClass: "border-l-success-500/80",
          xpLabel: t("col2Task2Xp"),
          coinsLabel: t("col2Task2Coins"),
        },
        {
          id: "c2-3",
          kind: "todo",
          typeLabel: typeTodo,
          title: t("col2Task3Title"),
          borderClass: "border-l-info/80",
          tagLabel: t("col2Task3Tag"),
        },
      ],
    },
    {
      id: "col-3",
      icon: "target",
      title: t("col3Title"),
      count: t("col3Count"),
      percent: 50,
      widthClass: "w-[320px]",
      cards: [
        {
          id: "c3-1",
          kind: "todo",
          typeLabel: typeTodo,
          title: t("col3Task1Title"),
          borderClass: "border-l-warning-500/80",
          checklistLabel: t("col3Task1Checklist"),
          tagLabel: t("col3Task1Tag"),
        },
        {
          id: "c3-2",
          kind: "daily",
          typeLabel: typeDaily,
          title: t("col3Task2Title"),
          completed: true,
          borderClass: "border-l-success-500/80",
          tagLabel: t("col3Task2Tag"),
        },
      ],
    },
  ];

  return (
    <aside
      aria-hidden="true"
      className="hidden lg:flex lg:w-[46%] xl:w-1/2 self-start lg:sticky lg:top-0 lg:h-dvh flex-col overflow-hidden select-none pointer-events-none border-l border-neutral-700/60 dark:border-white/8 bg-surface/65 dark:bg-background relative"
    >
      {/* Lastro atmosférico discreto */}
      <div
        className="absolute inset-0 z-0 opacity-45 dark:opacity-65"
        style={{
          background:
            "radial-gradient(500px 360px at 20% 34%, var(--ambient-auth-2), transparent 74%)",
        }}
      />

      {/* Cabeçalho editorial contido */}
      <div className="relative z-10 shrink-0 pt-8 xl:pt-10 pl-8 xl:pl-12 pr-8 xl:pr-10">
        <h2 className="display-heading text-subtitle-s xl:text-subtitle-m font-semibold leading-snug tracking-tight text-neutral-100 max-w-[30ch]">
          {t("headline")}
        </h2>
        <p className="editorial-prose mt-1.5 text-body-s leading-relaxed text-neutral-300/85 max-w-[44ch]">
          {t("subtitle")}
        </p>
      </div>

      {/* Janela Operate sangrando na direita e base com fade radial suave */}
      <div
        className="relative z-10 mt-7 xl:mt-8 ml-8 xl:ml-12 flex-1 min-h-0 opacity-80 dark:opacity-75"
        style={{
          WebkitMaskImage: PREVIEW_EDGE_FADE_MASK,
          maskImage: PREVIEW_EDGE_FADE_MASK,
        }}
      >
        <div className="flex h-full w-full flex-col overflow-hidden rounded-tl-2xl border-t border-l border-neutral-600/70 dark:border-white/10 bg-background">
          {/* Barra superior calma (sem CTAs amarelos nem abas saturadas) */}
          <div className="flex shrink-0 items-center gap-3 border-b border-neutral-700/60 dark:border-white/8 bg-card/65 dark:bg-surface/35 px-5 py-3">
            <span className="flex size-5.5 shrink-0 items-center justify-center rounded-md border border-neutral-600/55 dark:border-white/12 bg-surface/80 dark:bg-white/5 text-neutral-200">
              <Layers size={12} />
            </span>
            <span className="truncate text-xs font-semibold text-neutral-100">
              {t("workspaceName")}
            </span>
          </div>

          {/* Cabeçalho de foco / briefing em largura total dentro do frame */}
          <div className="w-full shrink-0 px-5 pt-4 pb-3.5">
            <div className="app-card overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-4 py-2.5 min-w-0">
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="font-mono text-label-g font-medium text-neutral-400 shrink-0">
                    {t("briefingDate")}
                  </span>
                  <span className="display-heading truncate text-sm font-bold text-neutral-100">
                    {t("briefingGreeting")}
                  </span>
                </div>

                <span className="shrink-0 rounded-full border border-neutral-700/60 dark:border-white/10 bg-surface/80 dark:bg-white/5 px-2.5 py-0.5 font-mono text-label-g font-medium tabular-nums text-neutral-300">
                  {t("ratioBadge")}
                </span>
              </div>

              <div className="grid grid-cols-2 border-t border-neutral-700/60 dark:border-white/8 divide-x divide-neutral-700/60 dark:divide-white/8">
                <div className="min-w-0 px-4 py-2.5">
                  <span className="metric-label inline-flex items-center gap-1.5 text-neutral-300">
                    <Flame
                      size={12}
                      className="text-orange-600/85 dark:text-orange-400/85 shrink-0"
                    />
                    <span className="truncate">{t("kpiStreakLabel")}</span>
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1.5 min-w-0">
                    <span className="metric-value text-base text-neutral-100">
                      {t("kpiStreakValue")}
                    </span>
                    <span className="text-xs text-neutral-300 truncate">
                      {t("kpiStreakUnit")}
                    </span>
                  </div>
                </div>

                <div className="min-w-0 px-4 py-2.5">
                  <span className="metric-label inline-flex items-center gap-1.5 text-neutral-300">
                    <Timer
                      size={12}
                      className="text-sky-700/85 dark:text-sky-400/85 shrink-0"
                    />
                    <span className="truncate">{t("kpiFocusLabel")}</span>
                  </span>
                  <div className="mt-1.5 flex items-baseline gap-1.5 min-w-0">
                    <span className="metric-value text-base text-neutral-100 shrink-0">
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
                      className="h-1.5 flex-1 bg-neutral-700/75 dark:bg-white/15"
                      fillClassName="bg-info/80"
                    />
                    <span className="font-mono text-label-g font-semibold tabular-nums text-info/90 shrink-0">
                      {t("kpiFocusPercent")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1ª coluna nítida + 2ª/3ª colunas espiando no fade horizontal à direita */}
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
