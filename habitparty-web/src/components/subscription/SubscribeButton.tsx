"use client";

import { Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
  APP_ACTION_PRIMARY,
  APP_ACTION_VIP,
} from "@/components/ui/appActionStyles";
import { cn } from "@/utils";
import { LazyUpgradePremiumModal } from "./LazyUpgradePremiumModal";

interface SubscribeButtonProps {
  className?: string;
  variant?: "primary" | "outline" | "compact";
  children?: React.ReactNode;
}

export function SubscribeButton({
  className,
  variant = "primary",
  children,
}: SubscribeButtonProps) {
  const t = useTranslations("settings.subscribeButton");
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={cn(
          "inline-flex items-center justify-center",
          variant === "primary" &&
            cn(APP_ACTION_PRIMARY, "px-4 py-2 text-sm rounded-xl"),
          variant === "outline" && APP_ACTION_VIP,
          variant === "compact" && cn(APP_ACTION_VIP, "px-2.5 py-1 text-tiny"),
          className,
        )}
      >
        <Crown
          size={14}
          aria-hidden="true"
          className={cn(
            "stroke-2 shrink-0",
            variant === "primary"
              ? "text-on-gold"
              : "text-gold-ink dark:text-gold",
          )}
        />
        <span>{children || t("defaultLabel")}</span>
      </button>

      {isOpen && (
        <LazyUpgradePremiumModal
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
