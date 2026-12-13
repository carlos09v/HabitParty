import { useTranslations } from "next-intl";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_CONTAINER,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { ALIGNMENT_OPTIONS } from "@/constants/routine";
import type { BoardAlignmentSelectorProps } from "@/types/task-ui";
import { cn } from "@/utils";

export function BoardAlignmentSelector({
  value,
  onChange,
  className,
}: BoardAlignmentSelectorProps) {
  const t = useTranslations("tasks.filters.alignment");

  return (
    <fieldset
      className={cn(
        "hidden md:inline-flex",
        APP_SEGMENT_CONTAINER,
        "m-0 shrink-0",
        className,
      )}
    >
      <legend className="sr-only">{t("ariaLabel")}</legend>
      <span
        aria-hidden="true"
        className="hidden lg:inline font-medium text-neutral-400 select-none pl-2 pr-1 text-xs"
      >
        {t("prefixLabel")}
      </span>
      {ALIGNMENT_OPTIONS.map(({ id, icon: Icon }) => {
        const isActive = value === id;
        const label = t(id);
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            title={label}
            className={cn(
              "rounded-md transition-colors duration-150 cursor-pointer flex items-center justify-center focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring p-1.5",
              isActive ? APP_SEGMENT_ACTIVE : APP_SEGMENT_INACTIVE,
            )}
          >
            <Icon size={15} aria-hidden="true" />
            <span className="sr-only">{label}</span>
          </button>
        );
      })}
    </fieldset>
  );
}
