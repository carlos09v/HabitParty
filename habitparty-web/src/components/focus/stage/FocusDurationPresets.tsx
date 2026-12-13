import { Check, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import {
  APP_SEGMENT_ACTIVE,
  APP_SEGMENT_INACTIVE,
} from "@/components/ui/appActionStyles";
import { FOCUS_POMO_PRESETS } from "@/constants/focusRules";
import { cn } from "@/utils";

const MIN_CUSTOM_MINUTES = 5;
const MAX_CUSTOM_MINUTES = 180;

export interface FocusDurationPresetsProps {
  totalDurationSeconds: number;
  onChangeDuration: (minutes: number) => void;
}

export function FocusDurationPresets({
  totalDurationSeconds,
  onChangeDuration,
}: FocusDurationPresetsProps) {
  const t = useTranslations("focus.stage");
  const currentMinutes = Math.max(1, Math.round(totalDurationSeconds / 60));
  const isCustomActive = !FOCUS_POMO_PRESETS.includes(
    currentMinutes as (typeof FOCUS_POMO_PRESETS)[number],
  );

  const [isEditingCustom, setIsEditingCustom] = useState(false);
  const [customDraft, setCustomDraft] = useState(String(currentMinutes));
  const customInputRef = useRef<HTMLInputElement>(null);
  const customButtonRef = useRef<HTMLButtonElement>(null);
  const presetButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shouldRestoreFocusRef = useRef(false);

  const totalRadioSlots = FOCUS_POMO_PRESETS.length + 1;
  const selectedRadioIndex = isCustomActive
    ? FOCUS_POMO_PRESETS.length
    : Math.max(
        0,
        FOCUS_POMO_PRESETS.findIndex((m) => totalDurationSeconds === m * 60),
      );

  const handleRadioKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (index + 1) % totalRadioSlots;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (index - 1 + totalRadioSlots) % totalRadioSlots;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = totalRadioSlots - 1;
    }
    if (nextIdx === -1) return;
    e.preventDefault();
    if (nextIdx < FOCUS_POMO_PRESETS.length) {
      closeCustomEditor(false);
      onChangeDuration(FOCUS_POMO_PRESETS[nextIdx]);
      presetButtonRefs.current[nextIdx]?.focus();
    } else {
      customButtonRef.current?.focus();
    }
  };

  useEffect(() => {
    if (isEditingCustom) {
      customInputRef.current?.focus();
    } else if (shouldRestoreFocusRef.current) {
      shouldRestoreFocusRef.current = false;
      customButtonRef.current?.focus();
    }
  }, [isEditingCustom]);

  const openCustomEditor = () => {
    setCustomDraft(String(currentMinutes));
    setIsEditingCustom(true);
  };

  const closeCustomEditor = (restoreFocus: boolean) => {
    shouldRestoreFocusRef.current = restoreFocus;
    setIsEditingCustom(false);
  };

  const applyCustomDuration = () => {
    const parsed = Number.parseInt(customDraft, 10);
    if (!Number.isNaN(parsed)) {
      const clamped = Math.min(
        MAX_CUSTOM_MINUTES,
        Math.max(MIN_CUSTOM_MINUTES, parsed),
      );
      onChangeDuration(clamped);
    }
    closeCustomEditor(true);
  };

  return (
    <div
      role="radiogroup"
      aria-label={t("durationGroupAria")}
      className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5"
    >
      <span className="text-xs text-neutral-300 mr-1 font-medium">
        {t("durationLabel")}
      </span>
      {FOCUS_POMO_PRESETS.map((m, index) => {
        const isSelected = totalDurationSeconds === m * 60;
        return (
          // biome-ignore lint/a11y/useSemanticElements: Segmented buttons in radiogroup toolbar pattern
          <button
            key={m}
            ref={(el) => {
              presetButtonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={index === selectedRadioIndex ? 0 : -1}
            onClick={() => {
              closeCustomEditor(false);
              onChangeDuration(m);
            }}
            onKeyDown={(e) => handleRadioKeyDown(e, index)}
            className={cn(
              "font-mono tabular-nums min-h-7 pointer-coarse:min-h-9 px-2.5 py-1 text-xs rounded-lg border transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
              isSelected
                ? APP_SEGMENT_ACTIVE
                : cn(
                    APP_SEGMENT_INACTIVE,
                    "bg-card dark:bg-surface/70 border-neutral-700/80 dark:border-white/14 text-neutral-200",
                  ),
            )}
          >
            {m}m
          </button>
        );
      })}

      {isEditingCustom ? (
        <div className="inline-flex items-center gap-1 rounded-lg border border-primary/50 dark:border-primary-light/50 bg-card dark:bg-surface px-1.5 py-0.5">
          <input
            ref={customInputRef}
            type="number"
            min={MIN_CUSTOM_MINUTES}
            max={MAX_CUSTOM_MINUTES}
            value={customDraft}
            onChange={(e) => setCustomDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (e.nativeEvent.isComposing || e.keyCode === 229) {
                  return;
                }
                applyCustomDuration();
              } else if (e.key === "Escape") {
                e.preventDefault();
                closeCustomEditor(true);
              }
            }}
            aria-label={t("customDurationInputAria")}
            className="w-12 bg-transparent font-mono text-xs font-semibold text-neutral-100 text-center outline-hidden tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          />
          <span className="text-label-g text-neutral-400">m</span>
          <button
            type="button"
            onClick={applyCustomDuration}
            aria-label={t("customDurationApplyAria")}
            className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md bg-primary text-on-primary hover:bg-primary-dark flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <Check size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => closeCustomEditor(true)}
            aria-label={t("customDurationCancelAria")}
            className="min-w-7 min-h-7 pointer-coarse:min-w-9 pointer-coarse:min-h-9 rounded-md text-neutral-400 hover:text-neutral-100 hover:bg-neutral-50/8 flex items-center justify-center cursor-pointer transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      ) : (
        // biome-ignore lint/a11y/useSemanticElements: Segmented buttons in radiogroup toolbar pattern
        <button
          ref={customButtonRef}
          type="button"
          role="radio"
          aria-checked={isCustomActive}
          tabIndex={selectedRadioIndex === FOCUS_POMO_PRESETS.length ? 0 : -1}
          onClick={openCustomEditor}
          onKeyDown={(e) => handleRadioKeyDown(e, FOCUS_POMO_PRESETS.length)}
          title={t("customDurationTitle")}
          className={cn(
            "inline-flex items-center gap-1 min-h-7 pointer-coarse:min-h-9 px-2.5 py-1 text-xs rounded-lg border transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
            isCustomActive
              ? cn(APP_SEGMENT_ACTIVE, "font-mono tabular-nums")
              : "bg-card dark:bg-surface/70 border-dashed border-neutral-600/80 dark:border-white/18 text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/6 hover:border-neutral-500 dark:hover:border-white/30 font-semibold",
          )}
        >
          <SlidersHorizontal size={11} aria-hidden="true" />
          <span>
            {isCustomActive ? `${currentMinutes}m` : t("customDurationButton")}
          </span>
        </button>
      )}
    </div>
  );
}
