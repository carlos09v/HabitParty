"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { signOut } from "@/actions/auth";
import { clearClientAccountState } from "@/utils/clientAccountCleanup";

interface OnboardingSignOutButtonProps {
  label: string;
  ariaLabel: string;
}

export function OnboardingSignOutButton({
  label,
  ariaLabel,
}: OnboardingSignOutButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleSignOut = () => {
    if (isPending) return;
    startTransition(async () => {
      clearClientAccountState({ kind: "signout" });
      await signOut();
    });
  };

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={isPending}
      aria-label={ariaLabel}
      title={ariaLabel}
      className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-neutral-700/80 dark:border-white/10 bg-card/90 hover:bg-surface-hover dark:bg-surface/80 dark:hover:bg-surface text-xs font-semibold text-neutral-300 hover:text-neutral-50 transition-colors cursor-pointer disabled:opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      <LogOut size={15} aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
