"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useExperienceMode } from "@/hooks/useExperienceMode";
import type { AppLocale } from "@/i18n/config";
import { useUserStore } from "@/store/userStore";
import type { StreakRecoveryResponseDTO } from "@/types/user";
import { getTodayDateString } from "@/utils/date";
import { formatCoins } from "@/utils/economy";

const STREAK_TRACKER_STORAGE_PREFIX = "habitparty_streak_tracker_";

interface StreakLostNotifierProps {
  userId?: string | null;
  currentStreak?: number | null;
  timezone?: string | null;
  streakRecovery?: StreakRecoveryResponseDTO | null;
}

export function StreakLostNotifier({
  userId,
  currentStreak: rawStreak,
  timezone: propTimezone,
  streakRecovery: propStreakRecovery,
}: StreakLostNotifierProps) {
  const t = useTranslations("streakLost");
  const locale = useLocale() as AppLocale;
  const { isGamified } = useExperienceMode();
  const storeTimeZone = useUserStore((s) => s.user?.timezone);
  const storeStreak = useUserStore((s) => s.user?.currentStreak);
  const storeStreakRecovery = useUserStore((s) => s.user?.streakRecovery);
  const userTimeZone = storeTimeZone ?? propTimezone;
  const effectiveStreak = storeStreak ?? rawStreak ?? 0;
  const streakRecovery = storeStreakRecovery ?? propStreakRecovery ?? null;
  const checkedRef = useRef(false);

  useEffect(() => {
    if (!userId) return;

    try {
      const todayStr = getTodayDateString(new Date(), userTimeZone);
      const storageKey = `${STREAK_TRACKER_STORAGE_PREFIX}${userId}`;
      const raw = localStorage.getItem(storageKey);
      const currentStreak = effectiveStreak;
      const parsed = raw
        ? (JSON.parse(raw) as {
            lastDate: string;
            lastStreak: number;
            lastRecoveryToastDate?: string;
          })
        : null;
      let nextRecoveryToastDate = parsed?.lastRecoveryToastDate;

      if (!checkedRef.current) {
        checkedRef.current = true;
        const canRecover = Boolean(
          streakRecovery?.available &&
            (streakRecovery.recoverableStreak ?? 0) > 0,
        );

        if (canRecover && parsed?.lastRecoveryToastDate !== todayStr) {
          nextRecoveryToastDate = todayStr;
          const formattedCost = formatCoins(streakRecovery?.cost ?? 0, {
            locale,
          });
          toast.warning(t("recoverableTitle"), {
            description: t(
              isGamified
                ? "recoverableDescriptionGamified"
                : "recoverableDescriptionProductivity",
              {
                count: streakRecovery?.recoverableStreak ?? 0,
                cost: formattedCost,
              },
            ),
            duration: 8000,
          });
        } else if (
          !canRecover &&
          parsed &&
          parsed.lastDate < todayStr &&
          currentStreak === 0 &&
          parsed.lastStreak > 0
        ) {
          toast.warning(t("title"), {
            description: t("description", { count: parsed.lastStreak }),
            duration: 7000,
          });
        }
      }

      // Mantém o streak atualizado no storage
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          lastDate: todayStr,
          lastStreak: currentStreak,
          ...(nextRecoveryToastDate
            ? { lastRecoveryToastDate: nextRecoveryToastDate }
            : {}),
        }),
      );
    } catch {
      // Ignora falhas em ambientes restritos de storage
    }
  }, [
    userId,
    effectiveStreak,
    userTimeZone,
    streakRecovery,
    locale,
    isGamified,
    t,
  ]);

  return null;
}
