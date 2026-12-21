import type {
  DragEndEvent,
  SensorDescriptor,
  SensorOptions,
} from "@dnd-kit/core";
import { Backpack, Package, SearchX, Store } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type MouseEvent, useCallback, useMemo } from "react";
import {
  InventoryCard,
  InventoryItemRow,
} from "@/components/inventory/InventoryCard";
import { AppSectionHeader } from "@/components/ui/AppSectionHeader";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
  APP_SECTION_COUNT,
} from "@/components/ui/appActionStyles";
import { CatalogEmptyState } from "@/components/ui/CatalogEmptyState";
import { CatalogGridListShell } from "@/components/ui/CatalogGridListShell";
import type { InventoryItem } from "@/types/inventory";
import type { ViewMode } from "@/types/ui";
import {
  getInventorySectionKey,
  type InventorySectionKey,
} from "@/utils/inventoryHelpers";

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
  onSelectQueueItem?: (item: InventoryItem) => void;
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
  onSelectQueueItem,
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
      const sectionKey = getInventorySectionKey(item);
      if (sectionKey === "in-focus") {
        inFocus.push(item);
      } else if (sectionKey === "boxes") {
        mysteryBoxes.push(item);
      } else {
        available.push(item);
      }
    }

    const activeSections: Array<{
      id: InventorySectionKey;
      title: string;
      items: InventoryItem[];
      itemIds: string[];
    }> = [];

    if (inFocus.length > 0) {
      activeSections.push({
        id: "in-focus",
        title: t("sections.inFocusTitle"),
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
        items: mysteryBoxes,
        itemIds: mysteryBoxes.map((i) => i.id),
      });
    }
    if (available.length > 0) {
      activeSections.push({
        id: "available",
        title: t("sections.availableTitle"),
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
              <Link href="/rewards" className={APP_ACTION_PRIMARY}>
                <Store size={15} aria-hidden="true" />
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
                className={APP_ACTION_SECONDARY}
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
      onSelectQueueItem,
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

  const hasMultipleSections = sections.length > 1;

  return (
    <div className="flex flex-col gap-5 w-full">
      {sections.map((section, sectionIdx) => {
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
            aria-labelledby={hasMultipleSections ? headingId : undefined}
            className="flex flex-col gap-2.5 w-full"
          >
            {hasMultipleSections && (
              <AppSectionHeader title={section.title} titleId={headingId}>
                <span className={APP_SECTION_COUNT}>{totalUnits}</span>
              </AppSectionHeader>
            )}

            <CatalogGridListShell
              dndContextId={`inventory-dnd-${section.id}`}
              itemIds={section.itemIds}
              viewMode={viewMode}
              headerMode="inventory"
              listAriaLabel={
                hasMultipleSections ? section.title : t("listAriaLabel")
              }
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
