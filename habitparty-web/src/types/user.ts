import type { components } from "@/api/schema";
import type { FriendRequestPolicy, PrivacyLevel } from "@/types/social";
import type { UiStyle } from "@/types/ui";

export type StreakRecoveryResponseDTO =
  components["schemas"]["StreakRecoveryResponseDTO"];
export type UserFocusPreferences =
  components["schemas"]["UserFocusPreferencesResponseDTO"];
export type UpdateUserFocusPreferencesDTO =
  components["schemas"]["UpdateUserFocusPreferencesDTO"];

export type OnboardingGuideStep =
  | "COMPLETE_FIRST_TASK"
  | "COMPLETE_FIRST_FOCUS"
  | "CREATE_FIRST_REWARD"
  | "EXPLORE_KANBAN";

export type OnboardingGuideState =
  components["schemas"]["OnboardingGuideResponseDTO"];
export type UpdateOnboardingGuideDTO =
  components["schemas"]["UpdateOnboardingGuideDTO"];
export type UpdateWelcomeCardsDTO =
  components["schemas"]["UpdateWelcomeCardsDTO"];

export type UserResponseDTO = components["schemas"]["UserResponseDTO"] & {
  hasPassword?: boolean;
  theme?: string | null;
  equippedTitle?: string | null;
  avatarPreset?: string | null;
  uiStyle?: UiStyle | null;
  friendCode?: string;
  profileVisibility?: PrivacyLevel;
  statsVisibility?: PrivacyLevel;
  achievementsVisibility?: PrivacyLevel;
  friendRequestPolicy?: FriendRequestPolicy;
  streakRecovery?: StreakRecoveryResponseDTO | null;
  focusPreferences?: UserFocusPreferences | null;
  onboardingGuide?: OnboardingGuideState | null;
  hiddenWelcomeCards?: string[] | null;
  autoUpgradeEffortOnComplete?: boolean;
  hasCancelableStripeSubscription?: boolean;
};
export type CreateUserDTO = components["schemas"]["CreateUserDTO"];
export type UpdateUserDTO = components["schemas"]["UpdateUserDTO"] & {
  theme?: string;
  uiStyle?: UiStyle;
  clearDailyFocusGoal?: boolean;
  autoUpgradeEffortOnComplete?: boolean;
};
export type UpdateUserPasswordDTO =
  components["schemas"]["UpdateUserPasswordDTO"];
export type ResetAccountDTO = components["schemas"]["ResetAccountDTO"];
export type AccountResetScope = ResetAccountDTO["scope"];

export type GenderType = "MALE" | "FEMALE" | "NON_BINARY" | "PREFER_NOT_TO_SAY";
