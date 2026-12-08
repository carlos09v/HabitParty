import { Check, HelpCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { MYSTERY_BOX_TIERS } from "@/constants/reward";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import { useMysteryBoxItemPopover } from "@/hooks/useMysteryBoxItemPopover";
import type { AppLocale } from "@/i18n/config";
import type { MysteryBoxTier, PackageLevel } from "@/types/reward";
import { cn, formatCoins } from "@/utils";

interface MysteryBoxSelectorProps {
  selectedLevel?: PackageLevel;
  onSelect: (tier: MysteryBoxTier) => void;
  disabled?: boolean;
  layout?: "4-col" | "2x2";
}

interface MysteryBoxTierCardProps {
  tier: MysteryBoxTier;
  selected: boolean;
  disabled: boolean;
  layout: "4-col" | "2x2";
  align: "left" | "right" | "center";
  onSelect: (tier: MysteryBoxTier) => void;
}

const TIER_POPOVER_ESTIMATED_HEIGHT = 310;

function MysteryBoxTierCard({
  tier,
  selected,
  disabled,
  layout,
  align,
  onSelect,
}: MysteryBoxTierCardProps) {
  const t = useTranslations("rewards.mysteryBox");
  const tOptions = useTranslations("rewards.options");
  const tTierPopover = useTranslations("rewards.tierPopover");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();

  const {
    popoverId,
    tierContainerRef,
    tierTriggerRef,
    isOpen,
    isPinned,
    openFromHover,
    closeFromHover,
    openFromFocus,
    closeFromBlur,
    togglePinned,
    portalNode,
  } = useMysteryBoxItemPopover({
    mysteryTier: tier,
    disabled,
    align,
    estimatedHeight: TIER_POPOVER_ESTIMATED_HEIGHT,
    offset: 10,
    zIndex: 160,
    isGamified,
  });

  const TierIcon = tier.icon;
  const tierNamespace = isGamified ? "tiers" : "tiersProductivity";
  const tierName = t(`${tierNamespace}.${tier.backendPackageLevel}.name`);
  const tierRarityLabel = tOptions(`packages.${tier.backendPackageLevel}`);

  return (
    <div
      ref={tierContainerRef as React.RefObject<HTMLDivElement | null>}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") {
          openFromHover();
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") {
          closeFromHover();
        }
      }}
      className="relative flex flex-col items-center h-full w-full"
    >
      {/* Card Interativo da Caixa */}
      <button
        ref={tierTriggerRef as React.RefObject<HTMLButtonElement | null>}
        type="button"
        aria-pressed={selected}
        disabled={disabled}
        onClick={() => onSelect(tier)}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) {
            openFromFocus();
          }
        }}
        onBlur={(e) => closeFromBlur(e.relatedTarget)}
        className={cn(
          "relative w-full flex flex-col items-center justify-between p-2 rounded-xl border transition-[transform,translate,scale,border-color,background-color,box-shadow] duration-200 cursor-pointer select-none text-left group overflow-hidden",
          layout === "2x2" ? "h-[116px]" : "h-[136px]",
          "hover:-translate-y-0.5 hover:scale-[1.02] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
          selected
            ? cn(
                "bg-card dark:bg-popover/60",
                tier.borderSelectedClass,
                tier.bgSelectedClass,
              )
            : cn("bg-card dark:bg-popover/40", tier.borderClass, tier.bgClass),
          disabled &&
            "opacity-50 cursor-not-allowed hover:translate-y-0 hover:scale-100",
        )}
      >
        {/* Aura de iluminação superior no card */}
        <div
          className="absolute top-0 inset-x-0 h-1 opacity-80 pointer-events-none transition-opacity duration-200"
          style={{
            background: `linear-gradient(to right, transparent, ${tier.accentGlow}, transparent)`,
          }}
        />

        {/* Badge de Selecionado */}
        {selected && (
          <div
            className={cn(
              "absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-neutral-950 font-black shadow-xs animate-in zoom-in-50 duration-150 z-10",
              tier.id === "Lendário"
                ? "bg-gold"
                : tier.id === "Épico"
                  ? "bg-magenta text-white dark:text-neutral-950"
                  : tier.id === "Premium"
                    ? "bg-info text-white dark:text-neutral-950"
                    : "bg-success-400 text-white dark:bg-success-500 dark:text-neutral-950",
            )}
          >
            <Check size={11} strokeWidth={3.5} />
          </div>
        )}

        {/* Ícone Heroico Gamificado da Caixa */}
        <div
          className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center border transition-[transform,scale,background-color,box-shadow] duration-300 shrink-0 shadow-inner group-hover:scale-105",
            tier.borderClass,
            selected
              ? "bg-surface dark:bg-white/15 shadow-sm dark:shadow-md"
              : "bg-surface/60 dark:bg-white/5 group-hover:bg-surface dark:group-hover:bg-white/10",
          )}
          style={{
            boxShadow:
              isOpen || selected ? `0 0 12px ${tier.accentGlow}` : undefined,
          }}
        >
          <TierIcon
            size={20}
            className={cn(
              "transition-transform duration-300 group-hover:rotate-6",
              tier.textClass,
            )}
          />
        </div>

        {/* Nome da Raridade */}
        <div className="flex flex-col items-center my-auto w-full text-center px-0.5">
          <span
            className={cn(
              "text-body-s font-bold leading-snug transition-colors line-clamp-1 truncate max-w-full",
              selected
                ? tier.textClass
                : "text-neutral-100 group-hover:text-neutral-50 dark:group-hover:text-white",
            )}
            title={tierName}
          >
            {tierName}
          </span>
          <span className="text-[10px] text-neutral-400 font-medium truncate max-w-full">
            {tierRarityLabel}
          </span>
        </div>

        {/* Custo Recomendado em Moedas (Embaixo da Caixa) */}
        <div
          className={cn(
            "flex items-center justify-center gap-1 mt-auto px-2 py-0.5 rounded-full border text-tiny font-bold w-full shrink-0",
            selected
              ? "bg-amber-500/15 border-amber-500/40 text-amber-800 dark:bg-gold/20 dark:border-gold/40 dark:text-gold shadow-glow-gold-xs"
              : "bg-surface dark:bg-white/5 border-neutral-700 dark:border-white/10 text-neutral-300 group-hover:border-amber-500/40 group-hover:text-gold-ink dark:group-hover:border-gold/30 dark:group-hover:text-gold",
          )}
        >
          <CoinIcon size={12} withGlow={selected} />
          <span>{formatCoins(tier.recommendedPrice, { locale })}</span>
        </div>
      </button>

      {/* Botão tátil e de teclado para fixar/fechar as probabilidades sem conflitar com hover */}
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          togglePinned();
        }}
        aria-expanded={isOpen}
        aria-controls={isOpen ? popoverId : undefined}
        aria-label={tTierPopover("detailsAria", { name: tierName })}
        title={tTierPopover("detailsAria", { name: tierName })}
        className={cn(
          "absolute top-1 left-1 z-10 inline-flex items-center justify-center rounded-md text-neutral-400 hover:text-gold-ink dark:hover:text-gold hover:bg-surface-hover active:bg-surface-hover dark:hover:bg-white/10 dark:active:bg-white/15 transition-colors cursor-pointer min-w-7 min-h-7 pointer-coarse:min-w-8 pointer-coarse:min-h-8 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
          isPinned &&
            "text-gold-ink bg-surface-hover dark:text-gold dark:bg-white/10",
          disabled && "opacity-50 cursor-not-allowed",
        )}
      >
        <HelpCircle size={13} aria-hidden="true" />
      </button>

      {/* Popover via Portal compartilhado por useMysteryBoxItemPopover */}
      {portalNode}
    </div>
  );
}

export function MysteryBoxSelector({
  selectedLevel,
  onSelect,
  disabled = false,
  layout = "4-col",
}: MysteryBoxSelectorProps) {
  const t = useTranslations("rewards.mysteryBox");
  const { isGamified } = useExperienceMode();

  // Normaliza o nível selecionado para bater tanto com nomes em PT quanto EN
  const isTierSelected = (tier: MysteryBoxTier) => {
    if (!selectedLevel) return false;
    return (
      selectedLevel === tier.id ||
      selectedLevel === tier.backendPackageLevel ||
      selectedLevel.toUpperCase() === tier.backendPackageLevel
    );
  };

  return (
    <div className="flex flex-col gap-2 w-full animate-in fade-in slide-in-from-top-1 duration-200">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span
          id="mystery-box-grid-label"
          className="text-body-s text-neutral-300 font-medium flex flex-wrap items-center gap-x-1.5 gap-y-0.5"
        >
          <span>
            {isGamified ? t("levelLabel") : t("levelLabelProductivity")}
          </span>
          <span className="text-gold">*</span>
          <span className="text-label-m text-neutral-400 font-normal">
            {t("hoverHint")}
          </span>
        </span>
        <span className="text-label-m text-primary dark:text-primary-light flex items-center gap-1 shrink-0">
          <HelpCircle size={12} />
          <span>
            {isGamified ? t("raritiesCount") : t("raritiesCountProductivity")}
          </span>
        </span>
      </div>

      <fieldset
        id="mystery-box-grid"
        aria-labelledby="mystery-box-grid-label"
        className={cn(
          "border-0 p-0 m-0 grid grid-cols-2 gap-2.5 w-full items-stretch relative",
          layout === "4-col" && "sm:grid-cols-4",
        )}
      >
        {MYSTERY_BOX_TIERS.map((tier, index) => {
          const align =
            layout === "2x2"
              ? index % 2 === 0
                ? "left"
                : "right"
              : index === 0
                ? "left"
                : index === 3
                  ? "right"
                  : "center";

          return (
            <MysteryBoxTierCard
              key={tier.id}
              tier={tier}
              selected={isTierSelected(tier)}
              disabled={disabled}
              layout={layout}
              align={align}
              onSelect={onSelect}
            />
          );
        })}
      </fieldset>
    </div>
  );
}
