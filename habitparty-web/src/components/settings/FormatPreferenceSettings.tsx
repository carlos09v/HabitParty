"use client";

import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { DATE_FORMAT_OPTIONS, TIME_FORMAT_OPTIONS } from "@/constants/settings";
import { useDateFormat } from "@/hooks/useDateFormat";
import { useTimeFormat } from "@/hooks/useTimeFormat";
import { useUIStore } from "@/store/uiStore";
import type { SettingsOptionItem } from "@/types/settings";
import type { DateFormat, TimeFormat } from "@/types/ui";
import { SettingsOptionGrid } from "./SettingsOptionGrid";

interface FormatOptionMeta<T extends string> {
  value: T;
  i18nPrefix: string;
  statusKey: string;
  icon?: LucideIcon;
}

interface FormatPreferenceSectionProps<T extends string> {
  namespace: "settings.dateFormatCard" | "settings.timeFormatCard";
  optionList: readonly FormatOptionMeta<T>[];
  currentValue: T;
  onSelectValue: (nextValue: T) => void;
  labelId?: string;
  ariaLabel?: string;
}

function FormatPreferenceSection<T extends string>({
  namespace,
  optionList,
  currentValue,
  onSelectValue,
  labelId,
  ariaLabel,
}: FormatPreferenceSectionProps<T>) {
  const t = useTranslations(namespace);

  const options = useMemo<SettingsOptionItem<T>[]>(
    () =>
      optionList.map((opt) => ({
        value: opt.value,
        title: t(`${opt.i18nPrefix}Label` as never),
        description: t(`${opt.i18nPrefix}Desc` as never),
        badge: t(`${opt.i18nPrefix}Example` as never),
        icon: opt.icon,
      })),
    [optionList, t],
  );

  const activeConfig =
    optionList.find((opt) => opt.value === currentValue) ?? optionList[0];

  const statusMessage = (
    <>
      <span className="font-bold">{t("activeLabel")}</span>
      {t(activeConfig.statusKey as never)}
    </>
  );

  return (
    <SettingsOptionGrid
      labelId={labelId}
      ariaLabel={ariaLabel}
      statusMessage={statusMessage}
      options={options}
      selectedValue={currentValue}
      onSelect={(nextValue) => {
        if (nextValue !== currentValue) {
          onSelectValue(nextValue);
        }
      }}
    />
  );
}

function DateFormatSettings({
  initialDateFormat,
  labelId,
  ariaLabel,
}: {
  initialDateFormat?: DateFormat;
  labelId?: string;
  ariaLabel?: string;
}) {
  const hydrated = useUIStore((s) => s.hydrated);
  const { dateFormat, setDateFormat } = useDateFormat();
  const currentValue = hydrated
    ? dateFormat
    : (initialDateFormat ?? dateFormat);

  return (
    <FormatPreferenceSection
      namespace="settings.dateFormatCard"
      optionList={DATE_FORMAT_OPTIONS}
      currentValue={currentValue}
      onSelectValue={setDateFormat}
      labelId={labelId}
      ariaLabel={ariaLabel}
    />
  );
}

function TimeFormatSettings({
  initialTimeFormat,
  labelId,
  ariaLabel,
}: {
  initialTimeFormat?: TimeFormat;
  labelId?: string;
  ariaLabel?: string;
}) {
  const hydrated = useUIStore((s) => s.hydrated);
  const { timeFormat, setTimeFormat } = useTimeFormat();
  const currentValue = hydrated
    ? timeFormat
    : (initialTimeFormat ?? timeFormat);

  return (
    <FormatPreferenceSection
      namespace="settings.timeFormatCard"
      optionList={TIME_FORMAT_OPTIONS}
      currentValue={currentValue}
      onSelectValue={setTimeFormat}
      labelId={labelId}
      ariaLabel={ariaLabel}
    />
  );
}

interface FormatPreferenceSettingsProps {
  kind: "date" | "time";
  initialDateFormat?: DateFormat;
  initialTimeFormat?: TimeFormat;
  labelId?: string;
  ariaLabel?: string;
}

export function FormatPreferenceSettings({
  kind,
  initialDateFormat,
  initialTimeFormat,
  labelId,
  ariaLabel,
}: FormatPreferenceSettingsProps) {
  if (kind === "date") {
    return (
      <DateFormatSettings
        initialDateFormat={initialDateFormat}
        labelId={labelId}
        ariaLabel={ariaLabel}
      />
    );
  }
  return (
    <TimeFormatSettings
      initialTimeFormat={initialTimeFormat}
      labelId={labelId}
      ariaLabel={ariaLabel}
    />
  );
}
