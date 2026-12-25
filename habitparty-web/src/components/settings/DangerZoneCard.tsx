"use client";

import { CreditCard, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteUserAccountAction } from "@/actions/userActions";
import { LazyConfirmationModal } from "@/components/ui/LazyConfirmationModal";
import { useResolvedUser } from "@/hooks/useResolvedUser";
import type { UserResponseDTO } from "@/types/user";
import { broadcastAuthSignedOut } from "@/utils/authSync";
import { clearClientAccountState } from "@/utils/clientAccountCleanup";
import { hasCancelableStripeSubscription } from "@/utils/subscription";

interface DangerZoneCardProps {
  initialUser?: UserResponseDTO | null;
}

export function DangerZoneCard({ initialUser = null }: DangerZoneCardProps) {
  const t = useTranslations("settings.dangerZone");
  const user = useResolvedUser(initialUser);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const expectedConfirmation = user?.username
    ? `@${user.username}`
    : t("deleteConfirmFallback");
  const hasCancelableStripe = hasCancelableStripeSubscription(user);

  const handleDelete = () => {
    if (isPending) return;
    startTransition(async () => {
      try {
        const res = await deleteUserAccountAction();
        if (!res.success) {
          toast.error(res.error || t("errorToast"));
          setIsModalOpen(false);
          return;
        }
        clearClientAccountState({ kind: "delete" });
        broadcastAuthSignedOut("logout");
        window.location.replace("/signIn");
      } catch {
        toast.error(t("errorToast"));
        setIsModalOpen(false);
      }
    });
  };

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-body-s text-neutral-300 leading-relaxed max-w-2xl">
          {t("warningNote")}
        </p>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="w-full sm:w-auto justify-center rounded-xl border border-danger-500/35 bg-danger-500/10 text-danger-500 hover:bg-danger-500 hover:text-white dark:border-danger-400/45 dark:bg-danger-500/15 dark:text-rose-300 transition-colors font-semibold cursor-pointer outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring shrink-0 flex items-center gap-2 px-4 py-2.5 text-sm"
        >
          <Trash2 size={16} aria-hidden="true" />
          {t("deleteButton")}
        </button>
      </div>

      {isModalOpen && (
        <LazyConfirmationModal
          isOpen
          onClose={() => !isPending && setIsModalOpen(false)}
          onConfirm={handleDelete}
          title={t("modalTitle")}
          icon={<Trash2 size={18} aria-hidden="true" />}
          description={t("modalDesc")}
          consequence={
            hasCancelableStripe ? (
              <div className="flex items-start gap-2 font-medium text-neutral-200">
                <CreditCard
                  size={15}
                  className="shrink-0 mt-0.5 text-danger-400"
                  aria-hidden="true"
                />
                <span>{t("activeSubscriptionAutoCancelNotice")}</span>
              </div>
            ) : undefined
          }
          confirmText={t("modalConfirm")}
          cancelText={t("modalCancel")}
          variant="danger"
          isLoading={isPending}
          confirmInputValue={expectedConfirmation}
          confirmInputLabel={t("deleteConfirmInputLabel", {
            value: expectedConfirmation,
          })}
          confirmInputPlaceholder={expectedConfirmation}
        />
      )}
    </>
  );
}
