"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createWorkspaceAction } from "@/actions/workspaceActions";
import { CreateWorkspaceModal } from "@/components/layout/CreateWorkspaceModal";
import { useUserStore } from "@/store/userStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
import { isNextRedirectError } from "@/utils/authRedirect";
import { setActiveWorkspaceCookie } from "@/utils/urlParams";

export function DashboardEmptyWorkspaceActions() {
  const t = useTranslations("dashboard.emptyWorkspace");
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isSubmittingRef = useRef(false);

  const handleCreate = (name: string) => {
    if (isSubmittingRef.current || isPending) return;
    isSubmittingRef.current = true;

    startTransition(async () => {
      try {
        const response = await createWorkspaceAction({ name });

        if (response.success && response.data?.id) {
          toast.success(
            t("createSuccessToast", { name: response.data.name || name }),
          );

          setActiveWorkspaceCookie(response.data.id);
          useWorkspaceStore.setState((state) => ({
            workspaces: [...state.workspaces, response.data],
            activeWorkspaceId: response.data.id || null,
          }));
          useUserStore.getState().triggerAchievementCheck();
          setIsModalOpen(false);
          router.refresh();
        } else {
          toast.error(
            !response.success ? response.error : t("createErrorToast"),
          );
        }
      } catch (err) {
        if (isNextRedirectError(err)) return;
        toast.error(t("createErrorToast"));
      } finally {
        isSubmittingRef.current = false;
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        disabled={isPending}
        className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold font-bold text-body-m transition-colors duration-150 flex items-center justify-center gap-2 cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:bg-neutral-700 disabled:text-neutral-300 dark:disabled:bg-white/10 dark:disabled:text-neutral-300 disabled:cursor-not-allowed"
      >
        <Plus size={18} strokeWidth={2.5} aria-hidden="true" />
        <span>{t("createButton")}</span>
      </button>

      <CreateWorkspaceModal
        isOpen={isModalOpen}
        isLoading={isPending}
        onClose={() => {
          if (!isPending) setIsModalOpen(false);
        }}
        onSubmit={handleCreate}
        initialName={t("defaultInitialName")}
      />
    </>
  );
}
