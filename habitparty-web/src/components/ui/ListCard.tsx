import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import type { ListCardProps } from "@/types/ui";
import { cn } from "@/utils";

interface ExtendedListCardProps extends ListCardProps {
  reserveFilterSpace?: boolean;
  titleExtra?: ReactNode;
}

export function ListCard({
  title,
  count,
  subtitle,
  icon,
  isAdd,
  disabled,
  as = "button",
  reserveMenuSpace = false,
  reserveFilterSpace = false,
  titleExtra,
  onClick,
  onContextMenu,
  className,
}: ExtendedListCardProps) {
  const t = useTranslations("ui.listCard");

  // Extrai progresso caso `count` esteja no formato "concluídas/total"
  let progressPercent: number | null = null;
  let isAllDone = false;
  if (!isAdd && count && count.includes("/")) {
    const [doneStr, totalStr] = count.split("/");
    const done = Number.parseInt(doneStr, 10);
    const total = Number.parseInt(totalStr, 10);
    if (!Number.isNaN(done) && !Number.isNaN(total) && total > 0) {
      progressPercent = Math.min(100, Math.round((done / total) * 100));
      isAllDone = done === total;
    } else if (total === 0) {
      progressPercent = 0;
    }
  }

  const sharedClasses = cn(
    "flex flex-col justify-between transition-[background-color,border-color,color,opacity] duration-150 w-full rounded-xl select-none text-left relative overflow-hidden p-2.5 sm:p-3 gap-1.5 min-h-[72px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
    disabled
      ? "bg-surface/70 dark:bg-neutral-900/40 border border-neutral-600/70 dark:border-neutral-700/50 text-neutral-400 cursor-not-allowed opacity-80"
      : isAdd
        ? "items-center justify-center text-center cursor-pointer group border border-dashed border-neutral-600/70 dark:border-white/20 text-neutral-300 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/35 hover:bg-neutral-50/4 colorful:border-primary/35 colorful:dark:border-primary-light/30 colorful:hover:border-primary/60 colorful:dark:hover:border-primary-light/55 colorful:hover:bg-primary/6 colorful:dark:hover:bg-primary/14"
        : isAllDone
          ? "app-card cursor-pointer group text-neutral-50 border-emerald-500/45 dark:border-emerald-400/35 bg-emerald-500/4 dark:bg-emerald-500/7 hover:border-emerald-500/65 dark:hover:border-emerald-400/55 colorful:border-emerald-500/55 colorful:dark:border-emerald-400/45"
          : "app-card cursor-pointer group text-neutral-50 hover:bg-card-hover dark:hover:bg-surface/80 hover:border-neutral-500/80 dark:hover:border-white/22 colorful:hover:border-primary/45 colorful:dark:hover:border-primary-light/40",
    className,
  );

  const innerContent = (
    <>
      {/* Topo: Ícone neutro à esquerda + Contador mono à direita */}
      <div
        className={cn(
          "flex items-center w-full gap-2",
          isAdd ? "justify-center" : "justify-between",
          reserveMenuSpace && !isAdd && (reserveFilterSpace ? "pr-14" : "pr-7"),
        )}
      >
        {icon && (
          <div
            className={cn(
              "flex items-center justify-center transition-colors shrink-0 w-5 h-5",
              !disabled &&
                !isAdd &&
                "colorful:size-7 colorful:rounded-lg colorful:border",
              disabled
                ? "text-neutral-400"
                : isAdd
                  ? "text-neutral-300 group-hover:text-neutral-50 colorful:text-primary colorful:dark:text-primary-light"
                  : isAllDone
                    ? "text-success-300 dark:text-emerald-400 colorful:bg-emerald-500/12 colorful:border-emerald-500/30"
                    : "text-primary dark:text-primary-light group-hover:text-primary-dark dark:group-hover:text-neutral-50 colorful:bg-primary/12 colorful:dark:bg-primary/22 colorful:border-primary/25 colorful:dark:border-primary-light/30",
            )}
          >
            {icon}
          </div>
        )}

        {!isAdd && count && (
          <span
            className={cn(
              "font-mono font-semibold tabular-nums transition-colors shrink-0 text-xs colorful:px-2 colorful:py-0.5 colorful:rounded-md colorful:border",
              isAllDone
                ? "text-success-300 dark:text-emerald-400 font-bold colorful:bg-emerald-500/12 colorful:border-emerald-500/30"
                : "text-neutral-200 group-hover:text-neutral-50 colorful:bg-primary/10 colorful:dark:bg-primary/20 colorful:border-primary/22 colorful:dark:border-primary-light/25 colorful:text-primary colorful:dark:text-primary-light",
            )}
          >
            {count}
          </span>
        )}
      </div>

      {/* Base: Nome da lista + Barra de progresso (ou subtítulo) */}
      <div
        className={cn(
          "flex flex-col w-full min-w-0",
          isAdd ? "items-center gap-0.5" : "gap-1.5",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-1.5 w-full min-w-0",
            isAdd ? "justify-center" : "justify-between",
          )}
        >
          <span
            className={cn(
              "font-semibold truncate max-w-full leading-tight transition-colors text-body-s",
              disabled
                ? "text-neutral-400"
                : isAdd
                  ? "text-neutral-200 group-hover:text-neutral-50"
                  : "text-neutral-100 group-hover:text-neutral-50",
            )}
          >
            {title}
          </span>
          {!isAdd && titleExtra}
        </div>

        {!isAdd && progressPercent !== null ? (
          <ProgressBar
            as="span"
            decorative
            percent={progressPercent}
            className="h-1.5 bg-neutral-700/75 dark:bg-white/18"
            fillClassName={cn(
              "transition-[transform,background-color] duration-300",
              isAllDone
                ? "bg-emerald-500 dark:bg-emerald-400 colorful:bg-linear-to-r colorful:from-emerald-500 colorful:to-emerald-400"
                : "bg-primary dark:bg-primary-light colorful:bg-linear-to-r colorful:from-primary colorful:to-primary-light",
            )}
          />
        ) : subtitle ? (
          <span
            className={cn(
              "font-medium leading-tight text-tiny truncate max-w-full",
              disabled
                ? "text-neutral-400"
                : "text-neutral-400 group-hover:text-neutral-200",
            )}
          >
            {subtitle}
          </span>
        ) : isAdd ? (
          <span className="font-medium text-neutral-400 group-hover:text-neutral-200 leading-tight text-tiny">
            {t("newList")}
          </span>
        ) : null}
      </div>
    </>
  );

  if (as === "div") {
    return <div className={sharedClasses}>{innerContent}</div>;
  }

  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      onContextMenu={disabled ? undefined : onContextMenu}
      disabled={disabled}
      aria-disabled={disabled}
      className={sharedClasses}
    >
      {innerContent}
    </button>
  );
}
