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
  sm: { container: "w-10 h-10", radius: "rounded-xl", icon: 20 },
  md: { container: "w-11 h-11", radius: "rounded-2xl", icon: 22 },
  lg: { container: "w-12 h-12", radius: "rounded-2xl", icon: 24 },
};

interface AchievementMedallionProps {
  iconKey?: string | null;
  rarity?: AchievementRarity | string | null;
  unlocked?: boolean;
  isSecretLocked?: boolean;
  fallback?: "trophy" | "sparkles";
  size?: MedallionSize;
  className?: string;
}

/**
 * Medalhão temático reutilizável para ícones de conquistas, relíquias e destaques.
 * Adapta-se a todos os 7 temas do HabitParty com gradiente de raridade, brilho especular
 * interno e silhueta tracejada para itens ainda bloqueados (sem fundos pretos chapados).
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
        "relative overflow-hidden border flex items-center justify-center shrink-0 transition-transform",
        container,
        radius,
        unlocked
          ? cn(
              theme.iconBg,
              theme.iconText,
              theme.medallionGlow,
              "ring-1 ring-inset ring-white/40 dark:ring-white/12",
            )
          : "bg-surface/80 border-dashed border-neutral-600/75 dark:bg-primary-dark/30 dark:border-primary/30 text-neutral-400",
        className,
      )}
    >
      {unlocked && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 via-white/10 to-transparent dark:from-white/16 dark:via-white/5"
        />
      )}
      <AchievementIcon
        iconKey={iconKey ?? ""}
        size={icon}
        isSecretLocked={isSecretLocked}
        fallback={fallback}
        className={cn(
          "relative z-10",
          unlocked ? "drop-shadow-xs" : "opacity-65",
        )}
      />
    </div>
  );
}
