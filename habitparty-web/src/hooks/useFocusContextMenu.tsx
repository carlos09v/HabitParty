"use client";

import {
  CheckCircle2,
  Pencil,
  Play,
  PlusCircle,
  Trash2,
  Undo2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useMemo, useState } from "react";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { FocusActivity } from "@/types/focus";
import type { InventoryItemResponseDTO } from "@/types/inventory";
import { isBackpackItemTimeDepleted } from "@/utils/focusFormatters";

export interface ContextMenuState {
  isOpen: boolean;
  position: { x: number; y: number };
  targetType: "activity" | "item" | null;
  activityTarget: FocusActivity | null;
  itemTarget: InventoryItemResponseDTO | null;
}

interface UseFocusContextMenuParams {
  onStartFocusActivity: (act: FocusActivity) => void;
  onStartFocusItem: (item: InventoryItemResponseDTO) => void;
  onEditActivity: (act: FocusActivity) => void;
  onAddManualRecord: (params: { activityId?: string; itemId?: string }) => void;
  onConsumeItem?: (item: InventoryItemResponseDTO) => void;
  onRequestReturnToBackpack?: (item: InventoryItemResponseDTO) => void;
  onRequestDeleteActivity?: (act: FocusActivity) => void;
}

export function useFocusContextMenu({
  onStartFocusActivity,
  onStartFocusItem,
  onEditActivity,
  onAddManualRecord,
  onConsumeItem,
  onRequestReturnToBackpack,
  onRequestDeleteActivity,
}: UseFocusContextMenuParams) {
  const t = useTranslations("focus.contextMenu");
  const { isGamified } = useExperienceMode();
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    isOpen: false,
    position: { x: 0, y: 0 },
    targetType: null,
    activityTarget: null,
    itemTarget: null,
  });

  const openActivityMenu = useCallback(
    (e: React.MouseEvent, activity: FocusActivity) => {
      e.preventDefault();
      setContextMenu({
        isOpen: true,
        position: { x: e.clientX, y: e.clientY },
        targetType: "activity",
        activityTarget: activity,
        itemTarget: null,
      });
    },
    [],
  );

  const openItemMenu = useCallback(
    (e: React.MouseEvent, item: InventoryItemResponseDTO) => {
      e.preventDefault();
      setContextMenu({
        isOpen: true,
        position: { x: e.clientX, y: e.clientY },
        targetType: "item",
        activityTarget: null,
        itemTarget: item,
      });
    },
    [],
  );

  const closeMenu = useCallback(() => {
    setContextMenu((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const menuItems = useMemo(() => {
    if (!contextMenu.isOpen) return [];
    if (contextMenu.targetType === "activity") {
      const target = contextMenu.activityTarget;
      if (!target) return [];
      return [
        {
          label: t("startFocus"),
          icon: <Play size={15} />,
          onClick: () => onStartFocusActivity(target),
        },
        {
          label: t("addRecord"),
          icon: <PlusCircle size={15} />,
          onClick: () => onAddManualRecord({ activityId: target.id }),
        },
        {
          label: t("editActivity"),
          icon: <Pencil size={15} />,
          onClick: () => onEditActivity(target),
        },
        {
          label: t("deleteActivity"),
          icon: <Trash2 size={15} />,
          variant: "destructive" as const,
          onClick: () => onRequestDeleteActivity?.(target),
        },
      ];
    }

    const target = contextMenu.itemTarget;
    if (!target) return [];
    if (isBackpackItemTimeDepleted(target.remainingSeconds)) {
      return [
        {
          label: t("completeCoupon"),
          icon: <CheckCircle2 size={15} />,
          onClick: () => onConsumeItem?.(target),
        },
      ];
    }
    return [
      {
        label: t("startFocusWithItem"),
        icon: <Play size={15} />,
        onClick: () => onStartFocusItem(target),
      },
      {
        label: t("addRecord"),
        icon: <PlusCircle size={15} />,
        onClick: () => onAddManualRecord({ itemId: target.inventoryItemId }),
      },
      {
        label: isGamified ? t("returnToBackpack") : t("returnToInventory"),
        icon: <Undo2 size={15} />,
        variant: "warning" as const,
        onClick: () => onRequestReturnToBackpack?.(target),
      },
    ];
  }, [
    contextMenu.activityTarget,
    contextMenu.isOpen,
    contextMenu.itemTarget,
    contextMenu.targetType,
    isGamified,
    onAddManualRecord,
    onConsumeItem,
    onEditActivity,
    onRequestDeleteActivity,
    onRequestReturnToBackpack,
    onStartFocusActivity,
    onStartFocusItem,
    t,
  ]);

  return {
    contextMenu,
    openActivityMenu,
    openItemMenu,
    closeMenu,
    menuItems,
  };
}
