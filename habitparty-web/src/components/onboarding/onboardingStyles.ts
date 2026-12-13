/**
 * Estilos compartilhados entre os componentes de onboarding (`/firstStep`).
 *
 * Usa exclusivamente tokens semânticos calibrados para WCAG 2.2 AA (>= 4.5:1)
 * nos 4 temas disponíveis no onboarding:
 * `dark`, `light`, `dark-knight` e `solar-parchment`.
 */
export const ONBOARDING_FOCUS_RING =
  "outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

export const ONBOARDING_CARD_SELECTED =
  "bg-primary/[0.08] border-primary/70 dark:bg-primary/20 dark:border-primary-light/70";

export const ONBOARDING_CARD_IDLE =
  "bg-card border-neutral-700/75 hover:border-primary/45 hover:bg-card-hover dark:bg-surface/55 dark:border-white/[0.09] dark:hover:border-primary-light/45 dark:hover:bg-surface/80";

/**
 * Estado visual desabilitado ou suavizado sem `opacity-*` no texto para
 * preservar contraste >= 4.5:1 em todos os temas.
 */
export const ONBOARDING_CARD_DISABLED =
  "bg-surface/50 border-neutral-700/60 dark:bg-surface/30 dark:border-white/[0.07]";

export const ONBOARDING_CARD_MUTED = `${ONBOARDING_CARD_DISABLED} hover:border-primary/45 hover:bg-surface/75 dark:hover:border-primary-light/40`;

export const ONBOARDING_CHIP_SELECTED =
  "bg-primary text-on-primary border-transparent font-semibold";

export const ONBOARDING_CHIP_IDLE =
  "bg-card border-neutral-700/75 text-neutral-200 hover:border-primary/45 hover:bg-card-hover dark:bg-surface/55 dark:border-white/[0.09] dark:hover:border-primary-light/45 dark:hover:bg-surface/80";
