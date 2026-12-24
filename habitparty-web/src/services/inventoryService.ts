import { cacheLife, cacheTag } from "next/cache";
import { getTranslations } from "next-intl/server";
import { getServerAuthToken, serverApi } from "@/api/server";
import { getRewardsData } from "@/services/rewardService";
import { getCurrentUser } from "@/services/userService";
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
  error?: boolean;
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

export async function fetchRawInventoryItemsWithStatus(): Promise<{
  items: InventoryItemResponseDTO[];
  error: boolean;
}> {
  const token = await getServerAuthToken();
  if (!token) {
    return { items: [], error: false };
  }

  try {
    const items = await fetchRawInventoryItemsCached();
    return { items, error: false };
  } catch (err) {
    console.error("[InventoryService:getRawInventoryItems]", err);
    return { items: [], error: true };
  }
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
  const { items } = await fetchRawInventoryItemsWithStatus();
  return items;
}

/**
 * Carrega e agrupa todos os itens disponíveis e em foco da mochila do usuário,
 * enriquecendo metadados visuais (categoria e descrição) a partir do catálogo cacheado de recompensas.
 */
export async function getInventoryData(): Promise<InventoryPageData> {
  const [inventoryResult, { rewards }, user, tTiers, tTiersProductivity] =
    await Promise.all([
      fetchRawInventoryItemsWithStatus(),
      getRewardsData(),
      getCurrentUser(),
      getTranslations("rewards.mysteryBox.tiers"),
      getTranslations("rewards.mysteryBox.tiersProductivity"),
    ]);
  if (inventoryResult.error) {
    return { items: [], error: true };
  }
  const activeTierTranslator =
    user?.experienceMode === "GAMIFIED" ? tTiers : tTiersProductivity;
  const items = mapAndGroupInventory(
    inventoryResult.items,
    rewards,
    createBuiltInDropDescriptionResolver(activeTierTranslator),
  );
  return { items, error: false };
}
