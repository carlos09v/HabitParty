import type { LucideIcon } from "lucide-react";
import type { components } from "@/api/schema";
import type { IconOption } from "@/types/ui";

export interface RewardQueueItemDTO {
  id: string;
  rewardId: string;
  title: string;
  url?: string | null;
  completed: boolean;
  trackTime?: boolean;
  trackedSeconds?: number | null;
  completedAt?: string | null;
  orderIndex: number;
  createdAt?: string | null;
}

// 1. DTOs Base (Direto do backend)
export type RewardResponseDTO = components["schemas"]["RewardResponseDTO"] & {
  createdAt?: string | null;
  queueItems?: RewardQueueItemDTO[] | null;
  isGoal?: boolean;
};
export type DebtInterestResponseDTO =
  components["schemas"]["DebtInterestResponseDTO"];
export type PayDebtPartialDTO = components["schemas"]["PayDebtPartialDTO"];
export type DebtPaymentResponseDTO =
  components["schemas"]["DebtPaymentResponseDTO"];
export type CreateRewardDTO = components["schemas"]["CreateRewardDTO"];
export type UpdateRewardDTO = components["schemas"]["UpdateRewardDTO"];
export type UpdateRewardOrderDTO =
  components["schemas"]["UpdateRewardOrderDTO"];
export type MysteryBoxLootItem = components["schemas"]["MysteryBoxLootItem"];

export type MysteryBoxPresetId = "gamer" | "relax" | "gastronomy" | "hobbies";

export interface MysteryBoxPreset {
  id: MysteryBoxPresetId;
  category: RewardCategory;
  icon: LucideIcon;
  tiers: Record<
    "Básico" | "Premium" | "Épico" | "Lendário",
    readonly [MysteryBoxLootItem, MysteryBoxLootItem, MysteryBoxLootItem]
  >;
}

export type PackageMessageKey =
  | "NONE"
  | "BASIC"
  | "PREMIUM"
  | "EPIC"
  | "LEGENDARY";

export type CategoryMessageKey =
  | "NONE"
  | "ENTERTAINMENT"
  | "WELLNESS"
  | "SHOPPING"
  | "DEVELOPMENT"
  | "LUCK"
  | "HOBBIES"
  | "DEBT";

export type RewardTypeMessageKey = "SingleUse" | "TimeBased" | "MysteryBox";

export interface RewardTypeMeta {
  color: string;
  icon: LucideIcon;
}

export type RewardIconOption = IconOption;

export interface MysteryBoxDropRate {
  percentage: number;
  label: string;
  description: string;
  badgeVariant: "emerald" | "amber" | "purple" | "gold";
}

export interface MysteryBoxTier {
  id: "Básico" | "Premium" | "Épico" | "Lendário";
  backendPackageLevel: "BASIC" | "PREMIUM" | "EPIC" | "LEGENDARY";
  name: string;
  recommendedPrice: number;
  subtitle: string;
  concept: string;
  colorName: string;
  icon: LucideIcon;
  badgeClass: string;
  borderClass: string;
  borderSelectedClass: string;
  bgClass: string;
  bgSelectedClass: string;
  textClass: string;
  ringClass: string;
  slotMaxMinutes: readonly [number, number, number];
  dropRates: MysteryBoxDropRate[];
}

export interface CouponPackageOption {
  id: PackageLevel;
  label: string;
  suggestedMinutes?: number;
  suggestedPrice?: number;
  dotColor?: string;
  unselectedClass: string;
  selectedClass: string;
}

export interface SingleUseTierOption {
  id: "BASIC" | "PREMIUM" | "EPIC" | "LEGENDARY";
  packageLevel: PackageLevel;
  suggestedPrice: number;
  dotColor: string;
  unselectedClass: string;
  selectedClass: string;
}

export type RewardType =
  | NonNullable<RewardResponseDTO["type"]>
  | "SingleUse"
  | "TimeBased"
  | "MysteryBox"; // Union com tipos antigos para compatibilidade
export type RewardCategory =
  | NonNullable<RewardResponseDTO["category"]>
  | "Nenhum"
  | "Entretenimento"
  | "Bem-estar"
  | "Compras"
  | "Desenvolvimento"
  | "Sorte"
  | "Hobbies"
  | "Dívida";
export type PackageLevel =
  | NonNullable<RewardResponseDTO["packageLevel"]>
  | "Nenhum"
  | "Básico"
  | "Premium"
  | "Épico"
  | "Lendário"
  | "NONE"
  | "BASIC"
  | "PREMIUM"
  | "EPIC"
  | "LEGENDARY";

// 2. Model UI (Entidade estendida)
export interface Reward
  extends Omit<RewardResponseDTO, "type" | "category" | "packageLevel"> {
  id: string;
  title: string;
  description: string;
  price: number;
  type: RewardType;
  category: RewardCategory;
  packageLevel?: PackageLevel;
  baseDurationMinutes?: number;
  icon?: string;
  lootItems?: MysteryBoxLootItem[];
  hardcoreModeEnabled?: boolean;
  debtInterest?: DebtInterestResponseDTO;
  isGoal?: boolean;
}

// 3. Props e Outros Tipos
export interface CatalogItemVariant {
  id: string;
  packageLevel?: string | null;
  baseDurationMinutes?: number | null;
  price: number;
  isGoal?: boolean;
}

export interface RewardDisplayEntry {
  groupId: string;
  displayTitle: string;
  primaryReward: Reward;
  variants: Reward[];
}

export interface RewardGroupContext {
  groupId: string;
  displayTitle: string;
  variants: Reward[];
}

export interface UpdateRewardGroupVariantDTO {
  id?: string;
  name: string;
  price: number;
  packageLevel: CreateRewardDTO["packageLevel"];
  baseDurationMinutes?: number;
}

export interface UpdateRewardGroupDTO {
  sourceRewardIds: string[];
  baseName: string;
  icon?: string;
  description?: string;
  category: CreateRewardDTO["category"];
  tags?: string[];
  variants: UpdateRewardGroupVariantDTO[];
  deleteRemovedHistory: boolean;
}

export interface RewardCardProps {
  reward: Reward;
  groupId?: string;
  displayTitle?: string;
  variants?: Reward[];
  fullGroupContext?: RewardGroupContext;
  activeVariantId?: string;
  onSelectVariant?: (groupId: string, variantId: string) => void;
  onBuy?: (reward: Reward) => void;
  onPayPartial?: (reward: Reward) => void;
  onEdit?: (reward: Reward, groupContext?: RewardGroupContext) => void;
  onContextMenu?: (
    e: React.MouseEvent,
    reward: Reward,
    groupContext?: RewardGroupContext,
  ) => void;
  canAfford?: boolean;
  currentCoins?: number;
  ownedQuantity?: number;
  isGamified?: boolean;
  isDeleteChecking?: boolean;
  isRedeeming?: boolean;
  isReorderDisabled?: boolean;
  isStoreLocked?: boolean;
  storeLockReason?: string;
  onOpenQueue?: (reward: Reward, groupContext?: RewardGroupContext) => void;
  hasGoalVariant?: boolean;
  onSetGoal?: (reward: Reward) => void;
  onClearGoal?: () => void;
}

export interface RouletteItem {
  id: string;
  name: string;
  icon: string;
  minutes: number | null;
  badgeVariant: "emerald" | "amber" | "purple" | "gold";
  badgeLabel: string;
}

export type {
  ItemCatalogFilterState,
  SelectOption,
} from "@/types/ui";

// 4. Contrato unificado de Estimativa de Recompensas (Foco + Tarefas)
export interface RewardEstimateNotice {
  tone: "info" | "warning" | "success";
  title: string;
  message: string;
}

export interface RewardEstimateBreakdownItem {
  label: string;
  value: string;
}

export interface RewardEstimate {
  gold: number;
  xp: number;
  status?: "full" | "reduced" | "boosted" | "none";
  zeroReason?: string;
  notices?: RewardEstimateNotice[];
  breakdown?: RewardEstimateBreakdownItem[];
  stageLabel?: string;
}
