import { cn } from "@/utils";

interface CosmicGalaxyIllustrationProps {
  className?: string;
  /**
   * - `default`: Galáxia completa com medalhões (uso original).
   * - `constellation`: Somente estrelas, linhas finas de constelação e nebulosas
   *   (100% limpo atrás de painéis Liquid Glass sem risco de colisão com ícones).
   */
  variant?: "default" | "constellation";
}

/**
 * Ilustração decorativa de galáxia renderizada via background-image CSS.
 * Garante que apenas o SVG do tema ativo seja baixado e evita downloads
 * desperdiçados quando o container pai está oculto em telas menores (`hidden lg:flex`).
 */
export function CosmicGalaxyIllustration({
  className,
  variant = "default",
}: CosmicGalaxyIllustrationProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "w-full h-full bg-no-repeat select-none pointer-events-none",
        variant === "constellation"
          ? "bg-cover bg-center bg-[url('/assets/Galaxia-constellation-light.svg')] dark:bg-[url('/assets/Galaxia-constellation.svg')]"
          : "bg-contain bg-right-top bg-[url('/assets/Galaxia-light.svg')] dark:bg-[url('/assets/Galaxia.svg')]",
        className,
      )}
    />
  );
}
