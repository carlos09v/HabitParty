import {
  AlertTriangle,
  Backpack,
  Crown,
  GripVertical,
  HelpCircle,
  Loader2,
  Lock,
  MoreVertical,
  Package,
  Pin,
  Target,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { MouseEvent, ReactNode } from "react";
import { APP_ACTION_VIP } from "@/components/ui/appActionStyles";
import { RetryRefreshButton } from "@/components/ui/RetryRefreshButton";
import type { CatalogDragHandleProps } from "@/hooks/useCatalogItemInteraction";
import type { MysteryPopoverBridge } from "@/hooks/useMysteryBoxItemPopover";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { RewardTypeMessageKey } from "@/types/reward";
import {
  cn,
  formatCoins,
  openContextMenuFromButton,
  STOP_DRAG_PROPAGATION_PROPS,
} from "@/utils";
import { resolveCatalogActionTooltip } from "@/utils/catalogItemVisuals";

type CatalogUtilityVariant = "card" | "row";

/**
 * Resolve o estado Premium do usuário a partir da store hidratada com fallback para o valor SSR inicial.
 */
export function useResolvedIsPremium(initialIsPremium: boolean): boolean {
  return useUserStore((s) =>
    s.user !== null ? Boolean(s.is_Premium) : initialIsPremium,
  );
}

/**
 * Banner padronizado de erro de carregamento para `/rewards` e `/inventory`.
 */
export function CatalogLoadErrorBanner({
  title,
  description,
  retryLabel,
}: {
  title: string;
  description: string;
  retryLabel: string;
}) {
  return (
    <section className="flex-1 min-h-0 flex flex-col gap-4 w-full pb-10">
      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-danger-500/35 bg-danger-500/10 p-4 text-xs text-danger-300"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            size={16}
            aria-hidden="true"
            className="shrink-0 mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-bold">{title}</span>
            <span className="opacity-90">{description}</span>
          </div>
        </div>
        <RetryRefreshButton
          label={retryLabel}
          iconSize={14}
          className="px-3 py-1.5 rounded-lg bg-danger-500 hover:bg-danger-hover text-white font-bold shrink-0 transition-colors"
        />
      </div>
    </section>
  );
}

/**
 * Banner compartilhado de Mochila/Inventário lotado entre `/rewards` e `/inventory`.
 */
export function BackpackFullBanner({
  isGamified,
  message,
  isPremium,
  upgradeLabel,
  onOpenUpgradeModal,
  boxedIcon = false,
  actionSlot,
}: {
  isGamified: boolean;
  message: string;
  isPremium: boolean;
  upgradeLabel: string;
  onOpenUpgradeModal?: () => void;
  boxedIcon?: boolean;
  actionSlot?: ReactNode;
}) {
  const InventoryIcon = isGamified ? Backpack : Package;

  return (
    <output className="app-card flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border-amber-500/40 bg-amber-500/8 text-gold-ink dark:text-amber-300 text-xs">
      <div className="flex items-center gap-2.5 min-w-0">
        {boxedIcon ? (
          <span
            className="inline-flex items-center justify-center size-6 rounded-lg bg-amber-500/12 border border-amber-500/25 shrink-0"
            aria-hidden="true"
          >
            <InventoryIcon size={13} />
          </span>
        ) : (
          <InventoryIcon size={14} className="shrink-0" aria-hidden="true" />
        )}
        <span className="font-medium leading-snug">{message}</span>
      </div>
      {(actionSlot || (!isPremium && onOpenUpgradeModal)) && (
        <div className="flex items-center gap-2 shrink-0">
          {actionSlot}
          {!isPremium && onOpenUpgradeModal && (
            <button
              type="button"
              onClick={onOpenUpgradeModal}
              className={cn(APP_ACTION_VIP, "shrink-0")}
            >
              <Crown size={12} aria-hidden="true" />
              <span>{upgradeLabel}</span>
            </button>
          )}
        </div>
      )}
    </output>
  );
}

interface CatalogCapacityPillProps {
  current: number;
  max: number;
  isPremium: boolean;
  isWarning?: boolean;
  title: string;
}

/**
 * Pílula compartilhada de capacidade/cota exibida na barra de filtros da Loja e da Mochila.
 */
export function CatalogCapacityPill({
  current,
  max,
  isPremium,
  isWarning = false,
  title,
}: CatalogCapacityPillProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono text-xs font-medium tabular-nums",
        isWarning
          ? "border-amber-500/45 bg-amber-500/12 text-gold-ink dark:text-amber-300"
          : "border-neutral-700/75 bg-surface dark:border-white/15 dark:bg-surface/60 text-neutral-300",
      )}
      title={title}
    >
      {isPremium && (
        <Crown
          size={12}
          className="text-gold-ink dark:text-gold shrink-0"
          aria-hidden="true"
        />
      )}
      <span aria-hidden="true">
        {current}/{max}
      </span>
      <span className="sr-only">{title}</span>
    </div>
  );
}

/**
 * Badge compacto indicando que o item (ou outro pacote do mesmo grupo) é a Meta atual.
 */
export function CatalogGoalBadge({
  isGoal,
  isGamified,
  label,
  otherTierTooltip,
}: {
  isGoal: boolean;
  isGamified: boolean;
  label: string;
  otherTierTooltip?: string;
}) {
  return (
    <span
      title={isGoal ? undefined : otherTierTooltip}
      className={cn(
        "inline-flex items-center gap-1 font-bold rounded-md border text-tiny px-1.5 py-0.5 leading-none shrink-0 whitespace-nowrap",
        isGoal
          ? isGamified
            ? "bg-amber-500/15 border-amber-500/45 text-gold-ink dark:bg-gold/18 dark:border-gold/45 dark:text-gold"
            : "bg-primary/12 border-primary/40 text-primary dark:bg-primary/20 dark:border-primary-light/40 dark:text-primary-light"
          : "bg-surface/70 border-neutral-600/70 text-neutral-300 dark:bg-white/6 dark:border-white/15 dark:text-neutral-300",
      )}
    >
      <Target size={10} className="shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

/**
 * Calcula o valor faltante (com mínimo de 0.01) para atingir o preço de um item da vitrine.
 */
export function calculateMissingBalance(
  price: number,
  currentCoins: number,
): number {
  return Math.max(
    0.01,
    Math.round((price - Math.max(0, currentCoins)) * 100) / 100,
  );
}

type MissingBalanceTranslator = (
  key: "missingCoinsHint" | "missingCreditsHint",
  values: { missing: string },
) => string;

/**
 * Formata o aviso de saldo faltante respeitando o modo de experiência (Moedas vs Créditos) e locale.
 */
export function formatMissingBalanceHint(
  missingCoins: number,
  isGamified: boolean,
  locale: AppLocale,
  t: MissingBalanceTranslator,
): string {
  return t(isGamified ? "missingCoinsHint" : "missingCreditsHint", {
    missing: formatCoins(missingCoins, { locale }),
  });
}

/**
 * Resolve as classes de cor da caixa de ícone quando o item não possui tema de raridade próprio.
 */
export function getCatalogItemIconBoxClass(
  typeKey: RewardTypeMessageKey,
  packageIconTheme?: string,
): string {
  if (packageIconTheme) return packageIconTheme;
  return typeKey === "TimeBased"
    ? "bg-emerald-500/10 text-success-300 border-emerald-500/25 group-hover:border-emerald-500/45 dark:bg-white/6 dark:border-white/14 dark:text-primary-light dark:group-hover:border-white/25 colorful:dark:bg-emerald-500/15 colorful:dark:border-emerald-400/30 colorful:dark:text-emerald-300"
    : "bg-primary/10 text-primary border-primary/25 group-hover:border-primary/45 dark:bg-white/6 dark:border-white/14 dark:text-primary-light dark:group-hover:border-white/25 colorful:dark:bg-primary/22 colorful:dark:border-primary-light/32 colorful:dark:text-primary-light";
}

interface CatalogStatusBadgeProps {
  variant: CatalogUtilityVariant;
  statusBadgeSlot?: ReactNode;
  inUse: boolean;
  isGamified?: boolean;
}

/**
 * Renderiza o slot de status ao vivo ou o badge padrão "No Foco" compartilhado entre card e linha.
 */
export function CatalogStatusBadge({
  variant,
  statusBadgeSlot,
  inUse,
  isGamified = true,
}: CatalogStatusBadgeProps) {
  const t = useTranslations("ui.itemCatalog");
  if (statusBadgeSlot) {
    return <>{statusBadgeSlot}</>;
  }
  if (!inUse) {
    return null;
  }
  return (
    <span
      className={cn(
        "inline-flex items-center font-semibold rounded-md border leading-none shrink-0",
        isGamified
          ? "border-amber-500/40 bg-amber-500/12 text-gold-ink dark:border-gold/40 dark:bg-gold/15 dark:text-gold"
          : "border-sky-600/40 bg-sky-500/12 text-sky-700 dark:border-info/40 dark:bg-info/15 dark:text-info",
        variant === "row"
          ? "text-label-g gap-1.5 px-2 py-0.5 truncate"
          : "text-tiny gap-1 px-1.5 py-0.5 whitespace-nowrap",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full motion-safe:animate-pulse",
          isGamified ? "bg-amber-500 dark:bg-gold" : "bg-info",
        )}
      />
      {t("inFocus")}
    </span>
  );
}

interface CatalogPrimaryActionButtonProps {
  variant: CatalogUtilityVariant;
  actionLabel: string;
  title: string;
  price?: number;
  disabledTitle?: string;
  canAfford: boolean;
  isLocked?: boolean;
  inUse: boolean;
  isFocusNavigate: boolean;
  isCompleteAction?: boolean;
  isDebtCategory: boolean;
  isPartialDebtAction?: boolean;
  isGamified: boolean;
  isActionLoading: boolean;
  isDisabled?: boolean;
  onAction?: () => void;
}

/**
 * Botão de ação principal compartilhado entre `GamifiedItemCard` e `ItemRow`.
 * Usa a cor análoga do tema (`bg-primary text-on-primary`) para preservar a regra One CTA (`gold-warm` exclusivo do CTA principal da página).
 */
export function CatalogPrimaryActionButton({
  variant,
  actionLabel,
  title,
  price,
  disabledTitle,
  canAfford,
  isLocked = false,
  inUse,
  isFocusNavigate,
  isCompleteAction = false,
  isDebtCategory,
  isPartialDebtAction = false,
  isGamified,
  isActionLoading,
  isDisabled = false,
  onAction,
}: CatalogPrimaryActionButtonProps) {
  const t = useTranslations("ui.itemCatalog");
  const locale = useLocale() as AppLocale;
  const isPrimaryDisabled =
    isLocked ||
    !canAfford ||
    (inUse && !isFocusNavigate) ||
    isActionLoading ||
    isDisabled;

  return (
    <button
      type="button"
      {...STOP_DRAG_PROPAGATION_PROPS}
      onClick={onAction}
      onDoubleClick={(e) => e.stopPropagation()}
      disabled={isPrimaryDisabled}
      aria-busy={isActionLoading}
      aria-label={`${actionLabel} ${title}`}
      title={
        isLocked && disabledTitle
          ? disabledTitle
          : isPartialDebtAction
            ? `${actionLabel} — ${title}`
            : resolveCatalogActionTooltip({
                isFocusNavigate,
                inUse,
                canAfford,
                isGamified,
                actionLabel,
                title,
                price,
                disabledTitle,
                locale,
                t,
              })
      }
      className={cn(
        "inline-flex items-center justify-center gap-1.5 font-semibold transition-colors duration-150 shrink-0 pointer-coarse:min-h-9 text-xs border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-card",
        variant === "row"
          ? "rounded-md px-3 py-1.5 sm:py-1"
          : "rounded-lg px-3 py-1.5",
        !isActionLoading &&
          !isDisabled &&
          !isLocked &&
          (isFocusNavigate || (canAfford && !inUse))
          ? isPartialDebtAction
            ? "bg-rose-500/12 hover:bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/45 cursor-pointer focus-visible:ring-rose-500"
            : isDebtCategory
              ? "bg-rose-700 hover:bg-rose-800 active:bg-rose-900 text-white border-rose-600 cursor-pointer focus-visible:ring-rose-500"
              : isCompleteAction
                ? "bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-neutral-950 dark:border-emerald-400 cursor-pointer focus-visible:ring-focus-ring"
                : isFocusNavigate
                  ? isGamified
                    ? "bg-amber-500/12 hover:bg-amber-500/20 border-amber-500/50 text-gold-ink dark:bg-gold/15 dark:hover:bg-gold/25 dark:border-gold/45 dark:text-gold cursor-pointer focus-visible:ring-focus-ring"
                    : "bg-sky-500/12 hover:bg-sky-500/20 border-sky-600/50 text-sky-700 dark:bg-info/15 dark:hover:bg-info/25 dark:border-info/45 dark:text-info cursor-pointer focus-visible:ring-focus-ring"
                  : "bg-primary hover:bg-primary-hover active:bg-primary-dark text-on-primary border-transparent cursor-pointer focus-visible:ring-focus-ring colorful:bg-linear-to-r colorful:from-primary colorful:to-primary-dark colorful:shadow-xs"
          : isLocked
            ? "bg-danger-500/12 text-danger-500 dark:text-danger-300 border-danger-500/35 cursor-not-allowed"
            : "bg-surface/80 dark:bg-white/10 text-neutral-400 border-neutral-700/75 dark:border-white/10 cursor-not-allowed opacity-75 dark:opacity-60",
      )}
    >
      {isActionLoading ? (
        <Loader2
          size={12}
          className="motion-safe:animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : isLocked ? (
        <Lock size={11} className="shrink-0" aria-hidden="true" />
      ) : null}
      <span>{actionLabel}</span>
    </button>
  );
}

export type CatalogSecondaryActionTone = "debt" | "subtle";

interface CatalogSecondaryActionButtonProps {
  variant: CatalogUtilityVariant;
  label: string;
  title: string;
  tooltip?: string;
  tone?: CatalogSecondaryActionTone;
  icon?: ReactNode;
  isLoading?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Botão secundário compacto (ex.: "Abater" ao lado de "Pagar Dívida" ou "Usar" ao lado de "Enviar ao Foco").
 */
export function CatalogSecondaryActionButton({
  variant,
  label,
  title,
  tooltip,
  tone = "debt",
  icon,
  isLoading = false,
  disabled = false,
  onClick,
}: CatalogSecondaryActionButtonProps) {
  const isDisabled = disabled || isLoading;
  return (
    <button
      type="button"
      {...STOP_DRAG_PROPAGATION_PROPS}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
      disabled={isDisabled}
      aria-busy={isLoading}
      aria-label={
        tooltip ? `${label} (${tooltip}) — ${title}` : `${label} ${title}`
      }
      title={tooltip ? `${tooltip} — ${title}` : `${label} — ${title}`}
      className={cn(
        "inline-flex items-center justify-center gap-1 font-semibold transition-colors duration-150 shrink-0 pointer-coarse:min-h-9 text-xs border cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-offset-card disabled:opacity-50 disabled:cursor-not-allowed",
        tone === "subtle"
          ? "border-neutral-600/80 dark:border-white/18 bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface hover:border-neutral-500 dark:hover:border-white/30 text-neutral-100 hover:text-neutral-50 focus-visible:ring-focus-ring"
          : "border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-800 dark:text-rose-200 focus-visible:ring-rose-500",
        variant === "row"
          ? "rounded-md px-2.5 py-1.5 sm:py-1"
          : "rounded-lg px-2.5 py-1.5",
      )}
    >
      {isLoading ? (
        <Loader2
          size={12}
          className="motion-safe:animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      <span>{label}</span>
    </button>
  );
}

const UTILITY_VARIANT_STYLE: Record<
  CatalogUtilityVariant,
  {
    buttonSize: string;
    helpIconSize: number;
    actionIconSize: number;
    pinClassName: string;
  }
> = {
  card: {
    buttonSize:
      "min-w-7 min-h-7 pointer-coarse:min-w-10 pointer-coarse:min-h-10",
    helpIconSize: 14,
    actionIconSize: 15,
    pinClassName:
      "inline-flex items-center justify-center min-w-5 min-h-7 text-rose-700/85 dark:text-rose-400/80",
  },
  row: {
    buttonSize:
      "shrink-0 size-8 pointer-coarse:size-10 border border-transparent",
    helpIconSize: 15,
    actionIconSize: 16,
    pinClassName:
      "inline-flex items-center justify-center text-rose-700/85 dark:text-rose-400/80",
  },
};

export function CatalogPinnedBadge({
  variant,
  size = 13,
}: {
  variant: CatalogUtilityVariant;
  size?: number;
}) {
  const t = useTranslations("ui.itemCatalog");
  return (
    <span
      className={UTILITY_VARIANT_STYLE[variant].pinClassName}
      title={t("pinnedDebtTitle")}
    >
      <Pin size={size} aria-hidden="true" />
    </span>
  );
}

interface CatalogUtilityActionsProps {
  variant: CatalogUtilityVariant;
  showPin?: boolean;
  dragHandleProps?: CatalogDragHandleProps;
  dragHandleTitle?: string;
  mysteryPopover?: MysteryPopoverBridge;
  isGamified: boolean;
  isDeleteChecking?: boolean;
  isGoal?: boolean;
  onToggleGoal?: () => void;
  onContextMenu?: (e: MouseEvent) => void;
}

/**
 * Controles utilitários compartilhados (alça de arrasto acessível, Pin de dívida no card,
 * detalhes da caixa misteriosa, indicador de checagem de exclusão, atalho de meta e menu de contexto).
 */
export function CatalogUtilityActions({
  variant,
  showPin = false,
  dragHandleProps,
  dragHandleTitle,
  mysteryPopover,
  isGamified,
  isDeleteChecking = false,
  isGoal = false,
  onToggleGoal,
  onContextMenu,
}: CatalogUtilityActionsProps) {
  const t = useTranslations("ui.itemCatalog");
  const sizing = UTILITY_VARIANT_STYLE[variant];
  const tierDetailsLabel = isGamified
    ? t("tierDetailsAria")
    : t("tierDetailsAriaProductivity");
  const reorderAriaLabel = dragHandleTitle
    ? t("reorderItemAria", { title: dragHandleTitle })
    : undefined;

  return (
    <>
      {showPin && <CatalogPinnedBadge variant={variant} />}

      {dragHandleProps && (
        <button
          type="button"
          {...dragHandleProps}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-label={reorderAriaLabel}
          title={reorderAriaLabel}
          className={cn(
            "inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-grab active:cursor-grabbing touch-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            sizing.buttonSize,
          )}
        >
          <GripVertical size={sizing.helpIconSize} aria-hidden="true" />
        </button>
      )}

      {onToggleGoal && (
        <button
          type="button"
          {...STOP_DRAG_PROPAGATION_PROPS}
          onClick={(e) => {
            e.stopPropagation();
            onToggleGoal();
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-pressed={isGoal}
          aria-label={isGoal ? t("clearGoalAria") : t("setGoalAria")}
          title={isGoal ? t("clearGoalAria") : t("setGoalAria")}
          className={cn(
            "inline-flex items-center justify-center rounded-md transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            isGoal
              ? isGamified
                ? "text-gold-ink dark:text-gold bg-amber-500/12 dark:bg-gold/15 hover:bg-amber-500/20 dark:hover:bg-gold/25"
                : "text-primary dark:text-primary-light bg-primary/12 dark:bg-primary/20 hover:bg-primary/20"
              : "text-neutral-400 hover:text-primary dark:hover:text-primary-light hover:bg-neutral-50/6 opacity-75 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100 focus-visible:opacity-100",
            sizing.buttonSize,
          )}
        >
          <Target size={sizing.helpIconSize} aria-hidden="true" />
        </button>
      )}

      {mysteryPopover && (
        <button
          ref={(node) => {
            mysteryPopover.tierContainerRef.current = node;
            mysteryPopover.tierTriggerRef.current = node;
          }}
          type="button"
          {...STOP_DRAG_PROPAGATION_PROPS}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") {
              mysteryPopover.openFromHover();
            }
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") {
              mysteryPopover.closeFromHover();
            }
          }}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) {
              mysteryPopover.openFromFocus();
            }
          }}
          onBlur={(e) => {
            mysteryPopover.closeFromBlur(e.relatedTarget);
          }}
          onClick={(e) => {
            e.stopPropagation();
            mysteryPopover.togglePinned();
          }}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-expanded={mysteryPopover.isOpen}
          aria-controls={
            mysteryPopover.isOpen ? mysteryPopover.popoverId : undefined
          }
          aria-label={tierDetailsLabel}
          title={tierDetailsLabel}
          className={cn(
            "inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-primary dark:hover:text-primary-light hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            mysteryPopover.isPinned &&
              "text-primary bg-primary/10 dark:text-primary-light dark:bg-primary/15",
            sizing.buttonSize,
          )}
        >
          <HelpCircle size={sizing.helpIconSize} aria-hidden="true" />
        </button>
      )}

      {isDeleteChecking ? (
        <output
          className={cn(
            "inline-flex items-center justify-center text-primary dark:text-primary-light",
            sizing.buttonSize,
          )}
          title={t("checkingDeleteAria")}
          aria-label={t("checkingDeleteAria")}
        >
          <Loader2
            size={sizing.actionIconSize}
            className="motion-safe:animate-spin"
            aria-hidden="true"
          />
        </output>
      ) : (
        onContextMenu && (
          <button
            type="button"
            {...STOP_DRAG_PROPAGATION_PROPS}
            onClick={(e) => openContextMenuFromButton(e, onContextMenu)}
            onDoubleClick={(e) => e.stopPropagation()}
            aria-label={t("moreActionsAria")}
            title={t("moreActionsAria")}
            className={cn(
              "inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/6 transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              sizing.buttonSize,
            )}
          >
            <MoreVertical size={sizing.actionIconSize} aria-hidden="true" />
          </button>
        )
      )}
    </>
  );
}
