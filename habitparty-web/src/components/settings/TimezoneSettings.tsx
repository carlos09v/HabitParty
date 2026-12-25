"use client";

import { Globe, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useRegisterSettingsDirty } from "@/components/settings/SettingsDirtyContext";
import { SettingsSaveButton } from "@/components/settings/SettingsSaveButton";
import { useBrowserTimezoneState } from "@/hooks/useBrowserTimezoneState";
import { useSyncedSettingsForm } from "@/hooks/useSyncedSettingsForm";
import { useUpdateTimezone } from "@/hooks/useUpdateTimezone";
import { useUserStore } from "@/store/userStore";
import { cn } from "@/utils/cn";
import {
  areTimeZonesEquivalent,
  DEFAULT_TIMEZONE,
  formatTimeZoneOffsetLabel,
  isValidIanaTimeZone,
} from "@/utils/date";
import { TimezoneSelectDropdown } from "./TimezoneSelectDropdown";

interface TimezoneSettingsProps {
  initialTimezone?: string | null;
  initialTimezoneUpdatedAt?: string | null;
  serverNowMs?: number;
}

interface TimezoneFormValues extends Record<string, unknown> {
  timezone: string;
}

const TIMEZONE_FORM_COMPARATORS = {
  timezone: areTimeZonesEquivalent,
};

export function TimezoneSettings({
  initialTimezone,
  initialTimezoneUpdatedAt,
  serverNowMs,
}: TimezoneSettingsProps) {
  const t = useTranslations("settings.timezoneCard");
  const storeUser = useUserStore((state) => state.user);

  const persistedTimezone = isValidIanaTimeZone(storeUser?.timezone)
    ? storeUser.timezone
    : isValidIanaTimeZone(initialTimezone)
      ? initialTimezone
      : DEFAULT_TIMEZONE;

  const persisted = useMemo<TimezoneFormValues>(
    () => ({ timezone: persistedTimezone }),
    [persistedTimezone],
  );

  const {
    values,
    setField,
    markSaved,
    isDirty: hasChanges,
  } = useSyncedSettingsForm(persisted, {
    resetKey: storeUser?.id,
    comparators: TIMEZONE_FORM_COMPARATORS,
  });
  const selectedTimezone = values.timezone;

  const effectiveTimezoneUpdatedAt =
    storeUser?.timezoneUpdatedAt ?? initialTimezoneUpdatedAt;

  const {
    browserTimezone,
    refreshNow,
    isCooldownActive,
    cooldownHours,
    cooldownMinutes,
    hasBrowserMismatch,
  } = useBrowserTimezoneState({
    accountTimezone: persistedTimezone,
    timezoneUpdatedAt: effectiveTimezoneUpdatedAt,
    serverNowMs,
    tickCooldown: true,
  });

  const { isPending, updateTimezone } = useUpdateTimezone({
    formatSuccessMessage: (tz) => t("toastSuccess", { timezone: tz }),
    errorMessage: t("toastError"),
    onSuccess: (nextTz) => {
      markSaved({ timezone: selectedTimezone }, { timezone: nextTz });
      refreshNow();
    },
  });

  const persistedOffset = useMemo(
    () => formatTimeZoneOffsetLabel(persistedTimezone),
    [persistedTimezone],
  );

  const browserOffset = useMemo(
    () => (browserTimezone ? formatTimeZoneOffsetLabel(browserTimezone) : null),
    [browserTimezone],
  );

  useRegisterSettingsDirty(
    "timezone-settings",
    hasChanges && !isCooldownActive,
  );

  const handleSave = () => {
    if (
      isPending ||
      !hasChanges ||
      isCooldownActive ||
      !isValidIanaTimeZone(selectedTimezone)
    )
      return;
    updateTimezone(selectedTimezone);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-neutral-700/75 dark:border-white/[0.09] bg-surface/55 dark:bg-white/[0.025] p-4 flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Globe
            size={16}
            className="shrink-0 text-primary dark:text-primary-light"
            aria-hidden="true"
          />
          <div className="text-body-s text-neutral-200 min-w-0 wrap-break-word">
            <span className="font-semibold">{t("activeLabel")}</span>
            <span className="font-mono font-semibold text-neutral-50">
              {persistedTimezone}
            </span>
            <span className="ml-1.5 font-mono text-xs text-primary dark:text-primary-light tabular-nums">
              ({persistedOffset})
            </span>
          </div>
        </div>
        {hasBrowserMismatch && browserTimezone && browserOffset && (
          <p className="text-xs text-neutral-300 pl-0 sm:pl-6.5">
            {t("browserDiffHint", {
              browserTz: browserTimezone,
              browserOffset,
            })}
          </p>
        )}
      </div>

      <TimezoneSelectDropdown
        selectedTimezone={selectedTimezone}
        persistedTimezone={persistedTimezone}
        browserTimezone={browserTimezone}
        disabled={isPending || isCooldownActive}
        onSelectTimezone={(tz) => setField("timezone", tz)}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-neutral-700/75 dark:border-white/9 pt-4">
        <p
          className={cn(
            "text-xs flex items-start gap-1.5 leading-relaxed",
            isCooldownActive
              ? "text-gold-ink dark:text-amber-300 font-medium tabular-nums"
              : "text-neutral-400",
          )}
        >
          <Info
            size={14}
            className={cn(
              "shrink-0 mt-0.5",
              isCooldownActive
                ? "text-gold-ink dark:text-amber-300"
                : "text-neutral-400",
            )}
            aria-hidden="true"
          />
          <span>
            {isCooldownActive
              ? t("cooldownActiveAlert", {
                  hours: cooldownHours,
                  minutes: cooldownMinutes,
                })
              : hasChanges
                ? t("cooldownHint")
                : t("noChangeHint")}
          </span>
        </p>

        <SettingsSaveButton
          type="button"
          onClick={handleSave}
          isPending={isPending}
          disabled={!hasChanges || isCooldownActive}
          showSaveIcon={!isCooldownActive}
          savingLabel={t("saving")}
          label={
            isCooldownActive
              ? t("cooldownButtonLabel", {
                  hours: cooldownHours,
                  minutes: cooldownMinutes,
                })
              : t("saveButton")
          }
        />
      </div>
    </div>
  );
}
