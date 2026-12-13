import { useId } from "react";
import { cn } from "@/utils";

const DEFAULT_CONSISTENCY_VALUES = [36, 52, 46, 72, 66, 86, 78] as const;

interface Point {
  key: string;
  x: number;
  y: number;
}

/**
 * Constrói uma curva cúbica suave (Catmull-Rom) a partir de pontos normalizados.
 * Garante geometria matemática precisa sem depender de bibliotecas externas de gráfico.
 */
function buildSmoothCurvePath(points: readonly Point[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  }

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  const tension = 0.22;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return path;
}

export interface ConsistencyAreaChartProps {
  values?: readonly number[];
  dayLabels?: readonly string[];
  highlightIndex?: number;
  highlightDate?: string;
  highlightMetric?: string;
  ariaLabel?: string;
  height?: number;
  showGrid?: boolean;
  className?: string;
}

/**
 * Gráfico de área suave inspirado em painéis de telemetria minimalistas (Ghost-style),
 * construído exclusivamente sobre os tokens do HabitParty (--color-primary-light e --color-magenta).
 */
export function ConsistencyAreaChart({
  values = DEFAULT_CONSISTENCY_VALUES,
  dayLabels,
  highlightIndex = 5,
  highlightDate,
  highlightMetric,
  ariaLabel,
  height = 104,
  showGrid = true,
  className,
}: ConsistencyAreaChartProps) {
  const uid = useId().replace(/:/g, "");
  const strokeGradId = `hp-curve-stroke-${uid}`;
  const fillGradId = `hp-curve-fill-${uid}`;

  const safeValues = values.length >= 2 ? values : DEFAULT_CONSISTENCY_VALUES;
  const viewWidth = 320;
  const viewHeight = height;
  const padX = 10;
  const padTop = 14;
  const padBottom = 10;
  const plotWidth = viewWidth - padX * 2;
  const plotHeight = viewHeight - padTop - padBottom;

  const maxVal = Math.max(...safeValues, 100);
  const minVal = Math.min(...safeValues, 0);
  const span = Math.max(maxVal - minVal, 1);

  const points: Point[] = safeValues.map((val, position) => {
    const x =
      padX + (position / Math.max(safeValues.length - 1, 1)) * plotWidth;
    const normalized = (val - minVal) / span;
    const y = padTop + (1 - normalized) * plotHeight;
    return { key: `pt-${x.toFixed(2)}-${y.toFixed(2)}`, x, y };
  });

  const clampedHighlight = Math.min(
    Math.max(highlightIndex, 0),
    points.length - 1,
  );
  const activePoint = points[clampedHighlight];
  const linePath = buildSmoothCurvePath(points);
  const baselineY = viewHeight - padBottom;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${baselineY.toFixed(2)} L ${points[0].x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

  const tooltipAlignRight = clampedHighlight >= Math.floor(points.length / 2);

  const axisItems = (dayLabels ?? []).map((label, position) => ({
    key: `axis-${position}-${label}`,
    label,
    isActive: position === clampedHighlight,
  }));

  return (
    <figure
      className={cn("relative m-0 w-full select-none", className)}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {ariaLabel && <figcaption className="sr-only">{ariaLabel}</figcaption>}

      <div className="relative w-full" aria-hidden="true">
        <svg
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          className="block w-full h-auto overflow-visible"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={strokeGradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--color-primary-light)" />
              <stop offset="55%" stopColor="var(--color-magenta)" />
              <stop offset="100%" stopColor="var(--color-primary-light)" />
            </linearGradient>

            <linearGradient id={fillGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop
                offset="0%"
                stopColor="var(--color-magenta)"
                stopOpacity="0.28"
              />
              <stop
                offset="75%"
                stopColor="var(--color-primary)"
                stopOpacity="0.08"
              />
              <stop
                offset="100%"
                stopColor="var(--color-primary)"
                stopOpacity="0"
              />
            </linearGradient>
          </defs>

          {/* Grade vertical pontilhada discreta */}
          {showGrid &&
            points.map((pt) => (
              <line
                key={pt.key}
                x1={pt.x}
                y1={padTop - 4}
                x2={pt.x}
                y2={baselineY}
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="2 4"
                className="text-neutral-500/30 dark:text-white/[0.08]"
              />
            ))}

          {/* Linha de base sutil */}
          <line
            x1={padX}
            y1={baselineY}
            x2={viewWidth - padX}
            y2={baselineY}
            stroke="currentColor"
            strokeWidth="1"
            className="text-neutral-600/55 dark:text-white/[0.08]"
          />

          {/* Preenchimento translúcido sob a curva */}
          <path d={areaPath} fill={`url(#${fillGradId})`} />

          {/* Crosshair vertical no ponto destacado */}
          <line
            x1={activePoint.x}
            y1={padTop - 6}
            x2={activePoint.x}
            y2={baselineY}
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="2 3"
            className="text-neutral-400/70 dark:text-white/25"
          />

          {/* Curva principal */}
          <path
            d={linePath}
            fill="none"
            stroke={`url(#${strokeGradId})`}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Ponto destacado com anel nítido */}
          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r="6.5"
            fill="var(--color-magenta)"
            fillOpacity="0.18"
          />
          <circle
            cx={activePoint.x}
            cy={activePoint.y}
            r="3.5"
            fill="var(--color-card)"
            stroke="var(--color-magenta)"
            strokeWidth="2"
          />
        </svg>

        {/* Tooltip estático limpo ancorado dentro do container */}
        {highlightMetric && (
          <div
            className={cn(
              "pointer-events-none absolute top-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] leading-tight shadow-sm",
              "bg-card/95 border-neutral-600/80 text-neutral-50",
              "dark:bg-popover/95 dark:border-white/14 dark:text-neutral-50",
              tooltipAlignRight ? "right-2" : "left-2",
            )}
          >
            {highlightDate && (
              <span className="block text-[10px] font-medium text-neutral-400 dark:text-neutral-300">
                {highlightDate}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-mono font-semibold tabular-nums text-neutral-50">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full border-2 border-magenta bg-card dark:bg-popover"
              />
              {highlightMetric}
            </span>
          </div>
        )}
      </div>

      {/* Eixo X opcional */}
      {axisItems.length > 0 && (
        <div
          aria-hidden="true"
          className="mt-1.5 flex items-center justify-between px-1 font-mono text-[11px] tabular-nums text-neutral-400"
        >
          {axisItems.map((item) => (
            <span
              key={item.key}
              className={cn(
                item.isActive &&
                  "font-semibold text-neutral-100 dark:text-neutral-50",
              )}
            >
              {item.label}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}

export interface EconomyPulsePair {
  id: string;
  earned: number;
  spent: number;
}

const DEFAULT_ECONOMY_PULSE_PAIRS: readonly EconomyPulsePair[] = [
  { id: "d01", earned: 62, spent: 20 },
  { id: "d02", earned: 78, spent: 28 },
  { id: "d03", earned: 54, spent: 16 },
  { id: "d04", earned: 88, spent: 30 },
  { id: "d05", earned: 72, spent: 24 },
  { id: "d06", earned: 94, spent: 34 },
  { id: "d07", earned: 68, spent: 22 },
  { id: "d08", earned: 82, spent: 26 },
  { id: "d09", earned: 90, spent: 32 },
  { id: "d10", earned: 74, spent: 20 },
  { id: "d11", earned: 84, spent: 28 },
  { id: "d12", earned: 96, spent: 30 },
] as const;

export interface EconomyPulseBarsProps {
  pairs?: readonly EconomyPulsePair[];
  earnedLabel?: string;
  spentLabel?: string;
  ratioLabel?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Barras verticais duplas em HTML/Tailwind representando a economia 3:1
 * do HabitParty (esforço conquistado em --color-gold-graphic vs. lazer resgatado em --color-magenta).
 */
export function EconomyPulseBars({
  pairs = DEFAULT_ECONOMY_PULSE_PAIRS,
  earnedLabel,
  spentLabel,
  ratioLabel = "3:1",
  ariaLabel,
  className,
}: EconomyPulseBarsProps) {
  return (
    <figure
      className={cn("m-0 flex flex-col gap-2.5 select-none", className)}
      aria-hidden={ariaLabel ? undefined : true}
    >
      {ariaLabel && <figcaption className="sr-only">{ariaLabel}</figcaption>}

      <div
        aria-hidden="true"
        className="flex h-11 items-end justify-between gap-1.5 px-0.5"
      >
        {pairs.map((pair) => {
          const earnedH = Math.min(100, Math.max(18, pair.earned));
          const spentH = Math.min(100, Math.max(12, pair.spent));
          return (
            <div
              key={pair.id}
              className="flex h-full flex-1 items-end justify-center gap-[2px]"
            >
              <span
                className="w-1.5 rounded-full bg-gold/95 dark:bg-gold/85"
                style={{ height: `${earnedH}%` }}
              />
              <span
                className="w-1.5 rounded-full bg-magenta/75 dark:bg-magenta/85"
                style={{ height: `${spentH}%` }}
              />
            </div>
          );
        })}
      </div>

      {(earnedLabel || spentLabel || ratioLabel) && (
        <div
          aria-hidden="true"
          className="flex items-center justify-between gap-2 text-[11px] text-neutral-400 dark:text-neutral-300"
        >
          <div className="flex items-center gap-3">
            {earnedLabel && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-gold" />
                <span>{earnedLabel}</span>
              </span>
            )}
            {spentLabel && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-magenta" />
                <span>{spentLabel}</span>
              </span>
            )}
          </div>
          {ratioLabel && (
            <span className="font-mono font-semibold tabular-nums text-neutral-100">
              {ratioLabel}
            </span>
          )}
        </div>
      )}
    </figure>
  );
}
