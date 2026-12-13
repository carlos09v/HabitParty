import { cn } from "@/utils";

interface LandingHeroUnderlineProps {
  className?: string;
}

/**
 * Traço orgânico único (1 <path>) reservado exclusivamente à frase-chave do H1 do Hero.
 * Mantém visibilidade padrão e anima de forma progressiva apenas com reduced-motion desativado.
 */
export function LandingHeroUnderline({ className }: LandingHeroUnderlineProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 220 12"
      fill="none"
      preserveAspectRatio="none"
      className={cn(
        "hero-underline-stroke pointer-events-none select-none block w-full h-[0.18em] text-gold-graphic dark:text-gold",
        className,
      )}
    >
      <path
        d="M3 8.4 C 58 3.6, 152 2.6, 217 7.2"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
