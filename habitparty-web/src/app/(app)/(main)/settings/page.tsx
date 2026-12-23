import {
  AlertTriangle,
  Calendar,
  Clock,
  Compass,
  Crown,
  Eye,
  Globe,
  KeyRound,
  Languages,
  Paintbrush,
  Palette,
  RotateCcw,
  ShieldCheck,
  Swords,
  User as UserIcon,
  Volume2,
  Zap,
} from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PageWrapper } from "@/components/layout/PageWrapper";
import { AccountResetCard } from "@/components/settings/AccountResetCard";
import { AutoEffortUpgradeSettings } from "@/components/settings/AutoEffortUpgradeSettings";
import { ChangePasswordCard } from "@/components/settings/ChangePasswordCard";
import { DangerZoneCard } from "@/components/settings/DangerZoneCard";
import { ExperienceModeSettings } from "@/components/settings/ExperienceModeSettings";
import { FormatPreferenceSettings } from "@/components/settings/FormatPreferenceSettings";
import { LanguageSettings } from "@/components/settings/LanguageSettings";
import { PrivacySettingsCard } from "@/components/settings/PrivacySettingsCard";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { ProfileHeaderCard } from "@/components/settings/ProfileHeaderCard";
import { RoutinePreferencesCard } from "@/components/settings/RoutinePreferencesCard";
import { SettingsCard } from "@/components/settings/SettingsCard";
import { SettingsDirtyProvider } from "@/components/settings/SettingsDirtyContext";
import { SettingsNavTabs } from "@/components/settings/SettingsNavTabs";
import { SoundNotificationSettings } from "@/components/settings/SoundNotificationSettings";
import { SubscriptionSettingsCard } from "@/components/settings/SubscriptionSettingsCard";
import { ThemeSettings } from "@/components/settings/ThemeSettings";
import { TimezoneSettings } from "@/components/settings/TimezoneSettings";
import { UiStyleSettings } from "@/components/settings/UiStyleSettings";
import { WelcomeCardsSettings } from "@/components/settings/WelcomeCardsSettings";
import { resolveSettingsTab } from "@/constants/settings";
import { resolveUiStyleSessionState } from "@/constants/uiStyle";
import { ExperienceModeFallbackProvider } from "@/hooks/useExperienceMode";
import { ScopedIntlProvider } from "@/i18n/ScopedIntlProvider";
import { getCurrentUser } from "@/services/userService";
import type { SettingsTabId } from "@/types/settings";
import type { DateFormat, ThemeId, TimeFormat, UiStyle } from "@/types/ui";
import type { UserResponseDTO } from "@/types/user";
import {
  getDateFormat,
  getOptionalThemeCookie,
  getOptionalUiStyleCookie,
  getTimeFormat,
} from "@/utils/cookies";
import { resolveExperienceMode } from "@/utils/experienceMode";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("settings.metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

function renderActiveSettingsPanel(
  activeTab: SettingsTabId,
  user: UserResponseDTO,
  t: Awaited<ReturnType<typeof getTranslations<"settings">>>,
  initialDateFormat: DateFormat | undefined,
  initialTimeFormat: TimeFormat | undefined,
  initialTheme: ThemeId | null,
  initialUiStyle: UiStyle,
  serverNowMs: number,
): ReactNode {
  switch (activeTab) {
    case "profile":
      return (
        <>
          <ProfileHeaderCard initialUser={user} />

          <SettingsCard
            title={t("cards.subscription")}
            description={t("cards.subscriptionDesc")}
            icon={
              <Crown
                size={18}
                className="text-gold-ink dark:text-gold"
                aria-hidden="true"
              />
            }
          >
            <SubscriptionSettingsCard initialUser={user} />
          </SettingsCard>

          <SettingsCard
            title={t("cards.profile")}
            description={t("cards.profileDesc")}
            icon={
              <UserIcon
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <ProfileForm initialUser={user} />
          </SettingsCard>
        </>
      );
    case "preferences":
      return (
        <>
          <SettingsCard
            headingId="settings-experience-mode-heading"
            title={t("cards.experienceMode")}
            description={t("cards.experienceModeDesc")}
            icon={
              <Swords
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <ExperienceModeSettings
              initialMode={user.experienceMode}
              labelId="settings-experience-mode-heading"
            />
          </SettingsCard>

          <SettingsCard
            headingId="settings-auto-effort-heading"
            title={t("cards.autoEffortUpgrade")}
            description={t("cards.autoEffortUpgradeDesc")}
            icon={
              <Zap size={18} className="text-neutral-300" aria-hidden="true" />
            }
          >
            <AutoEffortUpgradeSettings initialUser={user} />
          </SettingsCard>

          <SettingsCard
            title={t("cards.routine")}
            description={t("cards.routineDesc")}
            icon={
              <Compass
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <RoutinePreferencesCard initialUser={user} />
          </SettingsCard>

          <SettingsCard
            headingId="settings-language-heading"
            title={t("cards.language")}
            description={t("cards.languageDesc")}
            icon={
              <Languages
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <LanguageSettings labelId="settings-language-heading" />
          </SettingsCard>

          <SettingsCard
            title={t("cards.timezone")}
            description={t("cards.timezoneDesc")}
            icon={
              <Globe
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <TimezoneSettings
              initialTimezone={user.timezone}
              initialTimezoneUpdatedAt={user.timezoneUpdatedAt}
              serverNowMs={serverNowMs}
            />
          </SettingsCard>

          <SettingsCard
            headingId="settings-date-format-heading"
            title={t("cards.dateFormat")}
            description={t("cards.dateFormatDesc")}
            icon={
              <Calendar
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <FormatPreferenceSettings
              kind="date"
              initialDateFormat={initialDateFormat}
              labelId="settings-date-format-heading"
            />
          </SettingsCard>

          <SettingsCard
            headingId="settings-time-format-heading"
            title={t("cards.timeFormat")}
            description={t("cards.timeFormatDesc")}
            icon={
              <Clock
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <FormatPreferenceSettings
              kind="time"
              initialTimeFormat={initialTimeFormat}
              labelId="settings-time-format-heading"
            />
          </SettingsCard>
        </>
      );
    case "appearance":
      return (
        <>
          <SettingsCard
            title={t("cards.appearanceTheme")}
            description={t("cards.appearanceThemeDesc")}
            icon={
              <Palette
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <ThemeSettings
              initialTheme={initialTheme}
              initialIsPremium={Boolean(user.isPremium)}
            />
          </SettingsCard>

          <SettingsCard
            headingId="settings-ui-style-heading"
            title={t("cards.uiStyle")}
            description={t("cards.uiStyleDesc")}
            icon={
              <Paintbrush
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <UiStyleSettings
              initialUiStyle={initialUiStyle}
              labelId="settings-ui-style-heading"
            />
          </SettingsCard>

          <SettingsCard
            title={t("cards.welcomeCards")}
            description={t("cards.welcomeCardsDesc")}
            icon={
              <Eye size={18} className="text-neutral-300" aria-hidden="true" />
            }
          >
            <WelcomeCardsSettings initialUser={user} />
          </SettingsCard>
        </>
      );
    case "audio":
      return (
        <SettingsCard
          title={t("cards.audioTitle")}
          description={t("cards.audioDesc")}
          icon={
            <Volume2
              className="text-neutral-300"
              size={18}
              aria-hidden="true"
            />
          }
        >
          <SoundNotificationSettings
            initialIsPremium={Boolean(user.isPremium)}
          />
        </SettingsCard>
      );
    case "privacy":
      return (
        <SettingsCard
          title={t("cards.privacy")}
          description={t("cards.privacyDesc")}
          icon={
            <ShieldCheck
              size={18}
              className="text-neutral-300"
              aria-hidden="true"
            />
          }
        >
          <PrivacySettingsCard initialUser={user} />
        </SettingsCard>
      );
    case "security":
      return (
        <>
          <SettingsCard
            title={t("cards.changePassword")}
            description={t("cards.changePasswordDesc")}
            icon={
              <KeyRound
                size={18}
                className="text-neutral-300"
                aria-hidden="true"
              />
            }
          >
            <ChangePasswordCard initialUser={user} />
          </SettingsCard>

          <SettingsCard
            title={t("cards.accountReset")}
            description={t("cards.accountResetDesc")}
            icon={
              <RotateCcw
                size={18}
                className="text-gold-ink dark:text-amber-400"
                aria-hidden="true"
              />
            }
          >
            <AccountResetCard />
          </SettingsCard>

          <SettingsCard
            title={t("cards.dangerZone")}
            description={t("cards.dangerZoneDesc")}
            icon={
              <AlertTriangle
                size={18}
                className="text-danger-500 dark:text-rose-400"
                aria-hidden="true"
              />
            }
            variant="danger"
          >
            <DangerZoneCard initialUser={user} />
          </SettingsCard>
        </>
      );
  }
}

type SettingsPageProps = {
  searchParams: Promise<{ tab?: string | string[] }>;
};

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  const [t, resolvedParams, user] = await Promise.all([
    getTranslations("settings"),
    searchParams,
    getCurrentUser(),
  ]);

  if (!user) {
    redirect("/signIn");
  }

  const activeTab = resolveSettingsTab(resolvedParams.tab);
  const [initialDateFormat, initialTimeFormat, initialTheme, cookieUiStyle] =
    await Promise.all([
      activeTab === "preferences"
        ? getDateFormat()
        : Promise.resolve(undefined),
      activeTab === "preferences"
        ? getTimeFormat()
        : Promise.resolve(undefined),
      activeTab === "appearance"
        ? getOptionalThemeCookie()
        : Promise.resolve(null),
      activeTab === "appearance"
        ? getOptionalUiStyleCookie()
        : Promise.resolve(null),
    ]);
  const initialUiStyle = resolveUiStyleSessionState({
    cookieUiStyle,
    userUiStyle: user.uiStyle,
  });
  const serverNowMs = Date.now();

  return (
    <ScopedIntlProvider scope="settings">
      <ExperienceModeFallbackProvider
        mode={resolveExperienceMode(user.experienceMode)}
      >
        <PageWrapper className="p-3.5 sm:p-4 md:px-5 md:py-4 gap-3.5 sm:gap-4">
          <SettingsDirtyProvider>
            <div className="flex flex-col gap-5 w-full max-w-4xl mx-auto pb-14">
              {/* HEADER */}
              <header className="flex flex-col gap-1.5 border-b border-neutral-700/75 dark:border-white/[0.09] pb-4">
                <h1 className="display-heading text-2xl sm:text-headline-s font-bold text-neutral-50 tracking-[-0.02em]">
                  {t("headerTitle")}
                </h1>
                <p className="editorial-prose text-body-s sm:text-body-m text-neutral-300 max-w-[68ch] leading-relaxed">
                  {t("headerSubtitle")}
                </p>
              </header>

              {/* NAVEGAÇÃO E PAINEL ÚNICO ATIVO */}
              <SettingsNavTabs activeTab={activeTab} />

              <div className="flex flex-col gap-5">
                {renderActiveSettingsPanel(
                  activeTab,
                  user,
                  t,
                  initialDateFormat,
                  initialTimeFormat,
                  initialTheme,
                  initialUiStyle,
                  serverNowMs,
                )}
              </div>
            </div>
          </SettingsDirtyProvider>
        </PageWrapper>
      </ExperienceModeFallbackProvider>
    </ScopedIntlProvider>
  );
}
