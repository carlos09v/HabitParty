"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { LANGUAGE_OPTIONS } from "@/constants/settings";
import { useLocaleSwitcher } from "@/hooks/useLocaleSwitcher";
import type { SettingsOptionItem } from "@/types/settings";
import type { AppLocale } from "@/types/ui";
import { SettingsOptionGrid } from "./SettingsOptionGrid";

interface LanguageSettingsProps {
  labelId?: string;
  ariaLabel?: string;
}

export function LanguageSettings({
  labelId,
  ariaLabel,
}: LanguageSettingsProps = {}) {
  const t = useTranslations("settings.languageCard");
  const { locale, setLocale, isEnglish, isSwitching, pendingLocale } =
    useLocaleSwitcher();

  const options = useMemo<SettingsOptionItem<AppLocale>[]>(
    () =>
      LANGUAGE_OPTIONS.map((opt) => ({
        value: opt.value,
        title: t(`${opt.i18nPrefix}Label`),
        description: t(`${opt.i18nPrefix}Desc`),
        icon: opt.icon,
      })),
    [t],
  );

  const statusMessage = (
    <>
      <span className="font-bold">{t("activeLabel")}</span>
      {isEnglish ? t("statusEn") : t("statusPt")}
    </>
  );

  return (
    <SettingsOptionGrid
      labelId={labelId}
      ariaLabel={ariaLabel}
      statusMessage={statusMessage}
      options={options}
      selectedValue={pendingLocale ?? locale}
      onSelect={(val) => setLocale(val)}
      disabled={isSwitching}
      pendingValue={pendingLocale}
    />
  );
}
