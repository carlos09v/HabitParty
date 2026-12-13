"use client";

import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { toast } from "sonner";
import { refreshAdminDataAction } from "@/actions/adminActions";
import { APP_ACTION_SECONDARY } from "@/components/ui/appActionStyles";
import { cn } from "@/utils";

export function AdminRefreshButton() {
  const t = useTranslations("admin.dashboard");
  const [isPending, startTransition] = useTransition();

  const handleRefresh = () => {
    startTransition(async () => {
      try {
        const res = await refreshAdminDataAction();
        if (res.success) {
          toast.success(t("refreshedMessage"));
        } else {
          toast.error(res.error || t("refreshError"));
        }
      } catch {
        toast.error(t("refreshError"));
      }
    });
  };

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={isPending}
      className={cn(
        APP_ACTION_SECONDARY,
        "self-start sm:self-auto shrink-0 disabled:opacity-60",
      )}
    >
      <RefreshCw
        size={14}
        aria-hidden="true"
        className={isPending ? "motion-safe:animate-spin" : ""}
      />
      {t("refreshButton")}
    </button>
  );
}
