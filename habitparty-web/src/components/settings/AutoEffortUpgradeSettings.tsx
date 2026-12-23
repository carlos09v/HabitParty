"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateUserProfileAction } from "@/actions/userActions";
import { Switch } from "@/components/ui/Switch";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import { useUserStore } from "@/store/userStore";
import type { UserResponseDTO } from "@/types/user";
import { cn } from "@/utils/cn";

interface AutoEffortUpgradeSettingsProps {
  initialUser: UserResponseDTO | null;
}

export function AutoEffortUpgradeSettings({
  initialUser,
}: AutoEffortUpgradeSettingsProps) {
  const t = useTranslations("settings.autoEffortUpgrade");
  const updateUserPartial = useUserStore((s) => s.updateUserPartial);
  const resolvedUser = useResolvedUser(initialUser);
  const [isPending, startTransition] = useTransition();

  const persistedEnabled = resolvedUser?.autoUpgradeEffortOnComplete !== false;
  const [optimisticEnabled, setOptimisticEnabled] = useState<boolean | null>(
    null,
  );
  const isEnabled = optimisticEnabled ?? persistedEnabled;

  const handleToggle = (nextEnabled: boolean) => {
    if (isPending || nextEnabled === isEnabled) return;
    setOptimisticEnabled(nextEnabled);
    startTransition(async () => {
      try {
        const res = await updateUserProfileAction({
          autoUpgradeEffortOnComplete: nextEnabled,
        });
        if (!res.success) {
          setOptimisticEnabled(null);
          toast.error(res.error || t("saveError"));
          return;
        }
        if (res.data) {
          updateUserPartial(res.data);
        } else {
          updateUserPartial({ autoUpgradeEffortOnComplete: nextEnabled });
        }
        setOptimisticEnabled(null);
        toast.success(nextEnabled ? t("enabledToast") : t("disabledToast"));
      } catch {
        setOptimisticEnabled(null);
        toast.error(t("saveError"));
      }
    });
  };

  return (
    <div className="app-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex flex-col gap-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            id="settings-auto-effort-title"
            className="text-body-s font-bold text-neutral-100"
          >
            {t("toggleLabel")}
          </span>
          <span
            className={cn(
              "inline-flex items-center px-2 py-0.5 rounded-full text-tiny font-semibold border",
              isEnabled
                ? "bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
                : "bg-surface border-neutral-700/75 dark:border-white/14 text-neutral-300",
            )}
          >
            {isEnabled ? t("statusEnabled") : t("statusDisabled")}
          </span>
        </div>
        <p
          id="settings-auto-effort-desc"
          className="editorial-prose text-xs text-neutral-300 leading-relaxed max-w-[65ch]"
        >
          {isEnabled ? t("enabledHint") : t("disabledHint")}
        </p>
      </div>

      <div className="flex items-center shrink-0 self-start sm:self-center">
        <Switch
          checked={isEnabled}
          onCheckedChange={handleToggle}
          disabled={isPending}
          aria-labelledby="settings-auto-effort-title"
          aria-describedby="settings-auto-effort-desc"
        />
      </div>
    </div>
  );
}
