import { useSortable } from "@dnd-kit/sortable";
import { type ReactNode, useMemo } from "react";
import {
  type CatalogSortableBindings,
  IDLE_SORTABLE_BINDINGS,
} from "@/hooks/useCatalogItemInteraction";
import {
  type MysteryPopoverBridge,
  useMysteryBoxItemPopover,
} from "@/hooks/useMysteryBoxItemPopover";
import type { MysteryBoxLootItem, MysteryBoxTier } from "@/types/reward";
import {
  type CatalogItemVisuals,
  resolveCatalogItemVisuals,
} from "@/utils/catalogItemVisuals";

export interface CatalogItemRenderContext {
  visuals: CatalogItemVisuals;
  sortable: CatalogSortableBindings;
  isDragDisabled: boolean;
  mysteryPopover?: MysteryPopoverBridge;
}

interface CatalogItemWrapperProps {
  id: string;
  sortableId?: string;
  type: string;
  iconName?: string;
  packageLevel?: string | null;
  category?: string | null;
  price?: number;
  showMysteryPriceFooter?: boolean;
  isGamified?: boolean;
  isActiveFocusSession?: boolean;
  isDragDisabled?: boolean;
  dragData?: Record<string, unknown>;
  lootItems?: MysteryBoxLootItem[];
  render: (context: CatalogItemRenderContext) => ReactNode;
}

interface CatalogItemBranchProps {
  visuals: CatalogItemVisuals;
  sortable: CatalogSortableBindings;
  isDragDisabled: boolean;
  price?: number;
  showMysteryPriceFooter?: boolean;
  isGamified?: boolean;
  lootItems?: MysteryBoxLootItem[];
  render: (context: CatalogItemRenderContext) => ReactNode;
}

function MysteryPopoverBranch({
  mysteryTier,
  price,
  showMysteryPriceFooter,
  isGamified,
  lootItems,
  visuals,
  sortable,
  isDragDisabled,
  render,
}: CatalogItemBranchProps & {
  mysteryTier: MysteryBoxTier;
}) {
  const mysteryPopover = useMysteryBoxItemPopover({
    mysteryTier,
    isDragging: sortable.isDragging,
    price,
    showPriceFooter: showMysteryPriceFooter,
    isGamified,
    lootItems,
  });

  return (
    <>
      {render({
        visuals,
        sortable,
        isDragDisabled,
        mysteryPopover,
      })}
    </>
  );
}

function CatalogItemBranch(props: CatalogItemBranchProps) {
  const { visuals, sortable, isDragDisabled, render } = props;
  if (visuals.isMystery && visuals.mysteryTier) {
    return (
      <MysteryPopoverBranch {...props} mysteryTier={visuals.mysteryTier} />
    );
  }

  return (
    <>
      {render({
        visuals,
        sortable,
        isDragDisabled,
      })}
    </>
  );
}

interface SortableCatalogItemBranchProps
  extends Omit<CatalogItemBranchProps, "sortable" | "isDragDisabled"> {
  sortableId: string;
  dragData: Record<string, unknown>;
}

function SortableCatalogItemBranch({
  sortableId,
  dragData,
  ...branchProps
}: SortableCatalogItemBranchProps) {
  const sortable = useSortable({
    id: sortableId,
    data: dragData,
  });

  return (
    <CatalogItemBranch
      {...branchProps}
      sortable={sortable}
      isDragDisabled={false}
    />
  );
}

/**
 * Wrapper compartilhado de catálogo que resolve metadados visuais memoizados,
 * evita instanciar `useSortable` em itens fixados/filtrados (ex.: Dívidas fora de `<DndContext>`)
 * e isola o popover flutuante apenas em Caixas Misteriosas.
 */
export function CatalogItemWrapper({
  id,
  sortableId,
  type,
  iconName,
  packageLevel,
  category,
  price,
  showMysteryPriceFooter = true,
  isGamified,
  isActiveFocusSession,
  isDragDisabled,
  dragData,
  lootItems,
  render,
}: CatalogItemWrapperProps) {
  const visuals = useMemo(
    () =>
      resolveCatalogItemVisuals({
        type,
        iconName,
        packageLevel,
        category,
        isActiveFocusSession,
        includeMysteryTier: true,
      }),
    [type, iconName, packageLevel, category, isActiveFocusSession],
  );

  const effectiveDragDisabled = Boolean(isDragDisabled || visuals.isDebt);

  if (effectiveDragDisabled) {
    return (
      <CatalogItemBranch
        visuals={visuals}
        sortable={IDLE_SORTABLE_BINDINGS}
        isDragDisabled={true}
        price={price}
        showMysteryPriceFooter={showMysteryPriceFooter}
        isGamified={isGamified}
        lootItems={lootItems}
        render={render}
      />
    );
  }

  return (
    <SortableCatalogItemBranch
      sortableId={sortableId ?? id}
      dragData={dragData || { id }}
      visuals={visuals}
      price={price}
      showMysteryPriceFooter={showMysteryPriceFooter}
      isGamified={isGamified}
      lootItems={lootItems}
      render={render}
    />
  );
}
