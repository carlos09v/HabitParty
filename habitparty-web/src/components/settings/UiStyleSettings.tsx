"use client";

import { Compass } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { UI_STYLE_OPTIONS } from "@/constants/settings";
import { useUiStyle } from "@/hooks/useUiStyle";
import type { UiStyle } from "@/types/ui";
import { cn } from "@/utils/cn";
import { SettingsOptionGrid } from "./SettingsOptionGrid";

interface UiStyleSettingsProps {
  initialUiStyle?: UiStyle;
  labelId?: string;
  ariaLabel?: string;
}

export function UiStyleSettings({
  initialUiStyle,
  labelId,
  ariaLabel,
}: UiStyleSettingsProps = {}) {
  const t = useTranslations("settings.uiStyle");
  const { uiStyle, isColorful, setUiStyle } = useUiStyle(initialUiStyle);
  const [pendingStyle, setPendingStyle] = useState<UiStyle | null>(null);

  const statusMessage = (
    <>
      <span className="font-bold">{t("activeLabel")} </span>
      {isColorful ? t("statusColorful") : t("statusClean")}
    </>
  );

  const options = useMemo(
    () =>
      UI_STYLE_OPTIONS.map((opt) => ({
        value: opt.value,
        icon: opt.icon,
        title: opt.value === "COLORFUL" ? t("colorful") : t("clean"),
        description:
          opt.value === "COLORFUL" ? t("colorfulDesc") : t("cleanDesc"),
        badge: opt.hasDefaultBadge ? t("defaultBadge") : undefined,
      })),
    [t],
  );

  const handleSelectStyle = async (nextStyle: UiStyle) => {
    if (nextStyle === uiStyle || pendingStyle !== null) return;
    setPendingStyle(nextStyle);
    try {
      const res = await setUiStyle(nextStyle);
      if (!res.success) {
        toast.error(res.error || t("saveError"));
      }
    } finally {
      setPendingStyle(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <SettingsOptionGrid
        labelId={labelId}
        ariaLabel={ariaLabel}
        statusMessage={statusMessage}
        options={options}
        selectedValue={uiStyle}
        onSelect={(val) => void handleSelectStyle(val)}
        disabled={pendingStyle !== null}
        pendingValue={pendingStyle}
      />

      {/* Live Mini-Preview adaptativo (Limpo vs Colorido) */}
      <div
        className={cn(
          "rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200",
          isColorful
            ? "border-primary/30 dark:border-primary-light/25 bg-card dark:bg-surface/85 shadow-card-deep"
            : "border-neutral-700/75 dark:border-white/9 bg-card dark:bg-surface/55",
        )}
        style={
          isColorful
            ? {
                backgroundImage:
                  "linear-gradient(150deg, color-mix(in srgb, var(--color-primary) 12%, transparent) 0%, color-mix(in srgb, var(--color-magenta) 4%, transparent) 100%)",
              }
            : undefined
        }
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex items-center justify-center shrink-0 transition-colors",
              isColorful
                ? "size-8 rounded-lg bg-primary/14 dark:bg-primary/24 border border-primary/30 dark:border-primary-light/30 text-primary dark:text-primary-light"
                : "size-6 text-primary dark:text-primary-light",
            )}
          >
            <Compass size={16} />
          </span>

          <div className="flex flex-col gap-1.5 min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-label-g font-semibold text-neutral-400 shrink-0">
                  {t("previewLabel")}:
                </span>
                <span className="text-xs font-semibold text-neutral-50 truncate">
                  {t("previewSampleTitle")}
                </span>
              </div>
              <span
                className={cn(
                  "font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors",
                  isColorful
                    ? "px-2 py-0.5 rounded-md bg-primary/12 dark:bg-primary/22 border border-primary/25 dark:border-primary-light/25 text-primary dark:text-primary-light"
                    : "text-neutral-200",
                )}
              >
                {t("previewCount")}
              </span>
            </div>

            <ProgressBar
              decorative
              percent={75}
              className="h-1.5 bg-neutral-700/75 dark:bg-white/18"
              fillClassName={
                isColorful
                  ? "bg-linear-to-r from-primary to-primary-light"
                  : "bg-primary dark:bg-primary-light"
              }
            />
          </div>
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "inline-flex items-center gap-0.5 p-0.5 rounded-lg border shrink-0 self-start sm:self-center text-label-g transition-colors",
            isColorful
              ? "bg-primary/8 dark:bg-primary-dark/30 border-primary/28 dark:border-primary-light/20"
              : "bg-surface/85 dark:bg-black/25 border-neutral-700/80 dark:border-white/14",
          )}
        >
          <span
            className={cn(
              "px-2.5 py-1 rounded-md font-semibold text-on-primary transition-colors",
              isColorful
                ? "bg-linear-to-r from-primary to-primary-dark shadow-xs ring-1 ring-primary-light/25"
                : "bg-primary",
            )}
          >
            {t("previewTabActive")}
          </span>
          <span className="px-2.5 py-1 rounded-md font-medium text-neutral-300">
            {t("previewTabInactive")}
          </span>
        </div>
      </div>
    </div>
  );
}
