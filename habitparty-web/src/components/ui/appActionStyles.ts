/**
 * Vocabulário único de ações e metadados das telas Operate (Dashboard e afins).
 * Hierarquia de cor: o amarelo complementar (`gold-warm`) fica restrito ao CTA
 * principal da área de trabalho (`+ New Task` / vazio / recuperação urgente);
 * abas ativas, seletores e navegação usam a cor análoga do tema (`bg-primary text-on-primary`).
 */

const FOCUS_RING =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background";

/** CTA primário único da área de trabalho (`gold-warm`, mesmo material do `PrimaryActionButton`). */
export const APP_ACTION_PRIMARY = `inline-flex items-center gap-1.5 rounded-lg bg-gold-warm hover:bg-gold-warm-hover active:bg-gold-warm-pressed text-on-gold font-bold px-3 py-1.5 pointer-coarse:min-h-10 text-xs transition-[background-color,box-shadow] duration-150 cursor-pointer select-none disabled:opacity-55 disabled:cursor-not-allowed colorful:shadow-glow-gold-xs colorful:hover:shadow-glow-gold-sm ${FOCUS_RING}`;

/** Ação secundária com superfície tátil e borda nítida (sempre legível como botão, sem roubar atenção do CTA primário). */
export const APP_ACTION_SECONDARY = `inline-flex items-center gap-1.5 rounded-lg bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface border border-neutral-600/80 dark:border-white/22 hover:border-neutral-500 dark:hover:border-white/35 text-neutral-100 hover:text-neutral-50 font-semibold px-3 py-1.5 pointer-coarse:min-h-10 text-xs transition-colors duration-150 cursor-pointer select-none disabled:opacity-55 disabled:cursor-not-allowed colorful:bg-primary/6 colorful:hover:bg-primary/12 colorful:dark:bg-primary/16 colorful:dark:hover:bg-primary/26 colorful:border-primary/30 colorful:dark:border-primary-light/25 colorful:hover:border-primary/50 colorful:dark:hover:border-primary-light/45 ${FOCUS_RING}`;

/** Ação de upgrade / recurso VIP com contorno dourado sutil e superfície clicável (usada em painéis/drawers de `/tasks`). */
export const APP_ACTION_VIP = `inline-flex items-center gap-1.5 rounded-lg bg-amber-500/12 hover:bg-amber-500/20 dark:bg-gold/12 dark:hover:bg-gold/20 border border-amber-500/50 dark:border-gold/45 hover:border-amber-600 dark:hover:border-gold/70 text-gold-ink dark:text-gold font-bold px-3 py-1.5 pointer-coarse:min-h-10 text-xs transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer select-none colorful:shadow-glow-gold-xs ${FOCUS_RING}`;

/** Ação terciária (link de navegação discreto). */
export const APP_ACTION_GHOST = `inline-flex items-center gap-1 rounded-lg text-neutral-200 hover:text-neutral-50 hover:bg-neutral-50/6 colorful:hover:bg-primary/10 colorful:dark:hover:bg-primary/18 font-semibold px-2.5 py-1 pointer-coarse:min-h-10 text-xs transition-colors duration-150 cursor-pointer ${FOCUS_RING}`;

/** Botão-ícone compacto (ex.: "+" em widgets). */
export const APP_ICON_BUTTON = `flex items-center justify-center w-7 h-7 pointer-coarse:min-w-11 pointer-coarse:min-h-11 rounded-md bg-card hover:bg-card-hover dark:bg-surface/80 dark:hover:bg-surface border border-neutral-600/80 dark:border-white/20 text-neutral-200 hover:text-neutral-50 hover:border-neutral-500 dark:hover:border-white/35 transition-colors duration-150 cursor-pointer shrink-0 colorful:bg-primary/6 colorful:hover:bg-primary/14 colorful:dark:bg-primary/16 colorful:dark:hover:bg-primary/26 colorful:border-primary/30 colorful:dark:border-primary-light/25 colorful:hover:border-primary/50 colorful:dark:hover:border-primary-light/45 colorful:hover:text-primary colorful:dark:hover:text-primary-light ${FOCUS_RING}`;

/** Contêiner padrão de controles segmentados / abas (Tasks, Atividades, QuickAdd, Paginação). */
export const APP_SEGMENT_CONTAINER =
  "inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-surface/85 dark:bg-black/25 border border-neutral-700/80 dark:border-white/14 colorful:bg-primary/8 colorful:dark:bg-primary-dark/30 colorful:border-primary/28 colorful:dark:border-primary-light/20";

/** Estado ativo único de abas e seletores segmentados em todo o Dashboard (cor análoga do tema, > 5.1:1 em todos os 7 temas). */
export const APP_SEGMENT_ACTIVE =
  "bg-primary text-on-primary font-semibold border border-transparent colorful:bg-linear-to-r colorful:from-primary colorful:to-primary-dark colorful:shadow-xs colorful:ring-1 colorful:ring-primary-light/25";

/** Estado inativo padrão de abas e seletores segmentados. */
export const APP_SEGMENT_INACTIVE =
  "border border-transparent text-neutral-300 hover:text-neutral-50 hover:bg-neutral-50/6 colorful:hover:bg-primary/10 colorful:dark:hover:bg-primary/20";

/** Contador ao lado de títulos de seção/widget. */
export const APP_SECTION_COUNT =
  "font-mono text-body-s font-semibold tabular-nums text-neutral-300 shrink-0 colorful:px-2 colorful:py-0.5 colorful:rounded-md colorful:bg-primary/10 colorful:dark:bg-primary/20 colorful:border colorful:border-primary/22 colorful:dark:border-primary-light/25 colorful:text-primary colorful:dark:text-primary-light";

/** Metadado discreto (escopo, limite, estado) sem chip colorido. */
export const APP_META_TEXT =
  "inline-flex items-center gap-1 text-label-g font-medium text-neutral-300 min-w-0";
