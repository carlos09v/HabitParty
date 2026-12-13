"use client";

import { ArrowLeft, ArrowRight, Check, Loader2, Rocket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { completeFirstStepOnboardingAction } from "@/actions/ui";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_SECONDARY,
} from "@/components/ui/appActionStyles";
import {
  DEFAULT_STARTER_PACK_SELECTIONS,
  MAX_PRIMARY_GOALS,
  MAX_WORKSPACE_NAME_LENGTH,
  resolveInitialDailyFocusGoal,
  resolveInitialDisciplineStyle,
  resolveInitialMainObstacle,
  resolveInitialPeakPeriod,
  resolveInitialPrimaryGoals,
  resolveInitialUsageMode,
} from "@/constants/onboarding";
import { useThemeMode } from "@/hooks/useThemeMode";
import {
  useSoundPreferences,
  useSoundPreferencesStore,
} from "@/store/soundPreferencesStore";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import type {
  DailyFocusGoalMinutes,
  DisciplineStyle,
  MainObstacle,
  PeakPeriod,
  PrimaryGoal,
  StarterPackSelections,
  UsageMode,
} from "@/types/onboarding";
import type { ExperienceMode, ThemeId } from "@/types/ui";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils";
import { reconcileClientAccountUser } from "@/utils/clientAccountCleanup";
import { areTimeZonesEquivalent, detectBrowserTimeZone } from "@/utils/date";
import { ExperienceModeSelector } from "./ExperienceModeSelector";
import { OnboardingStepHeader } from "./OnboardingStepHeader";
import {
  ONBOARDING_CARD_DISABLED,
  ONBOARDING_CARD_IDLE,
  ONBOARDING_CARD_SELECTED,
  ONBOARDING_FOCUS_RING,
} from "./onboardingStyles";
import { ProfileContextStep } from "./ProfileContextStep";
import { RhythmAndThemeStep } from "./RhythmAndThemeStep";
import { StarterPackCard } from "./StarterPackCard";
import { UsageModeSelector } from "./UsageModeSelector";
import { WorkspaceSetupCard } from "./WorkspaceSetupCard";

type WizardStep = 1 | 2 | 3;
const WIZARD_STEPS: readonly WizardStep[] = [1, 2, 3] as const;

interface FirstStepWizardProps {
  initialUser?: UserResponseDTO | null;
}

export function FirstStepWizard({ initialUser = null }: FirstStepWizardProps) {
  const router = useRouter();
  const t = useTranslations("onboarding.wizard");
  const tUsage = useTranslations("onboarding.usageModes");

  // Estado elevado entre as 3 etapas para nunca perder escolhas em Back/Next
  const [currentStep, setCurrentStep] = useState<WizardStep>(1);
  const [maxVisitedStep, setMaxVisitedStep] = useState<WizardStep>(1);
  const [usageMode, setUsageMode] = useState<UsageMode>(() =>
    resolveInitialUsageMode(initialUser?.usageMode),
  );
  const [primaryGoals, setPrimaryGoals] = useState<PrimaryGoal[]>(() =>
    resolveInitialPrimaryGoals(initialUser?.primaryGoals),
  );
  const [mainObstacle, setMainObstacle] = useState<MainObstacle>(() =>
    resolveInitialMainObstacle(initialUser?.mainObstacle),
  );
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(() =>
    initialUser?.experienceMode === "GAMIFIED" ? "GAMIFIED" : "PRODUCTIVITY",
  );
  const [dailyFocusGoalMinutes, setDailyFocusGoalMinutes] =
    useState<DailyFocusGoalMinutes>(() =>
      resolveInitialDailyFocusGoal(initialUser?.dailyFocusGoalMinutes),
    );
  const [peakPeriod, setPeakPeriod] = useState<PeakPeriod>(() =>
    resolveInitialPeakPeriod(initialUser?.peakPeriod),
  );
  const [disciplineStyle, setDisciplineStyle] = useState<DisciplineStyle>(() =>
    resolveInitialDisciplineStyle(initialUser?.disciplineStyle),
  );

  const { theme: activeTheme, setTheme } = useThemeMode();
  const {
    uiSoundsEnabled,
    toggleUiSounds,
    setTimerSoundType,
    mounted: soundsMounted,
  } = useSoundPreferences();

  // `null` enquanto o usuário não editou manualmente o nome, permitindo
  // reagir tanto à troca de `usageMode` quanto à troca de idioma (PT <-> EN).
  const [customWorkspaceName, setCustomWorkspaceName] = useState<string | null>(
    null,
  );
  const workspaceName =
    customWorkspaceName ?? tUsage(`options.${usageMode}.defaultWorkspace`);

  const [startBlank, setStartBlank] = useState(false);
  const [starterPack, setStarterPack] = useState<StarterPackSelections>(
    DEFAULT_STARTER_PACK_SELECTIONS,
  );

  // Validação após interação (validate-input-after-interaction)
  const [step1Submitted, setStep1Submitted] = useState(false);
  const [workspaceTouched, setWorkspaceTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const stepHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const workspaceInputRef = useRef<HTMLInputElement | null>(null);

  // Garante isolamento de estado local caso o usuário chegue ao onboarding via OAuth
  // em um navegador que tinha outra conta anteriormente sem logout explícito.
  useEffect(() => {
    reconcileClientAccountUser(initialUser?.id);
  }, [initialUser?.id]);

  const transitionToStep = (nextStep: WizardStep) => {
    setCurrentStep(nextStep);
    setMaxVisitedStep((prev) => (nextStep > prev ? nextStep : prev));
    if (typeof window !== "undefined") {
      const prefersReducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
    requestAnimationFrame(() => {
      stepHeadingRef.current?.focus({ preventScroll: true });
    });
  };

  const handleToggleGoal = (goal: PrimaryGoal) => {
    setPrimaryGoals((prev) => {
      if (prev.includes(goal)) {
        return prev.filter((item) => item !== goal);
      }
      if (prev.length >= MAX_PRIMARY_GOALS) {
        return [...prev.slice(1), goal];
      }
      return [...prev, goal];
    });
  };

  const handleExperienceModeSelect = (nextMode: ExperienceMode) => {
    setExperienceMode(nextMode);
    const currentTimerSound =
      useSoundPreferencesStore.getState().timerSoundType;
    if (nextMode === "PRODUCTIVITY" && currentTimerSound === "arcade") {
      setTimerSoundType("zen");
    } else if (nextMode === "GAMIFIED" && currentTimerSound === "zen") {
      setTimerSoundType("arcade");
    }
  };

  // Carrega a engine Web Audio sob demanda apenas quando o usuário habilita sons
  const handleToggleUiSounds = () => {
    const willEnable = !useSoundPreferencesStore.getState().uiSoundsEnabled;
    toggleUiSounds();
    if (willEnable) {
      void import("@/utils/soundEffects").then(({ soundEffects }) => {
        soundEffects.playHabitSound();
      });
    }
  };

  const handleThemeSelect = (themeId: ThemeId) => {
    setTheme(themeId);
  };

  const handleWorkspaceNameChange = (value: string) => {
    setCustomWorkspaceName(value.slice(0, MAX_WORKSPACE_NAME_LENGTH));
  };

  const handleToggleStarterItem = (key: keyof StarterPackSelections) => {
    setStarterPack((prev) => {
      const nextValue = !prev[key];
      // Tarefas iniciais dependem das colunas do Starter Pack
      if (key === "createColumns" && !nextValue) {
        return { ...prev, createColumns: false, createTasks: false };
      }
      if (key === "createTasks" && nextValue && !prev.createColumns) {
        return { ...prev, createColumns: true, createTasks: true };
      }
      return {
        ...prev,
        [key]: nextValue,
      };
    });
  };

  const goalsError =
    step1Submitted && primaryGoals.length === 0
      ? t("validation.selectAtLeastOneGoal")
      : null;

  const trimmedWorkspaceName = workspaceName.trim();
  const workspaceError =
    (workspaceTouched || submitAttempted) && trimmedWorkspaceName.length === 0
      ? t("validation.workspaceRequired")
      : null;

  const goToStep = (nextStep: WizardStep) => {
    if (nextStep > 1 && primaryGoals.length === 0) {
      setStep1Submitted(true);
      transitionToStep(1);
      return;
    }
    transitionToStep(nextStep);
  };

  const handleNext = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (currentStep === 1) {
      if (primaryGoals.length === 0) {
        setStep1Submitted(true);
        return;
      }
      transitionToStep(2);
      return;
    }
    if (currentStep === 2) {
      transitionToStep(3);
    }
  };

  const handleBack = () => {
    if (currentStep === 2) transitionToStep(1);
    if (currentStep === 3) transitionToStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || currentStep !== 3) return;

    setSubmitAttempted(true);
    if (trimmedWorkspaceName.length === 0) {
      workspaceInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const clientTimeZone = detectBrowserTimeZone();
      const shouldSyncTimeZone = Boolean(
        clientTimeZone &&
          !initialUser?.timezoneUpdatedAt &&
          !areTimeZonesEquivalent(initialUser?.timezone, clientTimeZone),
      );
      const latestTheme = (useUIStore.getState().theme ||
        activeTheme) as ThemeId;
      const latestSoundState = useSoundPreferencesStore.getState();
      const hasAnyStarterItem = Object.values(starterPack).some(Boolean);
      const effectiveStartBlank = startBlank || !hasAnyStarterItem;

      const result = await completeFirstStepOnboardingAction({
        workspaceName: trimmedWorkspaceName,
        usageMode,
        experienceMode,
        theme: latestTheme,
        primaryGoals,
        mainObstacle,
        dailyFocusGoalMinutes,
        peakPeriod,
        disciplineStyle,
        startBlank: effectiveStartBlank,
        starterPack,
        clientTimeZone,
        shouldSyncTimeZone,
        uiSoundsEnabled: latestSoundState.uiSoundsEnabled,
        timerSoundType: latestSoundState.timerSoundType,
      });

      if (!result?.success || !result.data?.id) {
        toast.error((!result?.success && result?.error) || t("errorToast"));
        setIsSubmitting(false);
        return;
      }

      const createdWorkspace = result.data;

      useUIStore.setState({
        experienceMode,
      });

      const userStore = useUserStore.getState();
      if (
        userStore.user &&
        (!initialUser?.id || userStore.user.id === initialUser.id)
      ) {
        userStore.updateUserPartial({
          experienceMode,
          theme: latestTheme,
          usageMode,
          primaryGoals,
          mainObstacle,
          dailyFocusGoalMinutes,
          peakPeriod,
          disciplineStyle,
          ...(shouldSyncTimeZone && clientTimeZone
            ? { timezone: clientTimeZone }
            : {}),
          ...(userStore.user.focusPreferences
            ? {
                focusPreferences: {
                  ...userStore.user.focusPreferences,
                  uiSoundsEnabled: latestSoundState.uiSoundsEnabled,
                  timerSoundType: latestSoundState.timerSoundType,
                },
              }
            : {}),
        });
      }

      useWorkspaceStore.setState({
        workspaces: [createdWorkspace],
        activeWorkspaceId: createdWorkspace.id ?? null,
      });

      toast.success(
        t("successToast", {
          name: createdWorkspace.name || trimmedWorkspaceName,
        }),
      );
      if (result.starterPackPartialWarning) {
        toast.warning(t("partialWarningToast"));
      }
      router.replace("/dashboard");
    } catch {
      toast.error(t("errorToast"));
      setIsSubmitting(false);
    }
  };

  const isGamified = experienceMode === "GAMIFIED";

  return (
    <section className="w-full max-w-5xl mx-auto flex flex-col gap-5 py-2 sm:py-4">
      {/* Cabeçalho editorial + Progresso acessível */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4">
          <div className="flex flex-col gap-1.5 min-w-0">
            <h1 className="display-heading text-2xl sm:text-headline-s font-bold text-neutral-50 leading-tight">
              {t("title")}
            </h1>
            <p className="editorial-prose text-body-s text-neutral-300 max-w-2xl text-pretty">
              {t("subtitle")}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-neutral-300 tabular-nums shrink-0">
            {t("stepCounter", { current: currentStep, total: 3 })}
          </span>
        </div>

        {/* Indicador acessível de progresso (nav + aria-current="step") */}
        <nav aria-label={t("stepsNavLabel")} className="mt-1">
          <ol className="grid grid-cols-3 gap-2 sm:gap-3">
            {WIZARD_STEPS.map((stepNum) => {
              const isActive = currentStep === stepNum;
              const isCompleted = stepNum < currentStep;
              const isVisited = stepNum <= maxVisitedStep;
              const canJump = isVisited && !isActive;

              return (
                <li key={stepNum}>
                  <button
                    type="button"
                    disabled={!isVisited}
                    onClick={() => canJump && goToStep(stepNum)}
                    aria-current={isActive ? "step" : undefined}
                    className={cn(
                      "w-full min-h-[48px] px-3 py-2 rounded-xl border flex items-center gap-2 text-left transition-colors",
                      ONBOARDING_FOCUS_RING,
                      isActive
                        ? cn(ONBOARDING_CARD_SELECTED, "text-neutral-50")
                        : isCompleted
                          ? "bg-success-500/10 border-success-500/35 text-neutral-100 cursor-pointer hover:bg-success-500/15"
                          : isVisited
                            ? cn(
                                ONBOARDING_CARD_IDLE,
                                "text-neutral-100 cursor-pointer",
                              )
                            : cn(
                                ONBOARDING_CARD_DISABLED,
                                "text-neutral-400 cursor-not-allowed",
                              ),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex items-center justify-center w-6 h-6 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0",
                        isActive
                          ? "bg-primary text-on-primary"
                          : isCompleted
                            ? "bg-success-500/15 text-success-400 border border-success-500/35"
                            : "bg-surface text-neutral-400 border border-neutral-700/80 dark:border-white/12",
                      )}
                    >
                      {isCompleted ? <Check size={13} /> : stepNum}
                    </span>
                    <span className="text-xs font-bold truncate">
                      {t(`steps.${stepNum}.shortLabel`)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>

      {/* Formulário ativo apenas com a etapa corrente no DOM */}
      <form onSubmit={handleSubmit} noValidate>
        <div className="app-card rounded-2xl p-4 sm:p-6 flex flex-col gap-5">
          {currentStep === 1 && (
            <div className="flex flex-col gap-5">
              <OnboardingStepHeader
                step={1}
                title={t("steps.1.heading")}
                headingRef={stepHeadingRef}
              />
              <UsageModeSelector
                selectedMode={usageMode}
                onSelect={setUsageMode}
              />
              <ProfileContextStep
                primaryGoals={primaryGoals}
                onToggleGoal={handleToggleGoal}
                mainObstacle={mainObstacle}
                onSelectObstacle={setMainObstacle}
                goalsError={goalsError}
              />
            </div>
          )}

          {currentStep === 2 && (
            <div className="flex flex-col gap-5">
              <OnboardingStepHeader
                step={2}
                title={t("steps.2.heading")}
                headingRef={stepHeadingRef}
              />
              <ExperienceModeSelector
                selectedMode={experienceMode}
                onSelect={handleExperienceModeSelect}
              />
              <RhythmAndThemeStep
                experienceMode={experienceMode}
                dailyFocusGoalMinutes={dailyFocusGoalMinutes}
                onSelectFocusGoal={setDailyFocusGoalMinutes}
                peakPeriod={peakPeriod}
                onSelectPeakPeriod={setPeakPeriod}
                disciplineStyle={disciplineStyle}
                onSelectDiscipline={setDisciplineStyle}
                selectedTheme={activeTheme as ThemeId}
                onSelectTheme={handleThemeSelect}
                uiSoundsEnabled={uiSoundsEnabled}
                soundsMounted={soundsMounted}
                onToggleUiSounds={handleToggleUiSounds}
              />
            </div>
          )}

          {currentStep === 3 && (
            <div className="flex flex-col gap-5">
              <OnboardingStepHeader
                step={3}
                title={t("steps.3.heading")}
                headingRef={stepHeadingRef}
              />
              <WorkspaceSetupCard
                inputRef={workspaceInputRef}
                workspaceName={workspaceName}
                onChangeName={handleWorkspaceNameChange}
                onBlurName={() => setWorkspaceTouched(true)}
                usageMode={usageMode}
                errorMessage={workspaceError}
              />
              <StarterPackCard
                usageMode={usageMode}
                primaryGoals={primaryGoals}
                mainObstacle={mainObstacle}
                experienceMode={experienceMode}
                dailyFocusGoalMinutes={dailyFocusGoalMinutes}
                peakPeriod={peakPeriod}
                disciplineStyle={disciplineStyle}
                startBlank={startBlank}
                onChangeStartBlank={setStartBlank}
                selections={starterPack}
                onToggleSelection={handleToggleStarterItem}
              />
            </div>
          )}

          {/* Barra de ações Back / Next / Submit com alvo mínimo 48px */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-neutral-700/70 dark:border-white/10">
            <p className="text-xs text-neutral-300 order-2 sm:order-1">
              {t("footerNote")}
            </p>

            <div className="flex items-center justify-end gap-2.5 order-1 sm:order-2">
              {currentStep > 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={isSubmitting}
                  className={cn(
                    APP_ACTION_SECONDARY,
                    "justify-center px-4 min-h-[48px] rounded-xl",
                  )}
                >
                  <ArrowLeft size={15} aria-hidden="true" />
                  <span>{t("actions.back")}</span>
                </button>
              )}

              {currentStep < 3 ? (
                <button
                  key="wizard-next-btn"
                  type="button"
                  onClick={handleNext}
                  className={cn(
                    APP_ACTION_PRIMARY,
                    "justify-center px-5 min-h-[48px] rounded-xl text-sm",
                  )}
                >
                  <span>{t("actions.next")}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              ) : (
                <button
                  key="wizard-submit-btn"
                  type="submit"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className={cn(
                    APP_ACTION_PRIMARY,
                    "justify-center px-6 min-h-[48px] rounded-xl text-sm",
                  )}
                >
                  {isSubmitting ? (
                    <Loader2
                      size={16}
                      aria-hidden="true"
                      className="motion-safe:animate-spin text-on-gold shrink-0"
                    />
                  ) : (
                    <Rocket
                      size={16}
                      aria-hidden="true"
                      className="text-on-gold shrink-0"
                    />
                  )}
                  <span>
                    {isSubmitting
                      ? t("actions.submitting")
                      : isGamified
                        ? t("actions.submitGamified")
                        : t("actions.submitProductivity")}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}
