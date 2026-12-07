import type {
  DragEndEvent,
  SensorDescriptor,
  SensorOptions,
} from "@dnd-kit/core";
import {
  Backpack,
  Flame,
  Package,
  SearchX,
  Sparkles,
  Store,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type MouseEvent, useCallback, useMemo } from "react";
import {
  InventoryCard,
  InventoryItemRow,
} from "@/components/inventory/InventoryCard";
import { CatalogEmptyState } from "@/components/ui/CatalogEmptyState";
import { CatalogGridListShell } from "@/components/ui/CatalogGridListShell";
import type { InventoryItem } from "@/types/inventory";
import type { ViewMode } from "@/types/ui";
import { toRewardTypeMessageKey } from "@/utils/rewardMapper";

interface InventoryCatalogViewProps {
  filteredItems: InventoryItem[];
  totalItemsCount: number;
  viewMode: ViewMode;
  isGamified: boolean;
  isReorderDisabled?: boolean;
  usingItemIds?: Set<string>;
  sendingItemIds?: Set<string>;
  returningItemIds?: Set<string>;
  sensors: SensorDescriptor<SensorOptions>[];
  onDragEnd: (event: DragEndEvent) => void;
  onUse: (item: InventoryItem) => void;
  onUseCouponNow: (item: InventoryItem) => void;
  onSendToFocus: (item: InventoryItem) => void;
  onOpenMysteryBox: (item: InventoryItem) => void;
  onContextMenu: (e: MouseEvent, item: InventoryItem) => void;
  onClearFilters: () => void;
}

export function InventoryCatalogView({
  filteredItems,
  totalItemsCount,
  viewMode,
  isGamified,
  isReorderDisabled = false,
  usingItemIds,
  sendingItemIds,
  returningItemIds,
  sensors,
  onDragEnd,
  onUse,
  onUseCouponNow,
  onSendToFocus,
  onOpenMysteryBox,
  onContextMenu,
  onClearFilters,
}: InventoryCatalogViewProps) {
  const t = useTranslations("inventory.container");
  const router = useRouter();

  const handleOpenFocus = useCallback(
    (itemId: string) => {
      router.push(`/focus?from=inventory&itemId=${itemId}`);
    },
    [router],
  );

  const sections = useMemo(() => {
    const inFocus: InventoryItem[] = [];
    const mysteryBoxes: InventoryItem[] = [];
    const available: InventoryItem[] = [];

    for (const item of filteredItems) {
      if (item.status === "IN_FOCUS") {
        inFocus.push(item);
      } else if (toRewardTypeMessageKey(item.reward.type) === "MysteryBox") {
        mysteryBoxes.push(item);
      } else {
        available.push(item);
      }
    }

    const activeSections: Array<{
      id: "in-focus" | "boxes" | "available";
      title: string;
      icon: typeof Flame;
      accentClass: string;
      badgeClass: string;
      items: InventoryItem[];
      itemIds: string[];
    }> = [];

    if (inFocus.length > 0) {
      activeSections.push({
        id: "in-focus",
        title: t("sections.inFocusTitle"),
        icon: Flame,
        accentClass:
          "bg-amber-500/12 border-amber-500/25 text-amber-700 dark:text-gold",
        badgeClass:
          "bg-amber-500/12 text-amber-800 dark:text-gold border-amber-500/25",
        items: inFocus,
        itemIds: inFocus.map((i) => i.id),
      });
    }
    if (mysteryBoxes.length > 0) {
      activeSections.push({
        id: "boxes",
        title: isGamified
          ? t("sections.boxesTitleGamified")
          : t("sections.boxesTitleProductivity"),
        icon: Sparkles,
        accentClass:
          "bg-purple-500/12 border-purple-500/25 text-purple-700 dark:text-purple-300",
        badgeClass:
          "bg-purple-500/12 text-purple-700 dark:text-purple-300 border-purple-500/25",
        items: mysteryBoxes,
        itemIds: mysteryBoxes.map((i) => i.id),
      });
    }
    if (available.length > 0) {
      activeSections.push({
        id: "available",
        title: t("sections.availableTitle"),
        icon: isGamified ? Backpack : Package,
        accentClass:
          "bg-surface/80 dark:bg-white/8 border-neutral-700/80 dark:border-white/10 text-neutral-300",
        badgeClass:
          "bg-surface/80 dark:bg-white/8 text-neutral-300 border-neutral-700/80 dark:border-white/10",
        items: available,
        itemIds: available.map((i) => i.id),
      });
    }

    return activeSections;
  }, [filteredItems, isGamified, t]);

  if (filteredItems.length === 0) {
    const isInventoryEmpty = totalItemsCount === 0;
    return (
      <div className="flex flex-col gap-2.5 w-full pb-8">
        <CatalogEmptyState
          icon={isInventoryEmpty ? (isGamified ? Backpack : Package) : SearchX}
          title={
            isInventoryEmpty
              ? isGamified
                ? t("emptyState.emptyTitleGamified")
                : t("emptyState.emptyTitleProductivity")
              : t("emptyState.noResultsTitle")
          }
          description={
            isInventoryEmpty
              ? isGamified
                ? t("emptyState.emptyDescriptionGamified")
                : t("emptyState.emptyDescriptionProductivity")
              : t("emptyState.noResultsDescription")
          }
          action={
            isInventoryEmpty ? (
              <Link
                href="/rewards"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold text-on-gold font-bold text-xs hover:bg-gold-hover shadow-glow-gold-xs transition-colors cursor-pointer"
              >
                <Store size={15} />
                <span>
                  {isGamified
                    ? t("emptyState.exploreStore")
                    : t("emptyState.exploreStoreProductivity")}
                </span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-primary/40 bg-surface/80 text-xs font-semibold text-gold hover:border-gold hover:bg-gold/10 transition-colors cursor-pointer"
              >
                <span>{t("emptyState.clearFilters")}</span>
              </button>
            )
          }
        />
      </div>
    );
  }

  const renderItem = (item: InventoryItem, sectionDragDisabled: boolean) => {
    const stableKey = item.stackKey ?? item.id;
    const isUsing = Boolean(usingItemIds?.has(stableKey));
    const isSendingToFocus = Boolean(sendingItemIds?.has(stableKey));
    const isReturning = Boolean(returningItemIds?.has(stableKey));
    const sharedProps = {
      item,
      isGamified,
      isReorderDisabled: sectionDragDisabled,
      onOpenFocus: handleOpenFocus,
      onUse,
      onUseCouponNow,
      onSendToFocus,
      onOpenMysteryBox,
      onContextMenu,
      isUsing,
      isSendingToFocus,
      isReturning,
    };

    return viewMode !== "list" ? (
      <InventoryCard key={stableKey} {...sharedProps} />
    ) : (
      <InventoryItemRow key={stableKey} {...sharedProps} />
    );
  };

  if (sections.length <= 1) {
    const onlySection = sections[0];
    const effectiveDragDisabled =
      isReorderDisabled || filteredItems.length <= 1;
    return (
      <CatalogGridListShell
        dndContextId="inventory-dnd-context"
        itemIds={onlySection?.itemIds ?? []}
        viewMode={viewMode}
        headerMode="inventory"
        listAriaLabel={t("listAriaLabel")}
        disableDnd={effectiveDragDisabled}
        sensors={sensors}
        onDragEnd={onDragEnd}
      >
        {filteredItems.map((item) => renderItem(item, effectiveDragDisabled))}
      </CatalogGridListShell>
    );
  }

  return (
    <div className="flex flex-col gap-5 w-full">
      {sections.map((section, sectionIdx) => {
        const SectionIcon = section.icon;
        const sectionDragDisabled =
          isReorderDisabled || section.items.length <= 1;
        const totalUnits = section.items.reduce(
          (sum, curr) => sum + (curr.quantity || 1),
          0,
        );
        const headingId = `inventory-section-${section.id}`;

        return (
          <section
            key={section.id}
            aria-labelledby={headingId}
            className="flex flex-col gap-2.5 w-full"
          >
            <div className="flex items-center gap-2 px-0.5">
              <span
                className={`inline-flex items-center justify-center w-6 h-6 rounded-lg border shrink-0 ${section.accentClass}`}
                aria-hidden="true"
              >
                <SectionIcon size={13} />
              </span>
              <h2
                id={headingId}
                className="text-xs font-bold uppercase tracking-wider text-neutral-300"
              >
                {section.title}
              </h2>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums border ${section.badgeClass}`}
              >
                {totalUnits}
              </span>
            </div>

            <CatalogGridListShell
              dndContextId={`inventory-dnd-${section.id}`}
              itemIds={section.itemIds}
              viewMode={viewMode}
              headerMode="inventory"
              listAriaLabel={section.title}
              disableDnd={sectionDragDisabled}
              hideHeader={sectionIdx > 0}
              bottomPaddingClassName={
                sectionIdx < sections.length - 1 ? "pb-0" : undefined
              }
              sensors={sensors}
              onDragEnd={onDragEnd}
            >
              {section.items.map((item) =>
                renderItem(item, sectionDragDisabled),
              )}
            </CatalogGridListShell>
          </section>
        );
      })}
    </div>
  );
}
