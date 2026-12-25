"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { signOut } from "@/actions/auth";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { cn } from "@/utils";
import { broadcastAuthSignedOut } from "@/utils/authSync";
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
      broadcastAuthSignedOut("logout");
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
      className={cn(
        APP_ACTION_SECONDARY,
        "justify-center h-9 px-2.5 sm:px-3 rounded-lg",
      )}
    >
      <LogOut size={15} aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
