import { cacheLife, cacheTag } from "next/cache";
import { getServerAuthToken, serverApi } from "@/api/server";
import type { Reward } from "@/types/reward";
import { sortRewardsWithDebtsFirst } from "@/utils/rewardGrouping";
import { mapRewardDtoToReward } from "@/utils/rewardMapper";

export interface RewardsPageData {
  rewards: Reward[];
  error?: boolean;
}

async function fetchRewardsDataCached(): Promise<RewardsPageData> {
  "use cache: private";
  cacheLife("catalog");
  cacheTag("rewards");

  const { data: rewardsData, error } = await serverApi.GET("/rewards");

  if (error || !rewardsData) {
    throw new Error("REWARDS_FETCH_FAILED");
  }

  const rewards = sortRewardsWithDebtsFirst(
    rewardsData
      .map(mapRewardDtoToReward)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
  );

  return { rewards, error: false };
}

/**
 * Carrega e mapeia a lista de recompensas da vitrine ordenadas por orderIndex.
 * Cacheada de forma privada no Router Cache do navegador por 5 minutos (`catalog`).
 * Nunca armazena falhas transitórias ou listas vazias por erro de rede no cache privado.
 */
export async function getRewardsData(): Promise<RewardsPageData> {
  const token = await getServerAuthToken();
  if (!token) {
    return { rewards: [], error: false };
  }

  try {
    return await fetchRewardsDataCached();
  } catch (err) {
    console.error("[RewardService:getRewardsData]", err);
    return { rewards: [], error: true };
  }
}
