import { cacheLife, cacheTag } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getServerAuthToken, serverApi } from "@/api/server";
import { getRewardsData } from "@/services/rewardService";
import type {
  InventoryItem,
  InventoryItemResponseDTO,
} from "@/types/inventory";
import {
  createBuiltInDropDescriptionResolver,
  mapAndGroupInventory,
} from "@/utils/inventoryMapper";

export interface InventoryPageData {
  items: InventoryItem[];
}

async function fetchRawInventoryItemsCached(): Promise<
  InventoryItemResponseDTO[]
> {
  "use cache: private";
  cacheLife("privateShort");
  cacheTag("inventory");

  const { data, error } = await serverApi.GET("/inventory");

  if (error || !data) {
    throw new Error("INVENTORY_FETCH_FAILED");
  }

  return data;
}

/**
 * Busca a lista bruta de itens do inventário do usuário.
 * Cacheada no Client Router Cache por 3 min (`privateShort`) e deduplicada por requisição
 * entre `(main)/layout.tsx`, `focusService` e `inventoryService`.
 * Nunca armazena falhas transitórias ou sessões não autenticadas no cache privado.
 */
export async function getRawInventoryItems(): Promise<
  InventoryItemResponseDTO[]
> {
  const token = await getServerAuthToken();
  if (!token) {
    return [];
  }

  try {
    return await fetchRawInventoryItemsCached();
  } catch (err) {
    console.error("[InventoryService:getRawInventoryItems]", err);
    return [];
  }
}

/**
 * Carrega e agrupa todos os itens disponíveis e em foco da mochila do usuário,
 * enriquecendo metadados visuais (categoria e descrição) a partir do catálogo cacheado de recompensas.
 */
export async function getInventoryData(): Promise<InventoryPageData> {
  const [inventoryData, { rewards }, tTiers] = await Promise.all([
    getRawInventoryItems(),
    getRewardsData(),
    getTranslations("rewards.mysteryBox.tiers"),
  ]);
  const items = mapAndGroupInventory(
    inventoryData,
    rewards,
    createBuiltInDropDescriptionResolver(tTiers),
  );
  return { items };
}
