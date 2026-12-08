"use client";

import { useEffect } from "react";
import { LazyUpgradePremiumModal } from "@/components/subscription/LazyUpgradePremiumModal";
import { useUIStore } from "@/store/uiStore";
import { useUserStore } from "@/store/userStore";
import { consumePendingPlanIntent } from "@/utils/pendingPlanIntent";

/**
 * Host único do modal de Upgrade Premium montado uma vez no AppLayout.
 * Evita múltiplas instâncias locais espalhadas por Dashboard, Tasks, Sidebar e widgets.
 * Também consome eventual intenção de plano escolhida na landing (`/signUp?plan=founder|guardian`)
 * após o usuário concluir o onboarding e entrar no app.
 */
export function GlobalUpgradeModalHost() {
  const isOpen = useUIStore((s) => s.isUpgradeModalOpen);
  const preferredUpgradePlan = useUIStore((s) => s.preferredUpgradePlan);
  const openUpgradeModalWithPlan = useUIStore(
    (s) => s.openUpgradeModalWithPlan,
  );
  const closeUpgradeModal = useUIStore((s) => s.closeUpgradeModal);
  const userId = useUserStore((s) => s.user?.id);
  const isPremium = useUserStore((s) => Boolean(s.user?.isPremium));

  useEffect(() => {
    if (!userId) return;
    const pendingPlan = consumePendingPlanIntent();
    if (pendingPlan && !isPremium) {
      openUpgradeModalWithPlan(pendingPlan);
    }
  }, [userId, isPremium, openUpgradeModalWithPlan]);

  if (!isOpen) return null;

  return (
    <LazyUpgradePremiumModal
      isOpen={isOpen}
      onClose={closeUpgradeModal}
      initialPlan={preferredUpgradePlan}
    />
  );
}
