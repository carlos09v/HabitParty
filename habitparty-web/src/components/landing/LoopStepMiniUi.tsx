import { Check, Flame, Minus, Plus, Timer } from "lucide-react";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { cn } from "@/utils";

export interface LoopStepMiniUiLabels {
  dailyTask?: string;
  habitTask?: string;
  streak?: string;
  focusCycle?: string;
  effortLabel?: string;
  leisureLabel?: string;
}

export interface LoopStepMiniUiProps {
  stepId: "step1" | "step2" | "step3";
  labels?: LoopStepMiniUiLabels;
  className?: string;
}

const MINI_UI_SHELL_CLASS =
  "h-[104px] rounded-xl border border-neutral-700/75 dark:border-white/[0.08] bg-surface/65 dark:bg-background/55 px-3.5 py-3 flex flex-col justify-between select-none";

/**
 * Micro-diagramas de UI reais em HTML/Tailwind para as 3 etapas de "Como Funciona".
 * Todos travados na mesma altura (h-[104px]) para alinhar os títulos das 3 colunas em régua.
 */
export function LoopStepMiniUi({
  stepId,
  labels,
  className,
}: LoopStepMiniUiProps) {
  if (stepId === "step1") {
    return (
      <div aria-hidden="true" className={cn(MINI_UI_SHELL_CLASS, className)}>
        {/* Linha 1: Diária concluída com ofensiva */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md bg-success-500/18 text-success-400">
              <Check className="h-3 w-3 stroke-[2.75]" />
            </span>
            <span className="truncate text-xs font-medium text-neutral-100">
              {labels?.dailyTask ?? "Deep Work · 1h"}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold tabular-nums text-gold-ink dark:text-gold">
            <Flame className="h-3 w-3" />
            {labels?.streak ?? "14d"}
          </span>
        </div>

        {/* Linha 2: Hábito +/- com contador tabular */}
        <div className="flex items-center justify-between gap-2 border-t border-neutral-700/55 dark:border-white/[0.06] pt-2.5">
          <span className="truncate text-xs text-neutral-300">
            {labels?.habitTask ?? "2L"}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-md border border-neutral-600/80 dark:border-white/12 text-neutral-400">
              <Minus className="h-2.5 w-2.5" />
            </span>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-neutral-100 px-1">
              3/4
            </span>
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/15 dark:bg-primary/25 text-primary dark:text-primary-light">
              <Plus className="h-2.5 w-2.5" />
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (stepId === "step2") {
    return (
      <div aria-hidden="true" className={cn(MINI_UI_SHELL_CLASS, className)}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-neutral-300">
            <Timer className="h-3.5 w-3.5 text-info shrink-0" />
            <span className="text-xs font-medium">
              {labels?.focusCycle ?? "Pomodoro"}
            </span>
          </div>
          <span className="font-mono text-lg font-semibold leading-none tabular-nums tracking-tight text-neutral-50">
            25:00
          </span>
        </div>

        {/* Barra limpa de progresso do ciclo */}
        <div className="space-y-1.5">
          <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-700/60 dark:bg-white/[0.08]">
            <div className="h-full w-[68%] rounded-full bg-info" />
          </div>
          <div className="flex items-center justify-between font-mono text-label-g leading-none tabular-nums text-neutral-400">
            <span>03 / 04</span>
            <span className="text-info font-semibold">68%</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div aria-hidden="true" className={cn(MINI_UI_SHELL_CLASS, className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold tabular-nums text-neutral-100">
          3:1
        </span>
        <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-gold-ink dark:text-gold">
          <CoinIcon size={12} variant="coin" />
          +120
        </span>
      </div>

      {/* Barra segmentada proporcional com amarelo-ouro vivo (bg-gold) + magenta */}
      <div className="space-y-1.5">
        <div className="flex h-2 w-full gap-1 overflow-hidden rounded-full">
          <div className="h-full w-3/4 rounded-l-full bg-gold" />
          <div className="h-full w-1/4 rounded-r-full bg-magenta/85" />
        </div>
        <div className="flex items-center justify-between text-label-g leading-none text-neutral-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" />
            {labels?.effortLabel ?? "3h"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-magenta" />
            {labels?.leisureLabel ?? "1h"}
          </span>
        </div>
      </div>
    </div>
  );
}
