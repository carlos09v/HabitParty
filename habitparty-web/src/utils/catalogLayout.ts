/**
 * Constantes compartilhadas de layout para a Vitrine (Rewards) e Mochila (Inventory),
 * garantindo alinhamento exato entre cabeçalho e linhas e ritmo uniforme no grid de cards.
 */
export const CATALOG_CARD_GRID_CLASS =
  "catalog-card-grid grid grid-cols-1 @min-[520px]:grid-cols-2 @min-[800px]:grid-cols-3 @min-[1080px]:grid-cols-4 @min-[1440px]:grid-cols-5 gap-3.5 w-full";

export const CATALOG_ROW_GRID_CLASS =
  "@4xl:grid @4xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.85fr)_17rem] @6xl:grid-cols-[minmax(0,3fr)_minmax(0,1.15fr)_minmax(0,1.5fr)_minmax(0,0.95fr)_18.5rem] @4xl:items-center @4xl:gap-2.5 @6xl:gap-4 @4xl:px-3.5 @6xl:px-4";
