import {
  BookOpen,
  Coffee,
  Crown,
  Gamepad2,
  Gift,
  Package,
  Pizza,
  Sparkles,
} from "lucide-react";
import type { AppLocale } from "@/i18n/config";
import type {
  MysteryBoxDropRate,
  MysteryBoxLootItem,
  MysteryBoxPreset,
  MysteryBoxPresetId,
  MysteryBoxTier,
  PackageMessageKey,
  RouletteItem,
} from "@/types/reward";

/**
 * Probabilidade bônus (%) de drop de Artefato de Exploração ao abrir uma Caixa Misteriosa.
 * Espelha `MysteryBoxArtifactDropTable.java` no backend (nunca substitui o prêmio principal).
 */
export const MYSTERY_BOX_ARTIFACT_DROP_CHANCE: Readonly<
  Record<PackageMessageKey, number>
> = {
  NONE: 5,
  BASIC: 5,
  PREMIUM: 15,
  EPIC: 28,
  LEGENDARY: 50,
};

export const MYSTERY_BADGE_VARIANT_CLASSES: Record<
  MysteryBoxDropRate["badgeVariant"],
  string
> = {
  emerald:
    "bg-emerald-500/15 text-emerald-800 border-emerald-500/35 dark:bg-success-500/20 dark:text-success-300 dark:border-success-500/30",
  amber:
    "bg-amber-500/15 text-amber-800 border-amber-500/35 dark:bg-warning-500/20 dark:text-warning-400 dark:border-warning-500/30",
  gold: "bg-amber-500/20 text-amber-900 border-amber-500/45 dark:bg-gold/20 dark:text-gold dark:border-gold/40",
  purple:
    "bg-purple-500/15 text-purple-800 border-purple-500/35 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30",
};

/**
 * Resolve as classes de badge (modo claro + escuro) para uma variante de raridade/chance da Caixa Misteriosa.
 */
export function getMysteryBadgeVariantClass(
  variant?: MysteryBoxDropRate["badgeVariant"],
): string {
  if (!variant) return MYSTERY_BADGE_VARIANT_CLASSES.purple;
  return (
    MYSTERY_BADGE_VARIANT_CLASSES[variant] ??
    MYSTERY_BADGE_VARIANT_CLASSES.purple
  );
}

export const MYSTERY_BADGE_TEXT_CLASSES: Record<
  MysteryBoxDropRate["badgeVariant"],
  string
> = {
  emerald: "text-success-300 dark:text-success-400",
  amber: "text-gold-ink dark:text-amber-400",
  gold: "text-gold-ink dark:text-gold",
  purple: "text-magenta dark:text-fuchsia-300",
};

/**
 * Resolve apenas a cor de texto para porcentagens de chance em listagens sem pílula de fundo.
 */
export function getMysteryBadgeTextClass(
  variant?: MysteryBoxDropRate["badgeVariant"],
): string {
  if (!variant) return MYSTERY_BADGE_TEXT_CLASSES.gold;
  return MYSTERY_BADGE_TEXT_CLASSES[variant] ?? MYSTERY_BADGE_TEXT_CLASSES.gold;
}

export const MYSTERY_BOX_TIERS: readonly MysteryBoxTier[] = [
  {
    id: "Básico",
    backendPackageLevel: "BASIC",
    name: "Caixa Básica",
    recommendedPrice: 5,
    subtitle: "Pausas Diárias & Mimos Rápidos",
    concept:
      "Micro-recompensas para manter o ritmo sem culpa e sem desbalancear o saldo.",
    colorName: "Verde Esmeralda",
    icon: Package,
    badgeClass:
      "text-success-300 bg-emerald-500/15 border-emerald-500/35 dark:text-success-400 dark:bg-success-500/15 dark:border-success-500/30",
    borderClass: "border-success-500/30 hover:border-success-500/60",
    borderSelectedClass:
      "border-success-500 ring-2 ring-success-500/30 shadow-sm dark:ring-success-500/50 dark:shadow-[0_0_20px_rgba(0,201,80,0.3)]",
    bgClass:
      "bg-linear-to-b from-success-500/[0.06] to-transparent hover:from-success-500/12",
    bgSelectedClass: "bg-linear-to-b from-success-500/15 to-success-500/[0.06]",
    textClass: "text-success-300 dark:text-success-400",
    glowClass: "dark:shadow-[0_0_12px_rgba(0,201,80,0.2)]",
    ringClass: "ring-success-500",
    accentGlow: "rgba(0, 201, 80, 0.4)",
    slotMaxMinutes: [15, 25, 45],
    dropRates: [
      {
        percentage: 60,
        label: "Pausa Revigorante (10m)",
        description: "Café especial, snack favorito ou pausa curta sem culpa.",
        badgeVariant: "emerald",
      },
      {
        percentage: 30,
        label: "Cupom de Lazer Médio (20m)",
        description: "Leitura de lazer, 1 vídeo curto, música ou podcast.",
        badgeVariant: "amber",
      },
      {
        percentage: 10,
        label: "Sessão Focada de Hobby (40m)",
        description: "40 minutos dedicados ao seu hobby favorito.",
        badgeVariant: "purple",
      },
    ],
  },
  {
    id: "Premium",
    backendPackageLevel: "PREMIUM",
    name: "Caixa Premium",
    recommendedPrice: 15,
    subtitle: "Entretenimento & Sessão de Jogos",
    concept:
      "Recompensa por um ou dois dias de metas cumpridas com excelência.",
    colorName: "Azul Ciano",
    icon: Gift,
    badgeClass:
      "text-sky-700 bg-sky-500/15 border-sky-500/35 dark:text-info dark:bg-info/15 dark:border-info/30",
    borderClass: "border-info/30 hover:border-info/60",
    borderSelectedClass:
      "border-info ring-2 ring-info/30 shadow-sm dark:ring-info/50 dark:shadow-[0_0_20px_rgba(0,194,255,0.3)]",
    bgClass:
      "bg-linear-to-b from-info/[0.06] to-transparent hover:from-info/12",
    bgSelectedClass: "bg-linear-to-b from-info/15 to-info/[0.06]",
    textClass: "text-sky-700 dark:text-info",
    glowClass: "dark:shadow-[0_0_12px_rgba(0,194,255,0.2)]",
    ringClass: "ring-info",
    accentGlow: "rgba(0, 194, 255, 0.4)",
    slotMaxMinutes: [45, 75, 120],
    dropRates: [
      {
        percentage: 50,
        label: "Sessão de Videogame (35m)",
        description: "Partida rápida ou 1 episódio de série/anime.",
        badgeVariant: "emerald",
      },
      {
        percentage: 35,
        label: "Vale-Lazer Estendido (60m)",
        description: "1 hora cheia de entretenimento ou lanche comemorativo.",
        badgeVariant: "amber",
      },
      {
        percentage: 15,
        label: "Noite Gamer / Cinema (100m)",
        description: "1h 40m de lazer ininterrupto e sem culpa.",
        badgeVariant: "purple",
      },
    ],
  },
  {
    id: "Épico",
    backendPackageLevel: "EPIC",
    name: "Caixa Épica",
    recommendedPrice: 35,
    subtitle: "Grande Conquista da Semana",
    concept:
      "Recompensa substancial de final de semana para coroar dias consistentes.",
    colorName: "Magenta Radiante",
    icon: Sparkles,
    badgeClass:
      "text-magenta dark:text-fuchsia-300 bg-magenta/10 border-magenta/30 dark:bg-magenta/15 dark:border-magenta/30",
    borderClass: "border-magenta/30 hover:border-magenta/60",
    borderSelectedClass:
      "border-magenta ring-2 ring-magenta/30 shadow-sm dark:ring-magenta/50 dark:shadow-[0_0_20px_rgba(237,43,229,0.35)]",
    bgClass:
      "bg-linear-to-b from-magenta/[0.06] to-transparent hover:from-magenta/12",
    bgSelectedClass: "bg-linear-to-b from-magenta/15 to-magenta/[0.06]",
    textClass: "text-magenta dark:text-fuchsia-300",
    glowClass: "dark:shadow-[0_0_15px_rgba(237,43,229,0.25)]",
    ringClass: "ring-magenta",
    accentGlow: "rgba(237, 43, 229, 0.45)",
    slotMaxMinutes: [105, 165, 240],
    dropRates: [
      {
        percentage: 50,
        label: "Bloco Estendido de Lazer (90m)",
        description: "1h 30m de jogos favoritos, maratona ou passeio externo.",
        badgeVariant: "emerald",
      },
      {
        percentage: 35,
        label: "Noite Livre Completa (150m)",
        description: "2h 30m livres ou livro/jogo na promoção.",
        badgeVariant: "amber",
      },
      {
        percentage: 15,
        label: "Tarde Inteira de Desconexão (240m)",
        description: "4 horas de descanso merecido e recarga total de ânimo.",
        badgeVariant: "purple",
      },
    ],
  },
  {
    id: "Lendário",
    backendPackageLevel: "LEGENDARY",
    name: "Caixa Lendária",
    recommendedPrice: 80,
    subtitle: "O Santo Graal da Produtividade",
    concept:
      "O ápice de semanas de disciplina e ofensivas intactas. Um marco memorável.",
    colorName: "Dourado Nobre",
    icon: Crown,
    badgeClass:
      "text-gold-ink bg-amber-500/15 border-amber-500/35 dark:text-gold dark:bg-gold/15 dark:border-gold/30",
    borderClass:
      "border-amber-500/40 hover:border-amber-500/75 dark:border-gold/40 dark:hover:border-gold/80",
    borderSelectedClass:
      "border-amber-500 ring-2 ring-amber-500/30 shadow-sm dark:border-gold dark:ring-gold/50 dark:shadow-glow-gold-md",
    bgClass:
      "bg-linear-to-b from-amber-500/[0.06] to-transparent hover:from-amber-500/12 dark:from-gold/[0.06] dark:hover:from-gold/12",
    bgSelectedClass:
      "bg-linear-to-b from-amber-500/15 to-amber-500/[0.06] dark:from-gold/15 dark:to-gold/[0.06]",
    textClass: "text-gold-ink dark:text-gold",
    glowClass: "shadow-glow-gold-xs",
    ringClass: "ring-gold",
    accentGlow: "color-mix(in srgb, var(--color-gold) 50%, transparent)",
    slotMaxMinutes: [210, 360, 480],
    dropRates: [
      {
        percentage: 60,
        label: "Day-Off Parcial de Elite (180m)",
        description: "3 horas dedicadas aos seus hobbies com dever cumprido.",
        badgeVariant: "emerald",
      },
      {
        percentage: 30,
        label: "Day-Off Integral (360m)",
        description:
          "6 horas de folga para descanso, lazer ou projeto pessoal.",
        badgeVariant: "amber",
      },
      {
        percentage: 10,
        label: "Celebração Absoluta (Jackpot Supremo)",
        description:
          "Final de semana livre + autorização para grande mimo real.",
        badgeVariant: "gold",
      },
    ],
  },
] as const;

export const ROULETTE_CARD_WIDTH = 132;
export const ROULETTE_CARD_GAP = 12;
export const ROULETTE_TOTAL_CARD_WIDTH =
  ROULETTE_CARD_WIDTH + ROULETTE_CARD_GAP;
export const ROULETTE_TRACK_LENGTH = 45;
export const ROULETTE_WINNING_INDEX = 32;

export const DEFAULT_MYSTERY_BOX_LOOT: Record<
  "Básico" | "Premium" | "Épico" | "Lendário",
  readonly [MysteryBoxLootItem, MysteryBoxLootItem, MysteryBoxLootItem]
> = {
  Básico: [
    { name: "Pausa Revigorante", icon: "coffee", minutes: 10 },
    { name: "Cupom de Lazer Médio", icon: "music", minutes: 20 },
    { name: "Sessão Focada de Hobby", icon: "book", minutes: 40 },
  ],
  Premium: [
    { name: "Sessão de Videogame", icon: "gamepad", minutes: 35 },
    { name: "Vale-Lazer Estendido", icon: "pizza", minutes: 60 },
    { name: "Noite Gamer / Cinema", icon: "clapperboard", minutes: 100 },
  ],
  Épico: [
    { name: "Bloco Estendido de Lazer", icon: "gamepad", minutes: 90 },
    { name: "Noite Livre Completa", icon: "ticket", minutes: 150 },
    { name: "Tarde de Desconexão", icon: "sparkles", minutes: 240 },
  ],
  Lendário: [
    { name: "Day-Off Parcial de Elite", icon: "party", minutes: 180 },
    { name: "Day-Off Integral", icon: "sparkles", minutes: 360 },
    { name: "Celebração Absoluta", icon: "gift", minutes: null },
  ],
};

export const DEFAULT_MYSTERY_BOX_LOOT_EN: Record<
  "Básico" | "Premium" | "Épico" | "Lendário",
  readonly [MysteryBoxLootItem, MysteryBoxLootItem, MysteryBoxLootItem]
> = {
  Básico: [
    { name: "Refreshing Break", icon: "coffee", minutes: 10 },
    { name: "Medium Leisure Coupon", icon: "music", minutes: 20 },
    { name: "Focused Hobby Session", icon: "book", minutes: 40 },
  ],
  Premium: [
    { name: "Gaming Session", icon: "gamepad", minutes: 35 },
    { name: "Extended Leisure Pass", icon: "pizza", minutes: 60 },
    { name: "Gamer / Movie Night", icon: "clapperboard", minutes: 100 },
  ],
  Épico: [
    { name: "Extended Leisure Block", icon: "gamepad", minutes: 90 },
    { name: "Full Free Evening", icon: "ticket", minutes: 150 },
    { name: "Unplug Afternoon", icon: "sparkles", minutes: 240 },
  ],
  Lendário: [
    { name: "Elite Half-Day Off", icon: "party", minutes: 180 },
    { name: "Full Day Off", icon: "sparkles", minutes: 360 },
    { name: "Ultimate Celebration", icon: "gift", minutes: null },
  ],
};

export function getLocalizedDefaultMysteryBoxLoot(
  tierId: "Básico" | "Premium" | "Épico" | "Lendário",
  locale: AppLocale = "pt-BR",
): readonly [MysteryBoxLootItem, MysteryBoxLootItem, MysteryBoxLootItem] {
  const table =
    locale === "en" ? DEFAULT_MYSTERY_BOX_LOOT_EN : DEFAULT_MYSTERY_BOX_LOOT;
  return table[tierId] || table.Básico;
}

/**
 * Pool padrão da roleta derivado diretamente de `DEFAULT_MYSTERY_BOX_LOOT` e `MYSTERY_BOX_TIERS`,
 * garantindo fonte única de verdade entre o editor de loot e a animação da roleta.
 */
export const MYSTERY_BOX_ROULETTE_POOLS: Record<string, RouletteItem[]> =
  Object.fromEntries(
    MYSTERY_BOX_TIERS.map((tier) => {
      const prefix = tier.backendPackageLevel[0].toLowerCase();
      const defaultLoot = DEFAULT_MYSTERY_BOX_LOOT[tier.id];
      const pool: RouletteItem[] = defaultLoot.map((loot, idx) => {
        const dropRate = tier.dropRates[idx] ?? tier.dropRates[0];
        return {
          id: `${prefix}${idx + 1}`,
          name: loot.name,
          icon: loot.icon || "gift",
          minutes: loot.minutes ?? null,
          badgeVariant: dropRate.badgeVariant,
          badgeLabel: `${dropRate.percentage}% Drop`,
        };
      });
      return [tier.id, pool];
    }),
  );

export const MYSTERY_BOX_PRESETS: readonly MysteryBoxPreset[] = [
  {
    id: "gamer",
    category: "Entretenimento",
    icon: Gamepad2,
    tiers: {
      Básico: [
        { name: "Vídeo de Gameplay", icon: "tv", minutes: 10 },
        { name: "Partida Casual", icon: "gamepad", minutes: 20 },
        { name: "Sessão Ranqueada", icon: "sparkles", minutes: 45 },
      ],
      Premium: [
        {
          name: "1 Episódio de Série / Anime",
          icon: "clapperboard",
          minutes: 40,
        },
        { name: "Jogatina com Amigos", icon: "gamepad", minutes: 70 },
        { name: "Maratona Gamer / Filme", icon: "tv", minutes: 110 },
      ],
      Épico: [
        { name: "Sessão Coop Estendida", icon: "gamepad", minutes: 90 },
        { name: "Maratona de Série", icon: "clapperboard", minutes: 150 },
        { name: "Noite Gamer Livre", icon: "party", minutes: 240 },
      ],
      Lendário: [
        { name: "Tarde Gamer Completa", icon: "gamepad", minutes: 180 },
        { name: "Day-Off de Lançamento", icon: "sparkles", minutes: 360 },
        { name: "Jogo Novo na Promoção", icon: "shopping", minutes: null },
      ],
    },
  },
  {
    id: "relax",
    category: "Bem-estar",
    icon: Coffee,
    tiers: {
      Básico: [
        { name: "Café ou Chá Especial", icon: "coffee", minutes: null },
        { name: "Pausa Musical / Meditação", icon: "headphones", minutes: 20 },
        { name: "Cochilo Revigorante", icon: "sparkles", minutes: 40 },
      ],
      Premium: [
        { name: "Banho Relaxante & Skincare", icon: "sparkles", minutes: null },
        { name: "Caminhada ao Ar Livre", icon: "headphones", minutes: 60 },
        { name: "Sessão de Filme no Sofá", icon: "tv", minutes: 100 },
      ],
      Épico: [
        { name: "Manhã ou Tarde Sem Pressa", icon: "coffee", minutes: 90 },
        { name: "Spa Day em Casa", icon: "sparkles", minutes: 150 },
        { name: "Desconexão Digital Total", icon: "book", minutes: 240 },
      ],
      Lendário: [
        { name: "Meio Período Off", icon: "party", minutes: 180 },
        { name: "Day-Off de Descanso Total", icon: "sparkles", minutes: 360 },
        { name: "Massagem ou Passeio Especial", icon: "gift", minutes: null },
      ],
    },
  },
  {
    id: "gastronomy",
    category: "Compras",
    icon: Pizza,
    tiers: {
      Básico: [
        { name: "Doce ou Chocolate Favorito", icon: "gift", minutes: null },
        { name: "Café Gelado / Capuccino", icon: "coffee", minutes: null },
        { name: "Lanche Especial da Tarde", icon: "pizza", minutes: 30 },
      ],
      Premium: [
        { name: "Açaí ou Sobremesa", icon: "sparkles", minutes: null },
        { name: "Pedir Delivery Favorito", icon: "pizza", minutes: null },
        { name: "Jantar + Filme Especial", icon: "utensils", minutes: 100 },
      ],
      Épico: [
        { name: "Noite da Pizza / Hambúrguer", icon: "pizza", minutes: null },
        { name: "Saída para Cafeteria / Bar", icon: "beer", minutes: 150 },
        { name: "Jantar Comemorativo", icon: "utensils", minutes: null },
      ],
      Lendário: [
        { name: "Brunch ou Almoço Especial", icon: "utensils", minutes: 180 },
        { name: "Restaurante dos Sonhos", icon: "sparkles", minutes: null },
        { name: "Experiência Gastronômica VIP", icon: "gift", minutes: null },
      ],
    },
  },
  {
    id: "hobbies",
    category: "Hobbies",
    icon: BookOpen,
    tiers: {
      Básico: [
        { name: "Ouvir Álbum / Podcast", icon: "music", minutes: 15 },
        { name: "Capítulo de Livro / Mangá", icon: "book", minutes: 25 },
        {
          name: "Prática de Instrumento / Arte",
          icon: "sparkles",
          minutes: 45,
        },
      ],
      Premium: [
        { name: "Leitura Imersiva", icon: "book", minutes: 45 },
        { name: "Projeto Pessoal Criativo", icon: "sparkles", minutes: 75 },
        { name: "Sessão de Música / Pintura", icon: "music", minutes: 110 },
      ],
      Épico: [
        { name: "Imersão em Hobby Favorito", icon: "book", minutes: 90 },
        { name: "Tarde Criativa Livre", icon: "sparkles", minutes: 150 },
        {
          name: "Comprar Livro ou Material",
          icon: "shopping",
          minutes: null,
        },
      ],
      Lendário: [
        { name: "Maratona de Hobby (3h)", icon: "book", minutes: 180 },
        { name: "Dia Inteiro para Projetos", icon: "sparkles", minutes: 360 },
        { name: "Item de Colecionador / Curso", icon: "gift", minutes: null },
      ],
    },
  },
] as const;

const MYSTERY_BOX_PRESETS_EN: Record<
  MysteryBoxPresetId,
  Record<
    "Básico" | "Premium" | "Épico" | "Lendário",
    readonly [MysteryBoxLootItem, MysteryBoxLootItem, MysteryBoxLootItem]
  >
> = {
  gamer: {
    Básico: [
      { name: "Gameplay Video", icon: "tv", minutes: 10 },
      { name: "Casual Match", icon: "gamepad", minutes: 20 },
      { name: "Ranked Session", icon: "sparkles", minutes: 45 },
    ],
    Premium: [
      {
        name: "1 Episode of Series / Anime",
        icon: "clapperboard",
        minutes: 40,
      },
      { name: "Co-op with Friends", icon: "gamepad", minutes: 70 },
      { name: "Gaming / Movie Marathon", icon: "tv", minutes: 110 },
    ],
    Épico: [
      { name: "Extended Co-op Session", icon: "gamepad", minutes: 90 },
      { name: "Series Binge Session", icon: "clapperboard", minutes: 150 },
      { name: "Free Gamer Night", icon: "party", minutes: 240 },
    ],
    Lendário: [
      { name: "Full Gamer Afternoon", icon: "gamepad", minutes: 180 },
      { name: "Release Day Off", icon: "sparkles", minutes: 360 },
      { name: "New Game on Sale", icon: "shopping", minutes: null },
    ],
  },
  relax: {
    Básico: [
      { name: "Specialty Coffee or Tea", icon: "coffee", minutes: null },
      { name: "Music / Meditation Break", icon: "headphones", minutes: 20 },
      { name: "Power Nap", icon: "sparkles", minutes: 40 },
    ],
    Premium: [
      { name: "Relaxing Bath & Skincare", icon: "sparkles", minutes: null },
      { name: "Outdoor Walk", icon: "headphones", minutes: 60 },
      { name: "Couch Movie Session", icon: "tv", minutes: 100 },
    ],
    Épico: [
      { name: "Unhurried Morning/Afternoon", icon: "coffee", minutes: 90 },
      { name: "At-Home Spa Day", icon: "sparkles", minutes: 150 },
      { name: "Full Digital Detox", icon: "book", minutes: 240 },
    ],
    Lendário: [
      { name: "Half Day Completely Off", icon: "party", minutes: 180 },
      { name: "Full Rest Day Off", icon: "sparkles", minutes: 360 },
      { name: "Massage or Special Outing", icon: "gift", minutes: null },
    ],
  },
  gastronomy: {
    Básico: [
      { name: "Favorite Sweet or Chocolate", icon: "gift", minutes: null },
      { name: "Iced Coffee / Cappuccino", icon: "coffee", minutes: null },
      { name: "Special Afternoon Snack", icon: "pizza", minutes: 30 },
    ],
    Premium: [
      { name: "Dessert or Acai Bowl", icon: "sparkles", minutes: null },
      { name: "Order Favorite Delivery", icon: "pizza", minutes: null },
      { name: "Dinner + Special Movie", icon: "utensils", minutes: 100 },
    ],
    Épico: [
      { name: "Pizza / Burger Night", icon: "pizza", minutes: null },
      { name: "Cafe or Bar Outing", icon: "beer", minutes: 150 },
      { name: "Celebration Dinner", icon: "utensils", minutes: null },
    ],
    Lendário: [
      { name: "Special Brunch or Lunch", icon: "utensils", minutes: 180 },
      { name: "Dream Restaurant Visit", icon: "sparkles", minutes: null },
      { name: "VIP Dining Experience", icon: "gift", minutes: null },
    ],
  },
  hobbies: {
    Básico: [
      { name: "Listen to Album / Podcast", icon: "music", minutes: 15 },
      { name: "Book / Manga Chapter", icon: "book", minutes: 25 },
      { name: "Instrument / Art Practice", icon: "sparkles", minutes: 45 },
    ],
    Premium: [
      { name: "Immersive Reading", icon: "book", minutes: 45 },
      { name: "Creative Side Project", icon: "sparkles", minutes: 75 },
      { name: "Music / Painting Session", icon: "music", minutes: 110 },
    ],
    Épico: [
      { name: "Favorite Hobby Deep Dive", icon: "book", minutes: 90 },
      { name: "Free Creative Afternoon", icon: "sparkles", minutes: 150 },
      { name: "Buy Book or Supplies", icon: "shopping", minutes: null },
    ],
    Lendário: [
      { name: "Hobby Marathon (3h)", icon: "book", minutes: 180 },
      { name: "Full Day for Projects", icon: "sparkles", minutes: 360 },
      { name: "Collector Item / Course", icon: "gift", minutes: null },
    ],
  },
};

export function getLocalizedMysteryBoxPresetSlots(
  presetId: MysteryBoxPresetId,
  tierId: "Básico" | "Premium" | "Épico" | "Lendário",
  locale: AppLocale = "pt-BR",
):
  | readonly [MysteryBoxLootItem, MysteryBoxLootItem, MysteryBoxLootItem]
  | null {
  if (locale === "en") {
    const enPreset = MYSTERY_BOX_PRESETS_EN[presetId];
    return enPreset ? enPreset[tierId] || enPreset.Básico : null;
  }
  const ptPreset = MYSTERY_BOX_PRESETS.find((p) => p.id === presetId);
  return ptPreset ? ptPreset.tiers[tierId] || ptPreset.tiers.Básico : null;
}
