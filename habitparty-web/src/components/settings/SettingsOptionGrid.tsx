"use client";

import { Check, Info, Loader2 } from "lucide-react";
import { type ReactNode, useId } from "react";
import type { SettingsOptionItem } from "@/types/settings";
import { cn } from "@/utils/cn";

interface SettingsOptionGridProps<T extends string | boolean> {
  statusMessage?: ReactNode;
  options: readonly SettingsOptionItem<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
  /** Bloqueia todas as opções (ex.: enquanto uma troca está em andamento). */
  disabled?: boolean;
  /** Opção cuja aplicação está em andamento — exibe um spinner no lugar do check. */
  pendingValue?: T | null;
  /** Visual density preset ("compact" matches stacked privacy option selectors). */
  variant?: "default" | "compact";
  /** Optional section heading & fieldset/radiogroup accessible label ID. */
  labelId?: string;
  /** Optional accessible label when no external heading ID is provided. */
  ariaLabel?: string;
  title?: string;
  description?: string;
  /** Aviso contextual exibido quando o grupo depende de outra opção (ex.: privacidade). */
  dependencyHint?: ReactNode;
  /** Atenua visualmente o grupo quando bloqueado por uma regra superior. */
  dimmed?: boolean;
}

/**
 * Componente unificado para grids de opções selecionáveis (Tema, Experiência, Idioma, Privacidade, etc.).
 * Usa inputs nativos `type="radio"` com `<label htmlFor>` restrito ao título e `aria-describedby`
 * apontando para a descrição — garantindo HTML5 válido, roving tabIndex e semântica acessível nativa.
 */
export function SettingsOptionGrid<T extends string | boolean>({
  statusMessage,
  options,
  selectedValue,
  onSelect,
  disabled = false,
  pendingValue = null,
  variant = "default",
  labelId,
  ariaLabel,
  title,
  description,
  dependencyHint,
  dimmed = false,
}: SettingsOptionGridProps<T>) {
  const isCompact = variant === "compact";
  const generatedGroupName = useId();
  const radioGroupName = labelId ?? generatedGroupName;

  const gridClassName = cn(
    isCompact
      ? cn(
          "grid grid-cols-1 gap-2.5 border-0 p-0 m-0",
          options.length === 2 || options.length === 4
            ? "sm:grid-cols-2"
            : "sm:grid-cols-3",
        )
      : cn(
          "grid grid-cols-1 gap-3.5 mt-1",
          options.length === 3
            ? "@lg:grid-cols-2 @3xl:grid-cols-3"
            : "@lg:grid-cols-2",
        ),
  );

  const optionButtons = options.map((option) => {
    const isSelected = option.value === selectedValue;
    const isPending = pendingValue !== null && option.value === pendingValue;
    const Icon = option.icon;
    const optionKey = String(option.value);
    const inputId = `${generatedGroupName}-${optionKey}`;
    const descId = option.description
      ? `${generatedGroupName}-${optionKey}-desc`
      : undefined;

    if (isCompact) {
      return (
        <div
          key={optionKey}
          aria-busy={isPending || undefined}
          className={cn(
            "relative flex flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors",
            disabled ? "opacity-60" : "",
            "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring has-[:focus-visible]:ring-offset-1 has-[:focus-visible]:ring-offset-background",
            isSelected
              ? "border-primary bg-primary/[0.07] dark:bg-primary/15 dark:border-primary-light/60"
              : "bg-surface/55 dark:bg-white/[0.025] border-neutral-700/75 dark:border-white/[0.09] hover:border-neutral-500 dark:hover:border-white/25 hover:bg-surface/80 dark:hover:bg-white/[0.045]",
          )}
        >
          <input
            id={inputId}
            type="radio"
            name={radioGroupName}
            value={optionKey}
            checked={isSelected}
            disabled={disabled}
            aria-describedby={descId}
            onChange={() => onSelect(option.value)}
            className="sr-only"
          />
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={inputId}
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-bold text-neutral-50 after:absolute after:inset-0 after:rounded-xl after:content-['']",
                disabled ? "after:cursor-not-allowed" : "after:cursor-pointer",
              )}
            >
              {Icon && (
                <Icon
                  size={14}
                  className={cn(
                    "shrink-0",
                    isSelected
                      ? "text-primary dark:text-primary-light"
                      : "text-neutral-400",
                  )}
                  aria-hidden="true"
                />
              )}
              <span>{option.title}</span>
            </label>
            {isPending ? (
              <Loader2
                size={14}
                className="text-primary dark:text-primary-light shrink-0 motion-safe:animate-spin"
                aria-hidden="true"
              />
            ) : (
              isSelected && (
                <Check
                  size={14}
                  className="text-primary dark:text-primary-light shrink-0"
                  aria-hidden="true"
                />
              )
            )}
          </div>
          {option.description && (
            <p
              id={descId}
              className="text-label-g text-neutral-300 leading-snug"
            >
              {option.description}
            </p>
          )}
        </div>
      );
    }

    return (
      <div
        key={optionKey}
        aria-busy={isPending || undefined}
        className={cn(
          "relative rounded-xl border text-left flex items-start justify-between gap-4 transition-colors h-full p-4",
          "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring has-[:focus-visible]:ring-offset-1 has-[:focus-visible]:ring-offset-background",
          isSelected
            ? "border-primary bg-primary/[0.07] dark:bg-primary/15 dark:border-primary-light/60"
            : "bg-surface/55 dark:bg-white/[0.025] border-neutral-700/75 dark:border-white/[0.09] hover:border-neutral-500 dark:hover:border-white/25 hover:bg-surface/80 dark:hover:bg-white/[0.045]",
          disabled && !isSelected && "opacity-60",
        )}
      >
        <input
          id={inputId}
          type="radio"
          name={radioGroupName}
          value={optionKey}
          checked={isSelected}
          disabled={disabled}
          aria-describedby={descId}
          onChange={() => onSelect(option.value)}
          className="sr-only"
        />
        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            {Icon && (
              <div
                aria-hidden="true"
                className={cn(
                  "size-8 rounded-lg flex items-center justify-center border shrink-0 transition-colors",
                  isSelected
                    ? "bg-primary/12 border-primary/35 text-primary dark:bg-primary/25 dark:border-primary-light/40 dark:text-primary-light"
                    : "bg-surface border-neutral-700/75 dark:border-white/10 text-neutral-300",
                )}
              >
                <Icon size={16} aria-hidden="true" />
              </div>
            )}
            <label
              htmlFor={inputId}
              className={cn(
                "text-body-m font-bold text-neutral-50 after:absolute after:inset-0 after:rounded-xl after:content-['']",
                disabled ? "after:cursor-wait" : "after:cursor-pointer",
              )}
            >
              {option.title}
            </label>
            {option.badge && (
              <span className="text-label-g font-semibold px-2 py-0.5 rounded-md bg-primary/12 dark:bg-primary/20 text-primary dark:text-primary-light border border-primary/25 dark:border-primary-light/30">
                {option.badge}
              </span>
            )}
          </div>

          {option.description && (
            <p
              id={descId}
              className="editorial-prose text-body-s text-neutral-300 leading-relaxed"
            >
              {option.description}
            </p>
          )}
        </div>

        {isPending ? (
          <div className="size-6 rounded-full bg-primary/15 text-primary dark:text-primary-light flex items-center justify-center shrink-0 mt-0.5">
            <Loader2
              size={14}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          </div>
        ) : (
          isSelected && (
            <div className="size-6 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 mt-0.5">
              <Check size={14} className="stroke-3" aria-hidden="true" />
            </div>
          )
        )}
      </div>
    );
  });

  const statusAndGrid = (
    <>
      {statusMessage && (
        <div
          aria-live="polite"
          className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] flex items-center gap-2.5 w-full sm:w-fit max-w-full px-3.5 py-2.5 text-body-s text-neutral-200"
        >
          <Info
            size={16}
            className="shrink-0 text-primary dark:text-primary-light"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">{statusMessage}</div>
        </div>
      )}

      <div
        role="radiogroup"
        aria-labelledby={labelId}
        aria-label={!labelId ? ariaLabel : undefined}
        aria-disabled={disabled || undefined}
        className={gridClassName}
      >
        {optionButtons}
      </div>
    </>
  );

  if (title) {
    return (
      <fieldset
        className={cn(
          "@container flex flex-col border-0 p-0 m-0 min-w-0",
          isCompact ? "gap-2.5" : "gap-4",
          dimmed && "cursor-not-allowed",
        )}
      >
        <legend
          id={labelId}
          className="text-body-s font-bold text-neutral-50 p-0 float-none w-full"
        >
          {title}
        </legend>
        {description && (
          <p className="text-xs text-neutral-400 -mt-1.5 leading-relaxed">
            {description}
          </p>
        )}
        {dependencyHint && (
          <p
            aria-live="polite"
            className="text-label-g font-medium text-gold-ink dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5"
          >
            {dependencyHint}
          </p>
        )}

        {statusAndGrid}
      </fieldset>
    );
  }

  return (
    <div
      className={cn(
        "@container flex flex-col",
        isCompact ? "gap-2.5" : "gap-4",
        dimmed && "cursor-not-allowed",
      )}
    >
      {statusAndGrid}
    </div>
  );
}
