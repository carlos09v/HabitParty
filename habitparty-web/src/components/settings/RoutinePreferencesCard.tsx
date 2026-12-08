"use client";

import { SlidersHorizontal, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { updateUserProfileAction } from "@/actions/userActions";
import { useRegisterSettingsDirty } from "@/components/settings/SettingsDirtyContext";
import { SettingsOptionGrid } from "@/components/settings/SettingsOptionGrid";
import { SettingsSaveButton } from "@/components/settings/SettingsSaveButton";
import {
  DAILY_FOCUS_GOAL_OPTIONS,
  DISCIPLINE_STYLE_OPTIONS,
  MAIN_OBSTACLE_OPTIONS,
  MAX_PRIMARY_GOALS,
  PEAK_PERIOD_OPTIONS,
  PRIMARY_GOAL_OPTIONS,
  resolveInitialDisciplineStyle,
  resolveInitialMainObstacle,
  resolveInitialPeakPeriod,
  resolveInitialPrimaryGoals,
  resolveInitialUsageMode,
  USAGE_MODES,
} from "@/constants/onboarding";
import { ONBOARDING_ICON_MAP } from "@/constants/onboardingIcons";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import { useSyncedSettingsForm } from "@/hooks/useSyncedSettingsForm";
import { useUserStore } from "@/store/userStore";
import type {
  DisciplineStyle,
  MainObstacle,
  PeakPeriod,
  PrimaryGoal,
  UsageMode,
} from "@/types/onboarding";
import type { UpdateUserDTO, UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";

const MIN_DAILY_FOCUS_GOAL_MINUTES = 15;
const MAX_DAILY_FOCUS_GOAL_MINUTES = 720;
const PRESET_DAILY_GOAL_SET = new Set<number>(
  DAILY_FOCUS_GOAL_OPTIONS.map((opt) => opt.id),
);

function normalizeDailyFocusGoal(value?: number | null): number | null {
  if (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_DAILY_FOCUS_GOAL_MINUTES &&
    value <= MAX_DAILY_FOCUS_GOAL_MINUTES
  ) {
    return value;
  }
  return null;
}

interface RoutinePreferencesCardProps {
  initialUser: UserResponseDTO | null;
}

interface RoutineFormValues extends Record<string, unknown> {
  dailyGoal: number | null;
  peakPeriod: PeakPeriod;
  disciplineStyle: DisciplineStyle;
  usageMode: UsageMode;
  primaryGoals: PrimaryGoal[];
  mainObstacle: MainObstacle;
}

function arePrimaryGoalsEqual(a: PrimaryGoal[], b: PrimaryGoal[]): boolean {
  return a.length === b.length && a.every((g) => b.includes(g));
}

const ROUTINE_FORM_COMPARATORS = {
  primaryGoals: arePrimaryGoalsEqual,
};

export function RoutinePreferencesCard({
  initialUser,
}: RoutinePreferencesCardProps) {
  const t = useTranslations("settings.routineCard");
  const updateUserPartial = useUserStore((s) => s.updateUserPartial);
  const resolvedUser = useResolvedUser(initialUser);

  const userId = resolvedUser?.id;
  const savedDailyGoal = normalizeDailyFocusGoal(
    resolvedUser?.dailyFocusGoalMinutes,
  );
  const savedPeakPeriod = resolveInitialPeakPeriod(resolvedUser?.peakPeriod);
  const savedDiscipline = resolveInitialDisciplineStyle(
    resolvedUser?.disciplineStyle,
  );
  const savedUsageMode = resolveInitialUsageMode(resolvedUser?.usageMode);
  const savedPrimaryGoals = useMemo(
    () => resolveInitialPrimaryGoals(resolvedUser?.primaryGoals),
    [resolvedUser?.primaryGoals],
  );
  const savedObstacle = resolveInitialMainObstacle(resolvedUser?.mainObstacle);

  const persisted = useMemo<RoutineFormValues>(
    () => ({
      dailyGoal: savedDailyGoal,
      peakPeriod: savedPeakPeriod,
      disciplineStyle: savedDiscipline,
      usageMode: savedUsageMode,
      primaryGoals: savedPrimaryGoals,
      mainObstacle: savedObstacle,
    }),
    [
      savedDailyGoal,
      savedPeakPeriod,
      savedDiscipline,
      savedUsageMode,
      savedPrimaryGoals,
      savedObstacle,
    ],
  );

  const {
    values,
    setField,
    markSaved,
    isDirty: hasChanges,
  } = useSyncedSettingsForm(persisted, {
    resetKey: userId,
    comparators: ROUTINE_FORM_COMPARATORS,
  });
  const {
    dailyGoal,
    peakPeriod,
    disciplineStyle,
    usageMode,
    primaryGoals,
    mainObstacle,
  } = values;
  const [customGoalDraft, setCustomGoalDraft] = useState<string>(
    dailyGoal !== null ? String(dailyGoal) : "",
  );
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setCustomGoalDraft(dailyGoal !== null ? String(dailyGoal) : "");
  }, [dailyGoal]);

  const parsedDraft = customGoalDraft.trim()
    ? Number(customGoalDraft.trim())
    : null;
  const isCustomGoalDraftInvalid =
    customGoalDraft.trim().length > 0 &&
    (parsedDraft === null ||
      !Number.isInteger(parsedDraft) ||
      parsedDraft < MIN_DAILY_FOCUS_GOAL_MINUTES ||
      parsedDraft > MAX_DAILY_FOCUS_GOAL_MINUTES);

  useRegisterSettingsDirty(
    "routine-preferences",
    hasChanges || isCustomGoalDraftInvalid,
  );

  const focusGoalOptions = useMemo(
    () =>
      DAILY_FOCUS_GOAL_OPTIONS.map((opt) => ({
        value: String(opt.id),
        icon: ONBOARDING_ICON_MAP[opt.iconName],
        title: t(`focusGoals.${opt.id}.label`),
        description: t(`focusGoals.${opt.id}.desc`),
      })),
    [t],
  );

  const peakPeriodOptions = useMemo(
    () =>
      PEAK_PERIOD_OPTIONS.map((opt) => ({
        value: opt.id,
        icon: ONBOARDING_ICON_MAP[opt.iconName],
        title: t(`peakPeriods.${opt.id}.label`),
        description: t(`peakPeriods.${opt.id}.desc`),
      })),
    [t],
  );

  const disciplineOptions = useMemo(
    () =>
      DISCIPLINE_STYLE_OPTIONS.map((opt) => ({
        value: opt.id,
        icon: ONBOARDING_ICON_MAP[opt.iconName],
        title: t(`disciplineStyles.${opt.id}.label`),
        description: t(`disciplineStyles.${opt.id}.desc`),
      })),
    [t],
  );

  const usageModeOptions = useMemo(
    () =>
      USAGE_MODES.map((opt) => ({
        value: opt.id,
        icon: ONBOARDING_ICON_MAP[opt.iconName],
        title: t(`usageModes.${opt.id}.label`),
        description: t(`usageModes.${opt.id}.desc`),
      })),
    [t],
  );

  const obstacleOptions = useMemo(
    () =>
      MAIN_OBSTACLE_OPTIONS.map((opt) => ({
        value: opt.id,
        icon: ONBOARDING_ICON_MAP[opt.iconName],
        title: t(`obstacles.${opt.id}.label`),
        description: t(`obstacles.${opt.id}.desc`),
      })),
    [t],
  );

  const isCustomDailyGoal =
    dailyGoal !== null && !PRESET_DAILY_GOAL_SET.has(dailyGoal);

  const handleCustomGoalInputChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, "").slice(0, 3);
    setCustomGoalDraft(cleaned);
    if (!cleaned) {
      setField("dailyGoal", null);
      return;
    }
    const parsed = Number.parseInt(cleaned, 10);
    if (
      Number.isInteger(parsed) &&
      parsed >= MIN_DAILY_FOCUS_GOAL_MINUTES &&
      parsed <= MAX_DAILY_FOCUS_GOAL_MINUTES
    ) {
      setField("dailyGoal", parsed);
    }
  };

  const handleToggleGoal = (goalId: PrimaryGoal) => {
    if (primaryGoals.includes(goalId) && primaryGoals.length === 1) {
      toast.info(t("minGoalsHint"));
      return;
    }
    if (primaryGoals.includes(goalId)) {
      setField(
        "primaryGoals",
        primaryGoals.filter((g) => g !== goalId),
      );
      return;
    }
    if (primaryGoals.length >= MAX_PRIMARY_GOALS) {
      setField("primaryGoals", [...primaryGoals.slice(1), goalId]);
      return;
    }
    setField("primaryGoals", [...primaryGoals, goalId]);
  };

  const handleSave = () => {
    if (isPending || !hasChanges || isCustomGoalDraftInvalid) return;
    const submitted: RoutineFormValues = {
      dailyGoal,
      peakPeriod,
      disciplineStyle,
      usageMode,
      primaryGoals: [...primaryGoals],
      mainObstacle,
    };

    const dailyGoalChanged = submitted.dailyGoal !== savedDailyGoal;
    const payload: UpdateUserDTO = {
      ...(dailyGoalChanged
        ? submitted.dailyGoal === null
          ? { clearDailyFocusGoal: true }
          : { dailyFocusGoalMinutes: submitted.dailyGoal }
        : {}),
      peakPeriod: submitted.peakPeriod,
      disciplineStyle: submitted.disciplineStyle,
      usageMode: submitted.usageMode,
      primaryGoals: submitted.primaryGoals,
      mainObstacle: submitted.mainObstacle,
    };

    startTransition(async () => {
      try {
        const res = await updateUserProfileAction(payload);
        if (!res.success) {
          toast.error(res.error || t("saveError"));
          return;
        }
        const resolvedDailyGoal =
          res.data && "dailyFocusGoalMinutes" in res.data
            ? normalizeDailyFocusGoal(res.data.dailyFocusGoalMinutes)
            : submitted.dailyGoal;

        markSaved(submitted, {
          dailyGoal: resolvedDailyGoal,
          peakPeriod: resolveInitialPeakPeriod(
            res.data?.peakPeriod ?? submitted.peakPeriod,
          ),
          disciplineStyle: resolveInitialDisciplineStyle(
            res.data?.disciplineStyle ?? submitted.disciplineStyle,
          ),
          usageMode: resolveInitialUsageMode(
            res.data?.usageMode ?? submitted.usageMode,
          ),
          primaryGoals: resolveInitialPrimaryGoals(
            res.data?.primaryGoals ?? submitted.primaryGoals,
          ),
          mainObstacle: resolveInitialMainObstacle(
            res.data?.mainObstacle ?? submitted.mainObstacle,
          ),
        });
        if (res.data) {
          updateUserPartial(res.data);
        } else {
          updateUserPartial({
            dailyFocusGoalMinutes: submitted.dailyGoal,
            peakPeriod: submitted.peakPeriod,
            disciplineStyle: submitted.disciplineStyle,
            usageMode: submitted.usageMode,
            primaryGoals: submitted.primaryGoals,
            mainObstacle: submitted.mainObstacle,
          });
        }
        toast.success(t("saveSuccess"));
      } catch {
        toast.error(t("saveError"));
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <SettingsOptionGrid
          variant="compact"
          labelId="routine-daily-focus-goal"
          title={t("dailyFocusGoalTitle")}
          description={t("dailyFocusGoalDesc")}
          selectedValue={dailyGoal !== null ? String(dailyGoal) : ""}
          options={focusGoalOptions}
          onSelect={(val) => setField("dailyGoal", Number(val))}
          disabled={isPending}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-neutral-700/80 dark:border-primary/20 bg-surface/40 px-3.5 py-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal
              size={14}
              aria-hidden="true"
              className="text-neutral-400 shrink-0"
            />
            <label
              htmlFor="routine-custom-daily-goal"
              className="text-xs font-semibold text-neutral-200"
            >
              {t("customGoalLabel")}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="routine-custom-daily-goal"
                type="text"
                inputMode="numeric"
                value={customGoalDraft}
                disabled={isPending}
                onChange={(e) => handleCustomGoalInputChange(e.target.value)}
                placeholder={t("customGoalPlaceholder")}
                aria-invalid={isCustomGoalDraftInvalid || undefined}
                className={cn(
                  "w-20 rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums text-neutral-100 bg-card dark:bg-primary-dark/30 transition-colors",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isCustomGoalDraftInvalid
                    ? "border-red-500/70"
                    : isCustomDailyGoal
                      ? "border-gold ring-1 ring-gold/60"
                      : "border-neutral-600 dark:border-primary/30",
                )}
              />
              <span className="text-tiny text-neutral-400">
                {t("customGoalUnit")}
              </span>
            </div>
            {isCustomDailyGoal && !isCustomGoalDraftInvalid && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/15 dark:bg-gold/15 text-gold-ink dark:text-gold border border-amber-500/30 dark:border-gold/30 tabular-nums">
                {t("customGoalActiveBadge", { minutes: dailyGoal })}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isPending}
            aria-pressed={dailyGoal === null}
            onClick={() => {
              setField("dailyGoal", null);
              setCustomGoalDraft("");
            }}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0",
              dailyGoal === null
                ? "bg-amber-500/15 dark:bg-primary-dark/60 border-gold text-gold-ink dark:text-gold ring-1 ring-gold"
                : "bg-surface/60 border-neutral-700 text-neutral-300 hover:text-neutral-100 hover:border-primary/40 dark:border-primary/20",
            )}
          >
            <XCircle size={13} aria-hidden="true" />
            <span>{t("noGoalOption")}</span>
          </button>
        </div>

        {isCustomGoalDraftInvalid && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            {t("customGoalRangeError", {
              min: MIN_DAILY_FOCUS_GOAL_MINUTES,
              max: MAX_DAILY_FOCUS_GOAL_MINUTES,
            })}
          </p>
        )}
      </div>

      <SettingsOptionGrid
        variant="compact"
        labelId="routine-peak-period"
        title={t("peakPeriodTitle")}
        description={t("peakPeriodDesc")}
        selectedValue={peakPeriod}
        options={peakPeriodOptions}
        onSelect={(val) => setField("peakPeriod", val)}
        disabled={isPending}
      />

      <SettingsOptionGrid
        variant="compact"
        labelId="routine-discipline-style"
        title={t("disciplineStyleTitle")}
        description={t("disciplineStyleDesc")}
        selectedValue={disciplineStyle}
        options={disciplineOptions}
        onSelect={(val) => setField("disciplineStyle", val)}
        disabled={isPending}
      />

      <SettingsOptionGrid
        variant="compact"
        labelId="routine-usage-mode"
        title={t("usageModeTitle")}
        description={t("usageModeDesc")}
        selectedValue={usageMode}
        options={usageModeOptions}
        onSelect={(val) => setField("usageMode", val)}
        disabled={isPending}
      />

      <fieldset className="flex flex-col gap-2.5 border-0 p-0 m-0 min-w-0">
        <legend className="text-body-s font-bold text-neutral-100 p-0 float-none w-full">
          {t("primaryGoalsTitle")}
        </legend>
        <p className="text-tiny text-neutral-400 -mt-1.5">
          {t("primaryGoalsDesc", { max: MAX_PRIMARY_GOALS })}
        </p>
        <div className="flex flex-wrap gap-2">
          {PRIMARY_GOAL_OPTIONS.map((opt) => {
            const Icon = ONBOARDING_ICON_MAP[opt.iconName];
            const isSelected = primaryGoals.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                disabled={isPending}
                onClick={() => handleToggleGoal(opt.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-60",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected
                    ? "bg-amber-500/[0.12] dark:bg-primary-dark/60 border-gold text-amber-800 dark:text-gold ring-1 ring-gold"
                    : "bg-surface/45 border-neutral-700 text-neutral-300 hover:border-primary/40 hover:text-neutral-100 dark:bg-surface/40 dark:border-primary/20",
                )}
              >
                {Icon && <Icon size={13} aria-hidden="true" />}
                <span>{t(`goals.${opt.id}`)}</span>
              </button>
            );
          })}
        </div>
        {primaryGoals.length >= MAX_PRIMARY_GOALS && (
          <p className="text-[11px] text-neutral-400">
            {t("maxGoalsReplaceHint", { max: MAX_PRIMARY_GOALS })}
          </p>
        )}
      </fieldset>

      <SettingsOptionGrid
        variant="compact"
        labelId="routine-main-obstacle"
        title={t("mainObstacleTitle")}
        description={t("mainObstacleDesc")}
        selectedValue={mainObstacle}
        options={obstacleOptions}
        onSelect={(val) => setField("mainObstacle", val)}
        disabled={isPending}
      />

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-neutral-700 dark:border-primary/20">
        <SettingsSaveButton
          type="button"
          onClick={handleSave}
          label={t("save")}
          savingLabel={t("saving")}
          isPending={isPending}
          disabled={!hasChanges || isCustomGoalDraftInvalid}
        />
      </div>
    </div>
  );
}
