import { Pause, Play, Radio } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { useIsClient } from "@/hooks/useIsClient";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { cn } from "@/utils";
import { formatFocusTime } from "@/utils/focusFormatters";

interface InventoryLiveStatusBadgeProps {
  itemIds: string[];
  variant?: "card" | "row";
}

/**
 * Leaf isolado e memoizado que assina o `useFocusTimerStore` com 1 seletor primitivo
 * apenas para itens `IN_FOCUS`, diferenciando visualmente um cupom estacionado no palco ("No palco")
 * de um cupom em contagem regressiva ativa ("Rodando agora · MM:SS") sem re-renderizar o resto do catálogo.
 */
export const InventoryLiveStatusBadge = memo(function InventoryLiveStatusBadge({
  itemIds,
  variant = "card",
}: InventoryLiveStatusBadgeProps) {
  const t = useTranslations("inventory.card");
  const isClient = useIsClient();

  // Retorno primitivo único evita re-renderizações desnecessárias e early-exit quando o timer não está em cupom
  const liveSnapshot = useFocusTimerStore((state) => {
    if (
      !state.isActive ||
      state.target?.type !== "inventory" ||
      !state.target.id ||
      !itemIds.includes(state.target.id)
    ) {
      return null;
    }
    return `${state.isPaused ? "P" : "R"}:${state.secondsRemaining}`;
  });

  const parsedStatus =
    isClient && liveSnapshot
      ? {
          isRunning: liveSnapshot.startsWith("R:"),
          isPaused: liveSnapshot.startsWith("P:"),
          liveSeconds: Number(liveSnapshot.slice(2)),
        }
      : null;

  if (parsedStatus) {
    const { isRunning, liveSeconds } = parsedStatus;
    return (
      <span className="inline-flex items-center gap-1 shrink-0">
        <span
          className={cn(
            "inline-flex items-center gap-1 font-bold rounded-md border leading-none shrink-0 whitespace-nowrap tabular-nums",
            variant === "row"
              ? "text-label-m px-2 py-0.5"
              : "text-tiny px-1.5 py-0.5",
            isRunning
              ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-300",
          )}
        >
          <Radio
            size={10}
            className={cn("shrink-0", isRunning && "motion-safe:animate-pulse")}
            aria-hidden="true"
          />
          <span>
            {isRunning ? t("runningNow") : t("pausedInFocus")}
            {Number.isFinite(liveSeconds)
              ? ` · ${formatFocusTime(liveSeconds)}`
              : ""}
          </span>
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            useFocusTimerStore.getState().toggleTimer();
          }}
          aria-label={isRunning ? t("pauseTimerAria") : t("resumeTimerAria")}
          title={isRunning ? t("pauseTimerAria") : t("resumeTimerAria")}
          className={cn(
            "inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
            variant === "row" ? "w-5 h-5" : "w-4.5 h-4.5",
            isRunning
              ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25"
              : "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-300 hover:bg-amber-500/25",
          )}
        >
          {isRunning ? (
            <Pause size={10} aria-hidden="true" />
          ) : (
            <Play size={10} aria-hidden="true" />
          )}
        </button>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 font-bold rounded-md border border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300 leading-none shrink-0 whitespace-nowrap",
        variant === "row"
          ? "text-label-m px-2 py-0.5"
          : "text-tiny px-1.5 py-0.5",
      )}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />
      <span>{t("stagedInFocus")}</span>
    </span>
  );
});
