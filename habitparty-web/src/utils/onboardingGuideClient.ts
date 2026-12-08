"use client";

import type { ActionState } from "@/actions/types";
import { updateOnboardingGuideAction } from "@/actions/userActions";
import { useUserStore } from "@/store/userStore";
import type {
  OnboardingGuideState,
  OnboardingGuideStep,
  UpdateOnboardingGuideDTO,
  UserResponseDTO,
} from "@/types/user";

export const REQUIRED_ONBOARDING_GUIDE_STEPS: readonly OnboardingGuideStep[] = [
  "COMPLETE_FIRST_TASK",
  "COMPLETE_FIRST_FOCUS",
  "CREATE_FIRST_REWARD",
  "EXPLORE_KANBAN",
] as const;

const REQUIRED_STEP_SET = new Set<string>(REQUIRED_ONBOARDING_GUIDE_STEPS);
const pendingStepKeys = new Set<string>();

let guideMutationQueue: Promise<unknown> = Promise.resolve();
let latestGuideMutationSeq = 0;
let inFlightGuideMutations = 0;

/**
 * Indica se há mutação do guia "Primeiros Passos" em voo, evitando que um payload RSC
 * de uma requisição anterior sobrescreva atualizações otimistas mais recentes no StoreInitializer.
 */
export function hasInFlightOnboardingGuideMutation(): boolean {
  return inFlightGuideMutations > 0;
}

export function countCompletedOnboardingGuideSteps(
  guide: OnboardingGuideState | null | undefined,
): number {
  if (!guide?.completedSteps?.length) return 0;
  const uniqueValid = new Set<string>();
  for (const step of guide.completedSteps) {
    if (REQUIRED_STEP_SET.has(step)) {
      uniqueValid.add(step);
    }
  }
  return uniqueValid.size;
}

export function isOnboardingGuideComplete(
  guide: OnboardingGuideState | null | undefined,
): boolean {
  if (!guide) return false;
  if (guide.completedAt) return true;
  return (
    countCompletedOnboardingGuideSteps(guide) >=
    REQUIRED_ONBOARDING_GUIDE_STEPS.length
  );
}

function buildOptimisticOnboardingGuide(
  current: OnboardingGuideState,
  payload: UpdateOnboardingGuideDTO,
): OnboardingGuideState {
  const nowIso = new Date().toISOString();
  if (payload.reset === true) {
    return {
      dismissed: false,
      collapsed: false,
      completedSteps: [],
      completedAt: null,
      resetAt: nowIso,
    };
  }

  const nextStepSet = new Set<OnboardingGuideStep>(
    (current.completedSteps ?? []).filter((step): step is OnboardingGuideStep =>
      REQUIRED_STEP_SET.has(step),
    ),
  );
  if (payload.completeStep) {
    nextStepSet.add(payload.completeStep);
  }
  const nextSteps = REQUIRED_ONBOARDING_GUIDE_STEPS.filter((candidate) =>
    nextStepSet.has(candidate),
  );

  const resolvedDismissed =
    payload.dismissed !== undefined && payload.dismissed !== null
      ? payload.dismissed
      : Boolean(current.dismissed);
  const resolvedCollapsed =
    payload.collapsed !== undefined && payload.collapsed !== null
      ? payload.collapsed
      : Boolean(current.collapsed);
  const resolvedCompletedAt =
    current.completedAt ??
    (nextSteps.length >= REQUIRED_ONBOARDING_GUIDE_STEPS.length
      ? nowIso
      : null);
  const resolvedResetAt =
    current.dismissed &&
    !resolvedDismissed &&
    nextSteps.length === 0 &&
    !current.resetAt
      ? nowIso
      : (current.resetAt ?? null);

  return {
    dismissed: resolvedDismissed,
    collapsed: resolvedCollapsed,
    completedSteps: nextSteps,
    completedAt: resolvedCompletedAt,
    resetAt: resolvedResetAt,
  };
}

/**
 * Executa qualquer mutação do guia "Primeiros Passos" em fila serializada por sessão,
 * evitando colisões otimistas (`@Version`) em `user_preferences` e sobrescritas fora de ordem.
 */
export function patchOnboardingGuide(
  payload: UpdateOnboardingGuideDTO,
  options?: { optimistic?: boolean },
): Promise<ActionState<UserResponseDTO>> {
  const optimistic = options?.optimistic !== false;
  const user = useUserStore.getState().user;
  const userId = user?.id;
  const previousGuide = user?.onboardingGuide ?? null;

  const seq = ++latestGuideMutationSeq;
  inFlightGuideMutations += 1;

  if (optimistic && userId && previousGuide) {
    useUserStore.getState().updateUserPartial({
      onboardingGuide: buildOptimisticOnboardingGuide(previousGuide, payload),
    });
  }

  const run = async (): Promise<ActionState<UserResponseDTO>> => {
    try {
      const res = await updateOnboardingGuideAction(payload);
      const currentUser = useUserStore.getState().user;
      const isCurrentUser =
        Boolean(currentUser?.id) && (!userId || currentUser?.id === userId);

      if (res.success) {
        if (
          res.data?.onboardingGuide &&
          isCurrentUser &&
          seq === latestGuideMutationSeq
        ) {
          useUserStore.getState().updateUserPartial({
            onboardingGuide: res.data.onboardingGuide,
          });
        }
        return res;
      }

      if (
        optimistic &&
        previousGuide &&
        isCurrentUser &&
        seq === latestGuideMutationSeq
      ) {
        useUserStore.getState().updateUserPartial({
          onboardingGuide: previousGuide,
        });
      }
      return res;
    } catch {
      const currentUser = useUserStore.getState().user;
      const isCurrentUser =
        Boolean(currentUser?.id) && (!userId || currentUser?.id === userId);
      if (
        optimistic &&
        previousGuide &&
        isCurrentUser &&
        seq === latestGuideMutationSeq
      ) {
        useUserStore.getState().updateUserPartial({
          onboardingGuide: previousGuide,
        });
      }
      return {
        success: false,
        error: "",
      };
    } finally {
      inFlightGuideMutations = Math.max(0, inFlightGuideMutations - 1);
    }
  };

  const chained = guideMutationQueue.then(run, run);
  guideMutationQueue = chained.then(
    () => undefined,
    () => undefined,
  );
  return chained;
}

/**
 * Marca de forma idempotente e serializada um passo do guia "Primeiros Passos" quando pendente.
 * Aplica atualização otimista na store local e persiste via `PATCH /users/me/onboarding-guide`.
 */
export function markOnboardingGuideStepIfPending(
  step: OnboardingGuideStep,
): void {
  const user = useUserStore.getState().user;
  const userId = user?.id;
  const guide = user?.onboardingGuide;
  if (!userId || !guide) return;
  if (guide.dismissed || isOnboardingGuideComplete(guide)) return;

  const currentSteps = guide.completedSteps ?? [];
  if (currentSteps.includes(step)) return;

  const flightKey = `${userId}:${step}`;
  if (pendingStepKeys.has(flightKey)) return;
  pendingStepKeys.add(flightKey);

  void patchOnboardingGuide(
    { completeStep: step },
    { optimistic: true },
  ).finally(() => {
    pendingStepKeys.delete(flightKey);
  });
}
