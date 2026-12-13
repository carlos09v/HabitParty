import { LayoutGrid, List } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

export type ViewMode = "card" | "list";

export interface ViewModeSelectorProps {
  value: ViewMode | string;
  onChange: (mode: ViewMode) => void;
  className?: string;
}

export function ViewModeSelector({
  value,
  onChange,
  className,
}: ViewModeSelectorProps) {
  const t = useTranslations("ui.viewMode");
  const activeMode: ViewMode = value === "list" ? "list" : "card";

  return (
    <fieldset
      className={cn(APP_SEGMENT_CONTAINER, "m-0 shrink-0", className)}
      aria-label={t("groupAria")}
    >
      <button
        type="button"
        onClick={() => onChange("card")}
        aria-pressed={activeMode === "card"}
        title={t("gridTitle")}
        aria-label={t("gridAria")}
        className={cn(
          "rounded-md transition-colors duration-150 cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring select-none px-2.5 py-1.5 text-xs font-medium",
          activeMode === "card" ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
        )}
      >
        <LayoutGrid size={15} aria-hidden="true" />
        <span className="hidden sm:inline">{t("gridLabel")}</span>
      </button>

      <button
        type="button"
        onClick={() => onChange("list")}
        aria-pressed={activeMode === "list"}
        title={t("listTitle")}
        aria-label={t("listAria")}
        className={cn(
          "rounded-md transition-colors duration-150 cursor-pointer flex items-center justify-center gap-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring select-none px-2.5 py-1.5 text-xs font-medium",
          activeMode === "list" ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
        )}
      >
        <List size={15} aria-hidden="true" />
        <span className="hidden sm:inline">{t("listLabel")}</span>
      </button>
    </fieldset>
  );
}
