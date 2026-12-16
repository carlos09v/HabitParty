import { ArrowUpRight, Backpack, Package } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { memo } from "react";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_GHOST,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { cn } from "@/utils";
import { FocusCard } from "./FocusCard";

interface FocusBackpackSectionProps {
  items: InventoryItemResponseDTO[];
  activeTargetId?: string;
  selectedItemId?: string | null;
  onSelectItem?: (item: InventoryItemResponseDTO) => void;
  isTimerActive?: boolean;
  isTimerRunning?: boolean;
  onToggleTimer?: () => void;
  onStartFocus: (item: InventoryItemResponseDTO) => void;
  onContextMenu: (e: React.MouseEvent, item: InventoryItemResponseDTO) => void;
  onConsume?: (item: InventoryItemResponseDTO) => void;
  consumingItemIds?: Set<string>;
}

export const FocusBackpackSection = memo(function FocusBackpackSection({
  items,
  activeTargetId,
  selectedItemId,
  onSelectItem,
  isTimerActive = false,
  isTimerRunning = false,
  onToggleTimer,
  onStartFocus,
  onContextMenu,
  onConsume,
  consumingItemIds,
}: FocusBackpackSectionProps) {
  const t = useTranslations("focus.backpack");
  const { isGamified } = useExperienceMode();

  // Quando não há nenhum cupom no palco, colapsa para uma barra compacta de 1 linha
  if (items.length === 0) {
    return (
      <section
        id="focus-backpack-section"
        aria-label={
          isGamified ? t("sectionAria") : t("sectionAriaProductivity")
        }
        className="w-full"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl border border-dashed border-neutral-600/75 dark:border-white/14 bg-card/55 dark:bg-surface/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-7 rounded-lg bg-surface dark:bg-white/6 border border-neutral-700/75 dark:border-white/12 flex items-center justify-center text-neutral-300 shrink-0">
              {isGamified ? (
                <Backpack size={14} aria-hidden="true" />
              ) : (
                <Package size={14} aria-hidden="true" />
              )}
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
              <h2 className="text-xs font-semibold text-neutral-100 truncate">
                {isGamified ? t("title") : t("titleProductivity")}
              </h2>
              <span className="text-tiny text-neutral-400 truncate">
                {isGamified ? t("emptyTitle") : t("emptyTitleProductivity")}
              </span>
            </div>
          </div>

          <Link
            href="/inventory"
            className={cn(APP_ACTION_GHOST, "shrink-0")}
            title={t("manageLinkTitle")}
          >
            <span>
              {isGamified ? t("emptyAction") : t("emptyActionProductivity")}
            </span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      id="focus-backpack-section"
      className="flex flex-col gap-3 w-full"
      aria-label={isGamified ? t("sectionAria") : t("sectionAriaProductivity")}
    >
      {/* Header com Título, Contador e Link para a Mochila / Inventário */}
      <AppSectionHeader
        title={isGamified ? t("title") : t("titleProductivity")}
        titleId="focus-backpack-title"
        actions={
          <Link
            href="/inventory"
            className={APP_ACTION_GHOST}
            title={t("manageLinkTitle")}
          >
            <span>
              {isGamified
                ? t("manageLinkLabel")
                : t("manageLinkLabelProductivity")}
            </span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </Link>
        }
      >
        <span
          className={APP_SECTION_COUNT}
          title={isGamified ? t("counterTitle") : t("counterTitleProductivity")}
        >
          {items.length}
        </span>
      </AppSectionHeader>

      {/* Lista de Itens em Foco */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {items.map((item) => (
          <FocusCard
            key={item.inventoryItemId}
            variant="backpack"
            item={item}
            isSelected={Boolean(
              selectedItemId && selectedItemId === item.inventoryItemId,
            )}
            onSelect={onSelectItem}
            isActiveTarget={Boolean(
              isTimerActive && activeTargetId === item.inventoryItemId,
            )}
            isTimerRunning={Boolean(
              isTimerActive &&
                activeTargetId === item.inventoryItemId &&
                isTimerRunning,
            )}
            onToggleTimer={onToggleTimer}
            onStartFocus={onStartFocus}
            onContextMenu={onContextMenu}
            onConsume={onConsume}
            isConsuming={Boolean(
              item.inventoryItemId &&
                consumingItemIds?.has(item.inventoryItemId),
            )}
          />
        ))}
      </div>
    </section>
  );
});
