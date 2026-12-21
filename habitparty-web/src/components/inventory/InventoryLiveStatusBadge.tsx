import { Pause, Play, Radio } from "lucide-react";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { useIsClient } from "@/hooks/useIsClient";
import { useFocusTimerStore } from "@/store/focusTimerStore";
import { cn, STOP_DRAG_PROPAGATION_PROPS } from "@/utils";
import { formatFocusTime } from "@/utils/focusFormatters";

interface InventoryLiveStatusBadgeProps {
  itemIds: string[];
  variant?: "card" | "row";
  isGamified?: boolean;
}

/**
 * Leaf isolado e memoizado que assina o `useFocusTimerStore` com 1 seletor primitivo
 * apenas para itens `IN_FOCUS`, diferenciando visualmente um cupom estacionado no palco ("No palco")
 * de um cupom em contagem regressiva ativa ("Rodando agora · MM:SS") sem re-renderizar o resto do catálogo.
 */
export const InventoryLiveStatusBadge = memo(function InventoryLiveStatusBadge({
  itemIds,
  variant = "card",
  isGamified = true,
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
      <span className="inline-flex items-center gap-1 shrink-0 max-w-full min-w-0">
        <span
          className={cn(
            "inline-flex items-center gap-1 font-semibold rounded-md border leading-none min-w-0 font-mono tabular-nums",
            variant === "row"
              ? "text-label-g px-2 py-0.5"
              : "text-tiny px-1.5 py-0.5",
            isRunning
              ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              : isGamified
                ? "border-amber-500/40 bg-amber-500/12 text-gold-ink dark:border-gold/40 dark:text-amber-300"
                : "border-sky-500/40 bg-sky-500/12 text-sky-700 dark:border-sky-400/40 dark:text-sky-300",
          )}
        >
          <Radio
            size={10}
            className={cn("shrink-0", isRunning && "motion-safe:animate-pulse")}
            aria-hidden="true"
          />
          <span className="truncate">
            {isRunning ? t("runningNow") : t("pausedInFocus")}
            {Number.isFinite(liveSeconds)
              ? ` · ${formatFocusTime(liveSeconds)}`
              : ""}
          </span>
        </span>
        <button
          type="button"
          {...STOP_DRAG_PROPAGATION_PROPS}
          onClick={(e) => {
            e.stopPropagation();
            useFocusTimerStore.getState().toggleTimer();
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-label={isRunning ? t("pauseTimerAria") : t("resumeTimerAria")}
          title={isRunning ? t("pauseTimerAria") : t("resumeTimerAria")}
          className={cn(
            "inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring shrink-0",
            "size-6 pointer-coarse:min-w-10 pointer-coarse:min-h-10",
            isRunning
              ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
              : isGamified
                ? "border-amber-500/40 bg-amber-500/12 text-gold-ink dark:text-amber-300 hover:bg-amber-500/20"
                : "border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20",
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
        "inline-flex items-center gap-1 font-semibold rounded-md border leading-none shrink-0 whitespace-nowrap",
        isGamified
          ? "border-amber-500/40 bg-amber-500/12 text-gold-ink dark:border-gold/40 dark:text-amber-300"
          : "border-sky-500/40 bg-sky-500/12 text-sky-700 dark:border-sky-400/40 dark:text-sky-300",
        variant === "row"
          ? "text-label-g px-2 py-0.5"
          : "text-tiny px-1.5 py-0.5",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          isGamified
            ? "bg-gold-ink dark:bg-amber-400"
            : "bg-sky-600 dark:bg-sky-400",
        )}
      />
      <span>{t("stagedInFocus")}</span>
    </span>
  );
});
