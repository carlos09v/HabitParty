"use client";

import { useUserStore } from "@/store/userStore";

/**
 * Resolve a meta diária global de foco (em minutos), priorizando o valor hidratado no `userStore`
 * sobre a prop inicial do servidor.
 */
export function useResolvedDailyFocusGoalMinutes(
  initialDailyFocusGoalMinutes?: number | null,
): number | null {
  const hasHydratedUser = useUserStore((s) => s.user !== null);
  const storeDailyGoalMinutes = useUserStore(
    (s) => s.user?.dailyFocusGoalMinutes,
  );
  return hasHydratedUser
    ? (storeDailyGoalMinutes ?? null)
    : (initialDailyFocusGoalMinutes ?? null);
}
