"use server";

import { updateTag } from "next/cache";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  invalidateFocusDomainTags,
  invalidateSessionCacheTags,
  invalidateSocialDomainTags,
  invalidateStreakRecoveryTags,
  invalidateTaskDomainTags,
} from "@/actions/cacheInvalidation";
import { type ActionState, getErrorMessage } from "@/actions/types";
import { setAuthCookies } from "@/api/authCookies";
import {
  clearAuthCookiesFromStore,
  evictDedupedRefreshToken,
  ONBOARDING_PENDING_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
} from "@/api/jwtUtils";
import {
  API_BASE_URL,
  actionApi,
  fetchWithMutableAuthRetry,
} from "@/api/server";
import type { ExperienceMode } from "@/types/ui";
import type {
  AccountResetScope,
  UpdateOnboardingGuideDTO,
  UpdateUserDTO,
  UpdateUserFocusPreferencesDTO,
  UpdateUserPasswordDTO,
  UserResponseDTO,
} from "@/types/user";
import {
  BOARD_LAYOUT_MAP_COOKIE_NAME,
  VIEW_MODE_MAP_COOKIE_NAME,
} from "@/utils/boardPreferences";
import { VISIBLE_COLUMNS_MAP_COOKIE_NAME } from "@/utils/columnVisibility";
import { isValidIanaTimeZone, TIMEZONE_COOKIE } from "@/utils/date";
import {
  clearUiStyleCookie,
  PREFERENCE_COOKIE_OPTIONS,
} from "@/utils/themeCookies";

/**
 * Atualiza os dados de perfil do usuário (Nome, Data de Nascimento, Gênero, Modo de Experiência)
 */
export async function updateUserProfileAction(
  payload: UpdateUserDTO,
): Promise<ActionState<UserResponseDTO>> {
  const t = await getTranslations("settings.userActions");
  try {
    const { data, error } = await actionApi.PUT("/users", {
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateProfileError")),
      };
    }

    const updatedUser = data as UserResponseDTO;
    if (isValidIanaTimeZone(updatedUser?.timezone)) {
      const cookieStore = await cookies();
      cookieStore.set(TIMEZONE_COOKIE, updatedUser.timezone, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }

    if (payload.timezone) {
      invalidateTaskDomainTags({
        includeColumnSummaries: true,
        includeUserAndTransactions: true,
      });
      invalidateFocusDomainTags({ records: true });
      updateTag("rewards");
      updateTag("social");
    } else {
      updateTag("user");
      updateTag("showcase");
      updateTag("social");
      updateTag("retrospective");
    }
    return { success: true, data: updatedUser };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:UpdateProfile]", err);
    return {
      success: false,
      error: t("updateProfileNetworkError"),
    };
  }
}

/**
 * Atualiza parcialmente as preferências de Pomodoro e Áudio do usuário no servidor.
 */
export async function updateUserFocusPreferencesAction(
  payload: UpdateUserFocusPreferencesDTO,
): Promise<ActionState<UserResponseDTO>> {
  const t = await getTranslations("settings.userActions");
  try {
    const { data, error } = await actionApi.PATCH(
      "/users/me/focus-preferences",
      {
        body: payload,
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateProfileError")),
      };
    }

    updateTag("user");
    return { success: true, data: data as UserResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:UpdateFocusPreferences]", err);
    return {
      success: false,
      error: t("updateProfileNetworkError"),
    };
  }
}

/**
 * Atualiza parcialmente o estado do guia "Primeiros Passos" no servidor.
 */
export async function updateOnboardingGuideAction(
  payload: UpdateOnboardingGuideDTO,
): Promise<ActionState<UserResponseDTO>> {
  const t = await getTranslations("settings.userActions");
  try {
    const { data, error } = await actionApi.PATCH(
      "/users/me/onboarding-guide",
      {
        body: payload,
      },
    );

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateOnboardingGuideError")),
      };
    }

    updateTag("user");
    return { success: true, data: data as UserResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:UpdateOnboardingGuide]", err);
    return {
      success: false,
      error: t("updateProfileNetworkError"),
    };
  }
}

/**
 * Sincroniza a lista de cards de boas-vindas ocultos do usuário no servidor (cross-device).
 */
export async function updateHiddenWelcomeCardsAction(
  hiddenWelcomeCards: string[],
): Promise<ActionState<UserResponseDTO>> {
  const t = await getTranslations("settings.userActions");
  try {
    const { data, error } = await actionApi.PATCH("/users/me/welcome-cards", {
      body: { hiddenWelcomeCards },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("updateWelcomeCardsError")),
      };
    }

    updateTag("user");
    return { success: true, data: data as UserResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:UpdateHiddenWelcomeCards]", err);
    return {
      success: false,
      error: t("updateProfileNetworkError"),
    };
  }
}

/**
 * Atualiza especificamente o Modo de Experiência (GAMIFIED | PRODUCTIVITY) do usuário no banco
 */
export async function updateUserExperienceModeAction(
  experienceMode: ExperienceMode,
): Promise<ActionState<UserResponseDTO>> {
  return updateUserProfileAction({ experienceMode });
}

/**
 * Faz upload de nova foto de perfil (multipart/form-data)
 */
export async function updateUserProfilePhotoAction(
  formData: FormData,
): Promise<ActionState<UserResponseDTO | null>> {
  const t = await getTranslations("settings.userActions");
  try {
    const fetchResult = await fetchWithMutableAuthRetry(
      `${API_BASE_URL}/users/photo`,
      {
        method: "PATCH",
        body: formData,
      },
      { redirectOnInvalid: true },
    );

    if (fetchResult.status !== "ok") {
      return {
        success: false,
        error: t("uploadPhotoNetworkError"),
      };
    }

    const res = fetchResult.response;

    if (!res.ok) {
      const json = await res.json().catch(() => null);
      return {
        success: false,
        error: getErrorMessage(json, t("uploadPhotoError")),
      };
    }

    const updatedUser = (await res
      .json()
      .catch(() => null)) as UserResponseDTO | null;
    invalidateSocialDomainTags(true);
    return { success: true, data: updatedUser };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:UpdatePhoto]", err);
    return {
      success: false,
      error: t("uploadPhotoNetworkError"),
    };
  }
}

/**
 * Atualiza a senha da conta
 */
export async function updateUserPasswordAction(
  payload: UpdateUserPasswordDTO,
): Promise<ActionState<void>> {
  const t = await getTranslations("settings.userActions");
  try {
    const cookieStoreBefore = await cookies();
    const initialRefreshToken =
      cookieStoreBefore.get(REFRESH_COOKIE_NAME)?.value;

    const { data, error } = await actionApi.PATCH("/users/password", {
      body: payload,
    });

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("updatePasswordError")),
      };
    }

    const cookieStoreAfter = await cookies();
    const currentRefreshToken =
      cookieStoreAfter.get(REFRESH_COOKIE_NAME)?.value;
    await evictDedupedRefreshToken(initialRefreshToken);
    if (currentRefreshToken && currentRefreshToken !== initialRefreshToken) {
      await evictDedupedRefreshToken(currentRefreshToken);
    }

    // Rotaciona os cookies HTTP-only com a nova sessão emitida pelo backend
    // (todas as demais sessões/dispositivos já foram revogados no servidor)
    const rotated = data as
      | { accessToken?: string | null; refreshToken?: string | null }
      | undefined;
    if (rotated?.accessToken && rotated?.refreshToken) {
      await setAuthCookies(rotated.accessToken, rotated.refreshToken);
    }
    updateTag("user");

    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:UpdatePassword]", err);
    return {
      success: false,
      error: t("updatePasswordNetworkError"),
    };
  }
}

/**
 * Redefine métricas ou todo o conteúdo da conta sem excluir o usuário
 */
export async function resetUserAccountAction(
  scope: AccountResetScope,
  deleteHistory = false,
): Promise<ActionState<UserResponseDTO>> {
  const t = await getTranslations("settings.userActions");
  try {
    const { data, error } = await actionApi.POST("/users/me/reset", {
      body: {
        scope,
        deleteHistory: scope === "COMPLETE" ? true : deleteHistory,
      },
    });

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("resetAccountError")),
      };
    }

    if (scope === "COMPLETE") {
      const cookieStore = await cookies();
      cookieStore.set(
        ONBOARDING_PENDING_COOKIE_NAME,
        "1",
        PREFERENCE_COOKIE_OPTIONS,
      );
      cookieStore.delete("activeWorkspaceId");
    }
    invalidateSessionCacheTags();

    return { success: true, data: data as UserResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:ResetAccount]", err);
    return {
      success: false,
      error: t("resetAccountNetworkError"),
    };
  }
}

/**
 * Exclui a conta do usuário conectado
 */
export async function deleteUserAccountAction(): Promise<ActionState<void>> {
  const t = await getTranslations("settings.userActions");
  try {
    const { error } = await actionApi.DELETE("/users/me");

    if (error) {
      return {
        success: false,
        error: getErrorMessage(error, t("deleteAccountError")),
      };
    }

    const cookieStore = await cookies();
    await evictDedupedRefreshToken(cookieStore.get(REFRESH_COOKIE_NAME)?.value);
    clearAuthCookiesFromStore(cookieStore);
    clearUiStyleCookie(cookieStore);
    cookieStore.delete(TIMEZONE_COOKIE);
    cookieStore.delete("activeWorkspaceId");
    cookieStore.delete(VISIBLE_COLUMNS_MAP_COOKIE_NAME);
    cookieStore.delete(VIEW_MODE_MAP_COOKIE_NAME);
    cookieStore.delete(BOARD_LAYOUT_MAP_COOKIE_NAME);
    invalidateSessionCacheTags();
    return { success: true, data: undefined };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:DeleteAccount]", err);
    return {
      success: false,
      error: t("deleteAccountNetworkError"),
    };
  }
}

/**
 * Recupera a ofensiva global perdida ontem mediante pagamento com moedas do usuário.
 */
export async function recoverGlobalStreakAction(): Promise<
  ActionState<UserResponseDTO>
> {
  const t = await getTranslations("dashboard.streakRecovery");
  try {
    const { data, error } = await actionApi.POST("/users/me/streak/recover");

    if (error || !data) {
      return {
        success: false,
        error: getErrorMessage(error, t("recoverError")),
      };
    }

    invalidateStreakRecoveryTags();

    return { success: true, data: data as UserResponseDTO };
  } catch (err) {
    unstable_rethrow(err);
    console.error("[UserAction:RecoverGlobalStreak]", err);
    return {
      success: false,
      error: t("recoverNetworkError"),
    };
  }
}
