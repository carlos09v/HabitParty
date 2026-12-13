"use client";

import { Crown, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { ListCard } from "@/components/ui/ListCard";
import { useUIStore } from "@/store/uiStore";

interface UpgradeColumnLimitCardProps {
  isPremium?: boolean;
  currentCount: number;
  maxCount: number;
}

export function UpgradeColumnLimitCard({
  isPremium = false,
  currentCount,
  maxCount,
}: UpgradeColumnLimitCardProps) {
  const t = useTranslations("upgradeColumnLimitCard");
  const openUpgradeModal = useUIStore((s) => s.openUpgradeModal);

  // Se já for Premium, realmente bateu o teto absoluto de 6/6
  if (isPremium) {
    return (
      <ListCard
        title={t("title")}
        subtitle={t("maxSubtitle", { current: currentCount, max: maxCount })}
        disabled={true}
        icon={<Lock size={18} aria-hidden="true" />}
      />
    );
  }

  const hasSurplus = currentCount > maxCount;
  const surplusCount = Math.max(0, currentCount - maxCount);
  const title = hasSurplus
    ? t("surplusTitle", { count: surplusCount })
    : t("title");
  const subtitle = hasSurplus
    ? t("surplusSubtitle", { current: currentCount })
    : t("upgradeSubtitle");

  // Se for Free (4/4 ou com colunas na mochila), o card convida para o upgrade com 1 clique!
  return (
    <ListCard
      title={title}
      subtitle={subtitle}
      onClick={openUpgradeModal}
      className="cursor-pointer group border-amber-500/40 bg-amber-500/[0.06] hover:bg-amber-500/[0.12] hover:border-amber-500/70 dark:border-gold/40 dark:bg-gold/[0.06] dark:hover:bg-gold/[0.12] dark:hover:border-gold/70 transition-[border-color,background-color]"
      icon={
        <Crown
          size={18}
          className="text-gold-ink dark:text-gold"
          aria-hidden="true"
        />
      }
    />
  );
}
