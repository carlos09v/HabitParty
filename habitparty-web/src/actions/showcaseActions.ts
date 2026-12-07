"use server";

import { revalidateTag } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { invalidateShowcaseDomainTags } from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { actionApi } from "@/api/server";
import { getUnseenAchievements } from "@/services/showcaseService";
import type {
  AchievementItemResponseDTO,
  ProfileHighlightResponseDTO,
  UpdateProfileHighlightsRequestDTO,
  UpdateShowcaseProfileRequestDTO,
} from "@/types/showcase";
import type { UserResponseDTO } from "@/types/user";

/**
 * Atualiza os 4 slots de destaque da vitrine do usuário.
 */
export async function updateMyHighlightsAction(
  payload: UpdateProfileHighlightsRequestDTO,
): Promise<ActionState<ProfileHighlightResponseDTO[]>> {
  const t = await getTranslations("showcase.actions");
  try {
    const { data, error } = await actionApi.PUT("/showcase/highlights", {
      body: payload,
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateHighlightsError")),
      };
    }

    invalidateShowcaseDomainTags(false);
    return {
      success: true,
      data: data as ProfileHighlightResponseDTO[],
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[ShowcaseAction:UpdateHighlights]", err);
    return {
      success: false,
      error: t("networkError"),
    };
  }
}

/**
 * Atualiza a Bio e/ou Moldura de Avatar da vitrine do usuário.
 */
export async function updateShowcaseProfileAction(
  payload: UpdateShowcaseProfileRequestDTO,
): Promise<ActionState<UserResponseDTO>> {
  const t = await getTranslations("showcase.actions");
  try {
    const { data, error } = await actionApi.PATCH("/showcase/profile", {
      body: payload,
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateProfileError")),
      };
    }

    invalidateShowcaseDomainTags(true, true);
    return {
      success: true,
      data: data as unknown as UserResponseDTO,
    };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[ShowcaseAction:UpdateProfile]", err);
    return {
      success: false,
      error: t("networkError"),
    };
  }
}

/**
 * Busca conquistas desbloqueadas e ainda não visualizadas (chamado em Client Components).
 */
export async function fetchUnseenAchievementsAction(): Promise<
  ActionState<AchievementItemResponseDTO[]>
> {
  const data = await getUnseenAchievements();
  return { success: true, data };
}

/**
 * Marca todas as conquistas recém-desbloqueadas como vistas no servidor e agenda
 * revalidação em segundo plano do cache da vitrine (sem forçar double-SSR imediato).
 */
export async function markAchievementsSeenAction(): Promise<ActionState<void>> {
  const t = await getTranslations("showcase.actions");
  try {
    const { error } = await actionApi.POST("/showcase/achievements/seen");
    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("markSeenError")),
      };
    }
    revalidateTag("showcase", "max");
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    return { success: false, error: t("networkError") };
  }
}

/**
 * Marca todos os artefatos recém-desbloqueados como vistos no servidor e agenda
 * revalidação em segundo plano do cache da vitrine (sem forçar double-SSR imediato).
 */
export async function markArtifactsSeenAction(): Promise<ActionState<void>> {
  const t = await getTranslations("showcase.actions");
  try {
    const { error } = await actionApi.POST("/showcase/artifacts/seen");
    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("markSeenError")),
      };
    }
    revalidateTag("showcase", "max");
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    return { success: false, error: t("networkError") };
  }
}
