"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  invalidateFocusDomainTags,
  invalidateRewardDomainTags,
  invalidateShowcaseDomainTags,
  invalidateTaskDomainTags,
} from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import type { WorkspaceResponseDTO } from "@/actions/workspaceActions";
import { ONBOARDING_PENDING_COOKIE_NAME } from "@/api/jwtUtils";
import { actionApi } from "@/api/server";
import {
  buildStarterPackPlan,
  MAX_WORKSPACE_NAME_LENGTH,
} from "@/constants/onboarding";
import { isValidThemeId } from "@/constants/themes";
import {
  type AppLocale,
  isValidLocale,
  LOCALE_COOKIE_NAME,
} from "@/i18n/config";
import type { FirstStepCompletionPayload } from "@/types/onboarding";
import type { UserResponseDTO } from "@/types/user";
import {
  getOffsetDateString,
  getTodayDateString,
  isValidIanaTimeZone,
  TIMEZONE_COOKIE,
} from "@/utils/date";
import {
  PREFERENCE_COOKIE_OPTIONS,
  writeThemePreferenceCookies,
  writeUiStylePreferenceCookie,
} from "@/utils/themeCookies";

/**
 * Persiste o idioma escolhido.
 *
 * Não chama `revalidatePath` nem exige `router.refresh()` no cliente:
 * setar um cookie dentro de uma Server Action já faz o Next re-renderizar a
 * rota atual (layouts + página) e devolver a nova árvore RSC na MESMA resposta,
 * além de invalidar o Router Cache das demais rotas. Assim a troca de idioma
 * custa uma única ida e volta ao servidor.
 */
export async function setLocaleCookie(locale: AppLocale) {
  const validLocale: AppLocale = isValidLocale(locale) ? locale : "en";
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, validLocale, PREFERENCE_COOKIE_OPTIONS);
}

export type CompleteFirstStepResult = ActionState<WorkspaceResponseDTO> & {
  starterPackPartialWarning?: boolean;
};

/**
 * Conclui o onboarding inicial com consistência transacional e invalidação única de cache:
 * - Valida o nome do ambiente antes de persistir qualquer mutação;
 * - Salva primeiro o perfil de onboarding (`PUT /users`) e em seguida cria o primeiro ambiente (`POST /workspaces`),
 *   evitando colisão otimista em `user_stats` e falha silenciosa de preferências;
 * - Persiste os cookies padronizados do app e encerra a flag de onboarding pendente;
 * - Cria colunas e recompensas sequencialmente (preservando `orderIndex`), vincula a atividade de foco às listas criadas
 *   e semeia tarefas em ordem determinística por coluna (com prazo D+1 para Afazer Hardcore no Dia 1).
 */
export async function completeFirstStepOnboardingAction(
  payload: FirstStepCompletionPayload,
): Promise<CompleteFirstStepResult> {
  const workspaceName = payload.workspaceName
    .trim()
    .slice(0, MAX_WORKSPACE_NAME_LENGTH);

  if (workspaceName.length === 0) {
    const tWorkspace = await getTranslations("onboarding.workspaceActions");
    return {
      success: false,
      error: tWorkspace("createError"),
    };
  }

  const shouldSyncFocusSounds =
    payload.uiSoundsEnabled !== undefined ||
    payload.timerSoundType !== undefined;
  const timezoneToSync =
    payload.shouldSyncTimeZone && isValidIanaTimeZone(payload.clientTimeZone)
      ? payload.clientTimeZone
      : undefined;

  const [tWorkspace, tPresets, userApiRes, cookieStore] = await Promise.all([
    getTranslations("onboarding.workspaceActions"),
    !payload.startBlank
      ? getTranslations("onboarding.starterPack.presets")
      : Promise.resolve(null),
    actionApi.PUT("/users", {
      body: {
        experienceMode: payload.experienceMode,
        usageMode: payload.usageMode,
        ...(isValidThemeId(payload.theme) ? { theme: payload.theme } : {}),
        ...(timezoneToSync ? { timezone: timezoneToSync } : {}),
        primaryGoals: payload.primaryGoals,
        mainObstacle: payload.mainObstacle,
        dailyFocusGoalMinutes: payload.dailyFocusGoalMinutes,
        peakPeriod: payload.peakPeriod,
        disciplineStyle: payload.disciplineStyle,
      },
    }),
    cookies(),
    shouldSyncFocusSounds
      ? actionApi
          .PATCH("/users/me/focus-preferences", {
            body: {
              ...(payload.uiSoundsEnabled !== undefined
                ? { uiSoundsEnabled: payload.uiSoundsEnabled }
                : {}),
              ...(payload.timerSoundType
                ? { timerSoundType: payload.timerSoundType }
                : {}),
            },
          })
          .catch((err) => {
            unstable_rethrow(err);
            console.error("[UIAction:OnboardingFocusSounds]", err);
            return null;
          })
      : Promise.resolve(null),
  ]);

  const { data: updatedUserData, error: userUpdateError } = userApiRes;
  if (userUpdateError || !updatedUserData) {
    return {
      success: false,
      error: getErrorMessage(userUpdateError, tWorkspace("profileSaveError")),
    };
  }

  const updatedUser = updatedUserData as UserResponseDTO;
  if (isValidIanaTimeZone(updatedUser.timezone)) {
    cookieStore.set(
      TIMEZONE_COOKIE,
      updatedUser.timezone,
      PREFERENCE_COOKIE_OPTIONS,
    );
  }

  const workspaceApiRes = await actionApi.POST("/workspaces", {
    body: { name: workspaceName },
  });

  if (workspaceApiRes.error || !workspaceApiRes.data?.id) {
    updateTag("user");
    invalidateShowcaseDomainTags(false);
    return {
      success: false,
      error: getErrorMessage(workspaceApiRes.error, tWorkspace("createError")),
    };
  }

  const createdWorkspace = workspaceApiRes.data as WorkspaceResponseDTO;
  const workspaceId = createdWorkspace.id as string;

  cookieStore.set("activeWorkspaceId", workspaceId, PREFERENCE_COOKIE_OPTIONS);
  cookieStore.delete(ONBOARDING_PENDING_COOKIE_NAME);

  const candidateTheme = updatedUser.theme ?? payload.theme;
  writeThemePreferenceCookies(cookieStore, candidateTheme, {
    isPremium: Boolean(updatedUser.isPremium),
  });
  writeUiStylePreferenceCookie(cookieStore, updatedUser.uiStyle);

  let starterPackPartialWarning = false;
  let didSeedFocus = false;
  let didSeedRewards = false;

  if (!payload.startBlank && tPresets) {
    try {
      const plan = buildStarterPackPlan({
        usageMode: payload.usageMode,
        primaryGoals: payload.primaryGoals,
        mainObstacle: payload.mainObstacle,
        dailyFocusGoalMinutes: payload.dailyFocusGoalMinutes,
        peakPeriod: payload.peakPeriod,
        disciplineStyle: payload.disciplineStyle,
      });

      const createColumnsSequentially = async (): Promise<
        Array<string | undefined>
      > => {
        if (!payload.starterPack.createColumns) return [];
        const idsByIndex = new Array<string | undefined>(plan.columns.length);
        for (let idx = 0; idx < plan.columns.length; idx++) {
          const col = plan.columns[idx];
          try {
            const colRes = await actionApi.POST("/board_columns", {
              body: {
                workspaceId,
                name: tPresets(`columns.${col.key}`),
                icon: col.icon,
              },
            });
            if (colRes.error || !colRes.data?.id) {
              starterPackPartialWarning = true;
            } else {
              idsByIndex[idx] = colRes.data.id;
            }
          } catch (err) {
            unstable_rethrow(err);
            starterPackPartialWarning = true;
          }
        }
        return idsByIndex;
      };

      const createRewardsSequentially = async (): Promise<void> => {
        if (!payload.starterPack.createRewards) return;
        didSeedRewards = true;
        for (const rewardPreset of plan.rewards) {
          const rewardRes = await actionApi.POST("/rewards", {
            body: {
              name: tPresets(`rewards.${rewardPreset.key}`),
              icon: rewardPreset.icon,
              price: rewardPreset.price,
              category: rewardPreset.category,
              type: rewardPreset.type,
              baseDurationMinutes: rewardPreset.baseDurationMinutes,
            },
          });
          if (rewardRes.error) {
            starterPackPartialWarning = true;
          }
        }
      };

      const [createdColumnIds] = await Promise.all([
        createColumnsSequentially(),
        createRewardsSequentially().catch((err) => {
          unstable_rethrow(err);
          starterPackPartialWarning = true;
        }),
      ]);

      const validColumnIds = createdColumnIds.filter((id): id is string =>
        Boolean(id),
      );
      const firstValidColumnId = validColumnIds[0];

      const stageTwoPromises: Promise<void>[] = [];

      if (payload.starterPack.createFocusActivity) {
        didSeedFocus = true;
        stageTwoPromises.push(
          actionApi
            .POST("/focus-activities", {
              body: {
                name: tPresets(`focus.${plan.focusActivity.key}`),
                icon: plan.focusActivity.icon,
                recordType: plan.focusActivity.recordType,
                targetTimeMinutes: plan.focusActivity.targetTimeMinutes,
                ...(validColumnIds.length > 0
                  ? { linkedColumnIds: validColumnIds }
                  : {}),
              },
            })
            .then((res) => {
              if (res.error) {
                starterPackPartialWarning = true;
              }
            })
            .catch((err) => {
              unstable_rethrow(err);
              starterPackPartialWarning = true;
            }),
        );
      }

      if (payload.starterPack.createTasks && firstValidColumnId) {
        const now = new Date();
        const effectiveTimeZone =
          updatedUser.timezone || payload.clientTimeZone;
        const accountTodayIso = getTodayDateString(now, effectiveTimeZone);
        const hardcoreDueDateIso = getOffsetDateString(
          1,
          now,
          effectiveTimeZone,
        );

        // Agrupa tarefas por coluna para paralelizar entre colunas mantendo `orderIndex` sequencial dentro de cada coluna
        const tasksByColumn = new Map<string, typeof plan.tasks>();
        for (const taskPreset of plan.tasks) {
          const targetColId =
            createdColumnIds[taskPreset.columnIndex] ?? firstValidColumnId;
          const bucket = tasksByColumn.get(targetColId);
          if (bucket) {
            bucket.push(taskPreset);
          } else {
            tasksByColumn.set(targetColId, [taskPreset]);
          }
        }

        for (const [targetColId, columnTasks] of tasksByColumn.entries()) {
          stageTwoPromises.push(
            (async () => {
              for (const taskPreset of columnTasks) {
                const isHardcore = Boolean(
                  taskPreset.isHardcoreIfStrict &&
                    payload.disciplineStyle === "strict",
                );
                const taskRes = await actionApi.POST(
                  "/tasks/column/{boardColumnId}",
                  {
                    params: { path: { boardColumnId: targetColId } },
                    body: {
                      name: tPresets(`tasks.${taskPreset.key}`),
                      ...(taskPreset.descriptionKey
                        ? {
                            description: tPresets(
                              `taskDescriptions.${taskPreset.descriptionKey}`,
                            ),
                          }
                        : {}),
                      ...(taskPreset.priority
                        ? { priority: taskPreset.priority }
                        : {}),
                      taskType: taskPreset.taskType,
                      difficulty: taskPreset.difficulty,
                      isHardcoreModeEnabled: isHardcore,
                      ...(taskPreset.taskType === "HABIT"
                        ? {
                            habitType: "POSITIVE" as const,
                            resetCounter: "DAILY" as const,
                            importanceType:
                              taskPreset.importanceType ?? "NORMAL",
                          }
                        : {}),
                      ...(taskPreset.taskType === "DAILY"
                        ? {
                            startDate: accountTodayIso,
                            repeatType: "DAILY" as const,
                            repeatEvery: 1,
                          }
                        : {}),
                      ...(taskPreset.taskType === "TODO"
                        ? {
                            dueDate: isHardcore
                              ? hardcoreDueDateIso
                              : accountTodayIso,
                          }
                        : {}),
                    },
                  },
                );
                if (taskRes.error) {
                  starterPackPartialWarning = true;
                }
              }
            })().catch((err) => {
              unstable_rethrow(err);
              starterPackPartialWarning = true;
            }),
          );
        }
      }

      if (stageTwoPromises.length > 0) {
        await Promise.all(stageTwoPromises);
      }
    } catch (err) {
      unstable_rethrow(err);
      console.error("[UIAction:StarterPack]", err);
      starterPackPartialWarning = true;
    }
  }

  // Invalidação única agrupada por domínio após concluir todas as criações
  updateTag("workspaces");
  invalidateTaskDomainTags({ includeColumnSummaries: true });
  updateTag("user");
  invalidateShowcaseDomainTags(false);
  if (didSeedFocus) {
    invalidateFocusDomainTags({ activities: true });
  }
  if (didSeedRewards) {
    invalidateRewardDomainTags();
  }

  return {
    success: true,
    data: createdWorkspace,
    starterPackPartialWarning,
  };
}
