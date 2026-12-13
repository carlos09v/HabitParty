import { AchievementIcon } from "@/components/showcase/AchievementIcon";
import { getRarityTheme } from "@/constants/achievements";
import type { AchievementRarity } from "@/types/showcase";
import { cn } from "@/utils/cn";

type MedallionSize = "xs" | "sm" | "md" | "lg";

const SIZE_CONFIG: Record<
  MedallionSize,
  { container: string; radius: string; icon: number }
> = {
  xs: { container: "w-8 h-8", radius: "rounded-lg", icon: 16 },
  sm: { container: "w-10 h-10", radius: "rounded-lg", icon: 20 },
  md: { container: "w-11 h-11", radius: "rounded-xl", icon: 22 },
  lg: { container: "w-12 h-12", radius: "rounded-xl", icon: 24 },
};

interface AchievementMedallionProps {
  iconKey?: string | null;
  rarity?: AchievementRarity | string | null;
  unlocked?: boolean;
  isSecretLocked?: boolean;
  fallback?: "trophy" | "gem";
  size?: MedallionSize;
  className?: string;
}

/**
 * Medalhão temático reutilizável para ícones de conquistas, relíquias e destaques.
 * Superfície plana com borda hairline semântica e silhueta tracejada para itens bloqueados.
 */
export function AchievementMedallion({
  iconKey,
  rarity,
  unlocked = true,
  isSecretLocked = false,
  fallback = "trophy",
  size = "lg",
  className,
}: AchievementMedallionProps) {
  const theme = getRarityTheme(rarity);
  const { container, radius, icon } = SIZE_CONFIG[size];

  return (
    <div
      className={cn(
        "border flex items-center justify-center shrink-0",
        container,
        radius,
        unlocked
          ? cn(theme.iconBg, theme.iconText)
          : "bg-surface/80 border-dashed border-neutral-600/75 dark:bg-white/[0.03] dark:border-white/15 text-neutral-400",
        className,
      )}
    >
      <AchievementIcon
        iconKey={iconKey ?? ""}
        size={icon}
        isSecretLocked={isSecretLocked}
        fallback={fallback}
        className={cn(!unlocked && "opacity-65")}
      />
    </div>
  );
}
