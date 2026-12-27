import { getRarityTheme } from "@/constants/achievements";
import { FOCUS_REWARD_RULES } from "@/constants/focusRules";
import {
  COUPON_PACKAGE_OPTIONS,
  MYSTERY_BOX_TIERS,
  SINGLE_USE_TIER_OPTIONS,
} from "@/constants/reward";
import { DIFFICULTY_REWARDS, HABIT_IMPORTANCE_REWARDS } from "@/constants/task";
import { type AppLocale, toIntlLocale } from "@/i18n/config";
import rewardsEn from "@/messages/en/rewards.json";
import type { HelpTableEntry } from "@/types/help";
import type { AchievementRarity } from "@/types/showcase";
import { formatCoins } from "@/utils";
import {
  LEVEL_TITLES_EN,
  LEVEL_TITLES_PRODUCTIVITY_EN,
  LEVEL_TITLES_PRODUCTIVITY_PT,
  USER_LEVELS,
} from "@/utils/levels";
import { DAILY_PRODUCTIVE_COINS_BENCHMARK } from "@/utils/rewardEconomy";

interface LevelProgressionMeta {
  tasksEstimate: string;
  timeEstimate: string;
}

const LEVEL_PROGRESSION_META: Record<
  AppLocale,
  Record<string, LevelProgressionMeta>
> = {
  "pt-BR": {
    NOVICE: {
      tasksEstimate: "Ponto de partida",
      timeEstimate: "Primeiro acesso",
    },
    APPRENTICE: {
      tasksEstimate: "~7 tarefas médias",
      timeEstimate: "1º a 2º dia",
    },
    ADVENTURER: {
      tasksEstimate: "~20 tarefas médias",
      timeEstimate: "1ª semana",
    },
    CHALLENGER: {
      tasksEstimate: "~50 tarefas médias",
      timeEstimate: "2 a 3 semanas",
    },
    AMATEUR: {
      tasksEstimate: "~100 tarefas médias",
      timeEstimate: "1 mês de consistência",
    },
    PROFESSIONAL: {
      tasksEstimate: "~200 tarefas médias",
      timeEstimate: "Trimestral",
    },
    EXPERT: {
      tasksEstimate: "~400 tarefas médias",
      timeEstimate: "Semestral",
    },
    VETERAN: {
      tasksEstimate: "~800 tarefas médias",
      timeEstimate: "Maturidade alta",
    },
    MASTER: {
      tasksEstimate: "~1.600 tarefas médias",
      timeEstimate: "Constância rigorosa",
    },
    LEGEND: {
      tasksEstimate: "+4.000 tarefas médias",
      timeEstimate: "Mais de 1 ano diário",
    },
  },
  en: {
    NOVICE: { tasksEstimate: "Starting point", timeEstimate: "First login" },
    APPRENTICE: {
      tasksEstimate: "~7 medium tasks",
      timeEstimate: "Day 1 to 2",
    },
    ADVENTURER: { tasksEstimate: "~20 medium tasks", timeEstimate: "Week 1" },
    CHALLENGER: {
      tasksEstimate: "~50 medium tasks",
      timeEstimate: "2 to 3 weeks",
    },
    AMATEUR: {
      tasksEstimate: "~100 medium tasks",
      timeEstimate: "1 month of consistency",
    },
    PROFESSIONAL: {
      tasksEstimate: "~200 medium tasks",
      timeEstimate: "Quarterly",
    },
    EXPERT: { tasksEstimate: "~400 medium tasks", timeEstimate: "Semiannual" },
    VETERAN: {
      tasksEstimate: "~800 medium tasks",
      timeEstimate: "High maturity",
    },
    MASTER: {
      tasksEstimate: "~1,600 medium tasks",
      timeEstimate: "Rigorous consistency",
    },
    LEGEND: {
      tasksEstimate: "4,000+ medium tasks",
      timeEstimate: "Over 1 year daily",
    },
  },
};

const MYSTERY_BOX_PACKAGE_LABELS: Record<AppLocale, Record<string, string>> = {
  "pt-BR": {
    BASIC: "Básico",
    PREMIUM: "Premium",
    EPIC: "Épico",
    LEGENDARY: "Lendário",
  },
  en: {
    BASIC: "Basic",
    PREMIUM: "Premium",
    EPIC: "Epic",
    LEGENDARY: "Legendary",
  },
};

type TierDrops = Record<string, { label: string }>;

function getEnglishTierDropLabel(tierKey: string, index: number): string {
  const tiers = rewardsEn.mysteryBox.tiers as Record<
    string,
    { drops: TierDrops }
  >;
  return tiers[tierKey]?.drops[String(index)]?.label ?? "";
}

interface DifficultyCopyItem {
  key: keyof typeof DIFFICULTY_REWARDS;
  label: string;
  description: string;
}

interface AchievementRarityCopyItem {
  rarity: AchievementRarity;
  label: string;
  countLabel: string;
  examples: string;
}

interface HabitImportanceCopyItem {
  key: keyof typeof HABIT_IMPORTANCE_REWARDS;
  label: string;
  description: string;
}

interface RewardPricingMetaItem {
  modelLabel: string;
  effortEquivalent: string;
  balanceRule: string;
}

interface HelpTablesLocaleCopy {
  experienceModes: {
    title: string;
    description: string;
    columns: [string, string, string, string];
    rows: Array<[string, string, string, string]>;
  };
  difficulties: {
    title: string;
    description: string;
    columns: [string, string, string];
    items: DifficultyCopyItem[];
  };
  taskFocusEffort: {
    title: string;
    description: string;
    columns: [string, string, string, string];
    rows: Array<{
      range: string;
      tierLabel: string;
      difficulty: keyof typeof DIFFICULTY_REWARDS;
      units: number;
      rule: string;
    }>;
  };
  habitImportance: {
    title: string;
    description: string;
    columns: [string, string, string];
    items: HabitImportanceCopyItem[];
  };
  habitDecay: {
    title: string;
    description: string;
    columns: [string, string, string, string];
    rows: Array<[string, string, string, string]>;
  };
  rewardPricing: {
    title: string;
    description: string;
    columns: [string, string, string, string];
    coupons: Record<"30" | "60" | "180" | "480", RewardPricingMetaItem>;
    singleUseBasicPremium: RewardPricingMetaItem;
    singleUseEpicLegendary: RewardPricingMetaItem;
  };
  mysteryBoxes: {
    title: string;
    description: string;
    columns: [string, string, string, string];
  };
  userLevels: {
    title: string;
    description: string;
    columns: [string, string, string, string, string];
  };
  focusRewards: {
    title: string;
    description: string;
    columns: [string, string, string, string];
    shortPomo: [string, string, string];
    standardPomo: [string, string, string];
    deepWorkPomo: [string, string, string];
    stopwatch: [string, string, string];
    safetyLocks: [string, string, string, string];
  };
  achievementRarities: {
    title: string;
    description: string;
    columns: [string, string, string, string];
    items: AchievementRarityCopyItem[];
  };
}

const HELP_TABLES_COPY: Record<AppLocale, HelpTablesLocaleCopy> = {
  "pt-BR": {
    experienceModes: {
      title: "Comparativo: Modo Essencial vs. Modo Aventura",
      description:
        "Os dois modos têm exatamente os mesmos recursos, cálculos e limites — mudam apenas o visual, os nomes e os sons.",
      columns: [
        "Conceito no App",
        "Modo Essencial (Produtividade)",
        "Modo Aventura (RPG)",
        "Equivalência / Regra",
      ],
      rows: [
        [
          "Saldo",
          "Créditos (≈ 4 min de lazer / unid.)",
          "Moedas de Ouro",
          "1 Crédito = 1 Moeda (15 = 1h livre)",
        ],
        [
          "Progresso / Nível",
          "Pontos (pts) & Patentes Profissionais",
          "XP & Patentes de Aventura",
          "1 Ponto = 1 XP (nunca é gasto na Loja)",
        ],
        [
          "Nível de Esforço",
          "Indicador discreto (Trivial a Difícil)",
          "Espadas de Dificuldade",
          "Exatamente o mesmo ganho",
        ],
        [
          "Compromisso Alto",
          "Prazo Rígido / Compromisso Diário",
          "Modo Hardcore",
          "+25% XP / +15% moedas (até 3/dia); atraso paga 75%; falha noturna -50%",
        ],
        [
          "Itens Resgatados",
          "Inventário",
          "Mochila",
          "Mesmos cupons e prêmios pessoais salvos",
        ],
        [
          "Loja de Recompensas",
          "Recompensas diretas + Sorteio de Pausa",
          "Recompensas diretas + Caixas Misteriosas",
          "Troca em 1 clique nas Configurações",
        ],
      ],
    },
    difficulties: {
      title: "Dificuldades e recompensas base",
      description:
        "Ganhos de XP/pts e moedas/créditos conforme o esforço real (cerca de 20 XP/h e 3,33 moedas/h na tarefa). Diárias e Afazeres aceitam bônus automático por tempo focado (até 5x em Diárias e 8x em Afazeres).",
      columns: ["Dificuldade", "Recompensa base", "Exemplos de uso"],
      items: [
        {
          key: "TRIVIAL",
          label: "Trivial (Muito fácil)",
          description:
            "Ações rápidas e quase automáticas (ex: beber água, tomar remédio, arrumar a cama).",
        },
        {
          key: "EASY",
          label: "Fácil",
          description:
            "Tarefas curtas que pedem atenção básica (ex: responder e-mails, ler 10 min, lavar louça).",
        },
        {
          key: "MEDIUM",
          label: "Médio (Padrão)",
          description:
            "A base do dia a dia: 30 a 60 min de esforço moderado (ex: treino, tarefa de trabalho).",
        },
        {
          key: "HARD",
          label: "Difícil",
          description:
            "Esforço intenso (1–2h): estudo pesado, projeto ou prova. Acima de 2h, use a elevação por Foco.",
        },
      ],
    },
    taskFocusEffort: {
      title: "Bônus de esforço por tempo de Foco",
      description:
        "Quando o tempo cronometrado em uma Diária (foco de hoje) ou Afazer (foco acumulado) passa da dificuldade inicial, você pode resgatar a diferença — sem alterar a dificuldade padrão das Diárias. Cada nível Difícil cheio pede +1h30 (20 XP/h e 3,33 moedas/h, mais ~1 moeda/h do Foco ≈ proporção 3,5:1). Acima de 6x em Afazeres, o rendimento cai pela metade (+3h por nível) até o teto de 8x.",
      columns: [
        "Tempo focado",
        "Nível sugerido",
        "Recompensa total",
        "Como funciona",
      ],
      rows: [
        {
          range: "15 – 34 min",
          tierLabel: "Fácil (1x)",
          difficulty: "EASY",
          units: 1,
          rule: "Margem de +15 min acima de Trivial (< 5m).",
        },
        {
          range: "35 – 74 min",
          tierLabel: "Médio (1x)",
          difficulty: "MEDIUM",
          units: 1,
          rule: "Faixa padrão (referência 45m → 20 XP/h • 3,33 moedas/h).",
        },
        {
          range: "1h15 – 2h14",
          tierLabel: "Difícil (1x)",
          difficulty: "HARD",
          units: 1,
          rule: "Bloco intenso base (referência 1h30 → 20 XP/h • 3,33 moedas/h).",
        },
        {
          range: "2h15 – 3h44",
          tierLabel: "Difícil (2x)",
          difficulty: "HARD",
          units: 2,
          rule: "100% da taxa (+1h30 por nível • referência 3h00).",
        },
        {
          range: "3h45 – 5h14",
          tierLabel: "Difícil (3x)",
          difficulty: "HARD",
          units: 3,
          rule: "100% da taxa (+1h30 por nível • referência 4h30).",
        },
        {
          range: "5h15 – 6h44",
          tierLabel: "Difícil (4x)",
          difficulty: "HARD",
          units: 4,
          rule: "100% da taxa (+1h30 por nível • referência 6h00).",
        },
        {
          range: "6h45 – 8h14",
          tierLabel: "Difícil (5x)",
          difficulty: "HARD",
          units: 5,
          rule: "100% da taxa • Teto de Diárias (5x).",
        },
        {
          range: "8h15 – 11h14",
          tierLabel: "Difícil (6x)",
          difficulty: "HARD",
          units: 6,
          rule: "Só Afazeres • Teto de taxa cheia (1 expediente ~8h–9h).",
        },
        {
          range: "11h15 – 14h14",
          tierLabel: "Difícil (7x)",
          difficulty: "HARD",
          units: 7,
          rule: "Só Afazeres • Rendimento reduzido 50% (+3h por nível).",
        },
        {
          range: "14h15+",
          tierLabel: "Difícil (8x)",
          difficulty: "HARD",
          units: 8,
          rule: "Só Afazeres • Rendimento reduzido 50% • Teto máximo.",
        },
      ],
    },
    habitImportance: {
      title: "Hábitos: recompensas base por importância",
      description:
        "Hábitos contínuos (microcomportamentos e controle de impulsos sem agenda fixa) usam Importância (em vez de dificuldade) para definir o valor base da 1ª execução do dia.",
      columns: ["Importância", "Recompensa base (100%)", "Exemplos de uso"],
      items: [
        {
          key: "LOW",
          label: "Baixa",
          description:
            "Microações rápidas (ex: beber água, tomar vitamina/creatina, arrumar a mesa).",
        },
        {
          key: "NORMAL",
          label: "Normal",
          description:
            "Pequenos gatilhos positivos (ex: corrigir postura, alongar 5 min, ler algumas páginas).",
        },
        {
          key: "HIGH",
          label: "Alta",
          description:
            "Controle de impulso intenso (ex: evitar redes pela manhã, banho frio, bloco de questões).",
        },
      ],
    },
    habitDecay: {
      title: "Hábitos: decaimento intradiário (sem punir ofensivas)",
      description:
        "Sua consistência entre dias nunca é punida: a 1ª execução de cada dia paga sempre 100%. Para evitar farm no mesmo dia, repetições extras sofrem redução progressiva até o teto de 8 registros recompensados/dia.",
      columns: [
        "Ordem no dia",
        "Registros positivos (mesmo dia)",
        "% da recompensa",
        "Por que isso acontece",
      ],
      rows: [
        [
          "1º registro",
          "1ª vez no dia",
          "100% da recompensa",
          "Estímulo máximo à consistência diária (dia 1 e dia 365 pagam igual).",
        ],
        [
          "Repetições leves",
          "2ª e 3ª vezes no dia",
          "75% da recompensa",
          "Recompensa prática extra mantendo o equilíbrio do saldo.",
        ],
        [
          "Repetições moderadas",
          "4ª e 5ª vezes no dia",
          "50% da recompensa",
          "Freia o acúmulo artificial sem zerar o incentivo.",
        ],
        [
          "Teto diário",
          "6ª a 8ª vezes no dia (9ª+ = 0%)",
          "25% da recompensa",
          "Protege a economia 3:1; cliques acima de 8 continuam contando na estatística.",
        ],
      ],
    },
    rewardPricing: {
      title: "Preços sugeridos na Loja (proporção 3:1 a 4:1)",
      description:
        "Um dia produtivo costuma render cerca de 15 a 20 moedas/créditos (referência de 15/dia). Os valores sugeridos seguem a proporção de 3 a 4 horas de esforço para 1 hora de descanso.",
      columns: [
        "Tipo / pacote de lazer",
        "Preço sugerido",
        "Esforço equivalente",
        "Como usar",
      ],
      coupons: {
        "30": {
          modelLabel: "Cupom Básico (30 min de lazer)",
          effortEquivalent: "~1h30 a 2h produtivas (ex: 3 tarefas médias)",
          balanceRule:
            "Metade da referência diária (~8) libera 30 min de pausa livre.",
        },
        "60": {
          modelLabel: "Cupom Premium (60 min de lazer)",
          effortEquivalent: "3h a 4h produtivas (~1 dia padrão = 15)",
          balanceRule:
            "Referência oficial: cumprir seu dia rende 1h de lazer sem culpa.",
        },
        "180": {
          modelLabel: "Cupom Épico (180 min / 3h de lazer)",
          effortEquivalent: "~2,5 a 3 dias produtivos",
          balanceRule:
            "Desconto (~11%) para sessões longas de jogos, filmes ou fim de semana.",
        },
        "480": {
          modelLabel: "Cupom Lendário (480 min / 8h livres)",
          effortEquivalent: "~6 a 7 dias bem consistentes",
          balanceRule:
            "Dia livre completo (economia de ~21% frente a blocos avulsos).",
        },
      },
      singleUseBasicPremium: {
        modelLabel: "Uso único: mimo rápido / diário",
        effortEquivalent: "1–2 tarefas médias a 1 dia produtivo",
        balanceRule:
          "Ex: café especial (4), episódio avulso ou doce (15) sem desequilibrar a semana.",
      },
      singleUseEpicLegendary: {
        modelLabel: "Uso único: marco semanal / grande",
        effortEquivalent: "~3–4 dias a ~10 dias de foco",
        balanceRule:
          "Ex: delivery especial, passeio, livro novo (50) ou recompensa maior (150).",
      },
    },
    mysteryBoxes: {
      title: "Caixas Misteriosas e Sorteios de Pausa (chances)",
      description:
        "Cada faixa tem probabilidades equilibradas para trazer surpresa sem desequilibrar seu saldo. O drop bônus de Artefatos (ou Marcos) exige preço mínimo da faixa (5 / 15 / 35 / 80).",
      columns: [
        "Pacote",
        "Custo sugerido",
        "Chances comuns / boas",
        "Chances épicas / lendárias",
      ],
    },
    userLevels: {
      title: "Níveis de usuário e progresso",
      description:
        "Seu XP/pontos acumulado nunca é gasto nem reiniciado ao comprar recompensas. O título acompanha o modo que você escolheu.",
      columns: [
        "Modo Aventura",
        "Modo Essencial",
        "XP / pontos necessários",
        "Tarefas médias estimadas",
        "Tempo estimado",
      ],
    },
    focusRewards: {
      title: "Modo Foco: Pomodoro, Cronômetro e limites",
      description:
        "Sessões de Foco somam XP/pts e uma fração de moedas/créditos, mantendo as tarefas como a principal fonte de saldo.",
      columns: [
        "Modalidade",
        "Duração / ciclo",
        "Recompensa base",
        "Regras e limites",
      ],
      shortPomo: [
        "Pomodoro curto",
        "15 a 24 min",
        "Quebra rápida de inércia (1/3 de 1 tarefa fácil). Exige ciclo completo.",
      ],
      standardPomo: [
        "Pomodoro padrão",
        "25 a 49 min",
        "Bloco clássico de foco (~30%–40% de uma entrega).",
      ],
      deepWorkPomo: [
        "Pomodoro longo",
        "50 min ou mais",
        "Imersão prolongada (40% das moedas e 100% do XP de 1 tarefa média).",
      ],
      stopwatch: [
        "Cronômetro livre",
        "A cada 30 min",
        "Cálculo proporcional contínuo. Limite de 120 min (2h) por sessão.",
      ],
      safetyLocks: [
        "Limites de segurança",
        "Geral",
        "Teto diário: 8h",
        "Mínimo 10m para pontuar. 4h–6h pagam 50%, 6h–8h pagam 25% e acima de 8h paga 0%. Cupons de lazer não pontuam. Registros manuais: máx. 4h, até 7 dias retroativos e sem sobreposição.",
      ],
    },
    achievementRarities: {
      title: "Conquistas, raridades e pontos",
      description:
        "As 63 conquistas permanentes (4.170 pts no total) premiam marcos de execução, ofensivas, foco, economia, organização e descobertas secretas. Até 4 podem ser fixadas na Vitrine.",
      columns: ["Raridade", "Pontos", "Quantidade", "Exemplos de conquistas"],
      items: [
        {
          rarity: "COMMON",
          label: "Comum",
          countLabel: "12 conquistas",
          examples:
            "1ª Tarefa, 10 Tarefas, Ofensivas de 3 e 7 dias, 1ª e 10 Sessões de Foco, 100 Moedas, 1º Resgate, 100 / 300 / 750 XP, 1ª Caixa Misteriosa (Secreta).",
        },
        {
          rarity: "UNCOMMON",
          label: "Incomum",
          countLabel: "14 conquistas",
          examples:
            "50 e 100 Tarefas, 5 Tarefas Difíceis, Ofensivas de 14 e 21 dias, Deep Work de 45m, 25 Pomodoros, 500 Moedas, 25 Resgates, 3.000 XP, 2 Ambientes, Estante Real Completa (4 Destaques), 1º Hardcore (Secreta), 5 Caixas Misteriosas (Secreta).",
        },
        {
          rarity: "RARE",
          label: "Rara",
          countLabel: "18 conquistas",
          examples:
            "250 Tarefas, Checklist Impecável (50), Pontualidade Real (20 Afazeres no Prazo), Ofensivas de 30 e 60 dias, Domínio do Impulso (7 Ciclos sem Recaída), Estado de Fluxo (90m), 10h de Foco, Mira Certeira (10 Metas de Atividade), 1.000 Moedas, Carteira com 500 Moedas, 5 Cupons de Tempo Esgotados, 6.000 / 12.000 XP, Vitrine Personalizada, 10 Hardcore, Coruja da Meia-Noite e Madrugador (Secretas).",
        },
        {
          rarity: "EPIC",
          label: "Épica",
          countLabel: "13 conquistas",
          examples:
            "500 Tarefas, 25 Tarefas Difíceis, Ofensivas de 90 e 180 dias, 50h / 100h de Foco, 100 Pomodoros, 5.000 Moedas, 100 Resgates, 25.000 XP, 1.000 Pontos de Conquista, 50 Hardcore e 25 Caixas Misteriosas (Secretas).",
        },
        {
          rarity: "LEGENDARY",
          label: "Lendária",
          countLabel: "6 conquistas",
          examples:
            "1.000 Tarefas, 100 Tarefas Difíceis, Ofensiva de 365 dias, 200h de Foco, 15.000 Moedas Acumuladas, Patente Lenda (60.000 XP).",
        },
      ],
    },
  },
  en: {
    experienceModes: {
      title: "Comparison: Essential Mode vs. Adventure Mode",
      description:
        "Both modes have the exact same features, math, and limits — only the visuals, wording, and sounds change.",
      columns: [
        "App Concept",
        "Essential Mode (Productivity)",
        "Adventure Mode (RPG)",
        "Equivalence / Rule",
      ],
      rows: [
        [
          "Balance",
          "Credits (≈ 4 min leisure / unit)",
          "Gold Coins",
          "1 Credit = 1 Coin (15 = 1h free)",
        ],
        [
          "Progression / Level",
          "Points (pts) & Professional Ranks",
          "XP & Adventure Ranks",
          "1 Point = 1 XP (never spent in Store)",
        ],
        [
          "Effort Rating",
          "Clean indicators (Trivial to Hard)",
          "Difficulty Swords",
          "Identical payouts",
        ],
        [
          "High Accountability",
          "Strict Deadline / Daily Commitment",
          "Hardcore Mode",
          "+25% XP / +15% coins (up to 3/day); late pays 75%; missed midnight -50%",
        ],
        [
          "Redeemed Items",
          "Inventory",
          "Backpack",
          "Same saved coupons & personal rewards",
        ],
        [
          "Rewards Store",
          "Direct rewards + Break Draws",
          "Direct rewards + Mystery Boxes",
          "1-click switch in Settings",
        ],
      ],
    },
    difficulties: {
      title: "Difficulties and base rewards",
      description:
        "XP/pts and coin/credit payouts based on real effort (~20 XP/h and 3.33 coins/h on tasks). Dailies and To-Dos also support automatic Focus effort upgrades (up to 5x for Dailies and 8x for To-Dos).",
      columns: ["Difficulty", "Base reward", "Usage examples"],
      items: [
        {
          key: "TRIVIAL",
          label: "Trivial (Very easy)",
          description:
            "Quick, almost automatic actions (e.g., drink water, take medicine, make the bed).",
        },
        {
          key: "EASY",
          label: "Easy",
          description:
            "Short tasks needing basic attention (e.g., answer emails, 10 min reading, wash dishes).",
        },
        {
          key: "MEDIUM",
          label: "Medium (Standard)",
          description:
            "The daily baseline: 30 to 60 min of moderate effort (e.g., workout, work task).",
        },
        {
          key: "HARD",
          label: "Hard",
          description:
            "Intense effort (1–2h): deep study, project, or exam. Past 2h, use Focus upgrade.",
        },
      ],
    },
    taskFocusEffort: {
      title: "Effort bonus from Focus time",
      description:
        "When logged focus time on a Daily (today) or To-Do (cumulative) passes its starting difficulty, you can claim the extra difference — without changing a Daily's regular difficulty. Each full Hard tier takes +1h30 (20 XP/h and 3.33 coins/h, plus ~1 coin/h from Focus ≈ 3.5:1). Above 6x on To-Dos, the rate drops to 50% (+3h per tier) up to the 8x cap.",
      columns: [
        "Focused time",
        "Suggested tier",
        "Total reward",
        "How it works",
      ],
      rows: [
        {
          range: "15 – 34 min",
          tierLabel: "Easy (1x)",
          difficulty: "EASY",
          units: 1,
          rule: "+15 min buffer above Trivial (< 5m).",
        },
        {
          range: "35 – 74 min",
          tierLabel: "Medium (1x)",
          difficulty: "MEDIUM",
          units: 1,
          rule: "Standard tier (45m midpoint → 20 XP/h • 3.33 coins/h).",
        },
        {
          range: "1h15 – 2h14",
          tierLabel: "Hard (1x)",
          difficulty: "HARD",
          units: 1,
          rule: "Intense base block (1.5h midpoint → 20 XP/h • 3.33 coins/h).",
        },
        {
          range: "2h15 – 3h44",
          tierLabel: "Hard (2x)",
          difficulty: "HARD",
          units: 2,
          rule: "Full 100% rate (+1h30 per tier • 3h00 midpoint).",
        },
        {
          range: "3h45 – 5h14",
          tierLabel: "Hard (3x)",
          difficulty: "HARD",
          units: 3,
          rule: "Full 100% rate (+1h30 per tier • 4h30 midpoint).",
        },
        {
          range: "5h15 – 6h44",
          tierLabel: "Hard (4x)",
          difficulty: "HARD",
          units: 4,
          rule: "Full 100% rate (+1h30 per tier • 6h00 midpoint).",
        },
        {
          range: "6h45 – 8h14",
          tierLabel: "Hard (5x)",
          difficulty: "HARD",
          units: 5,
          rule: "Full 100% rate • Cap for Dailies (5x).",
        },
        {
          range: "8h15 – 11h14",
          tierLabel: "Hard (6x)",
          difficulty: "HARD",
          units: 6,
          rule: "To-Dos only • Full-rate cap (1 workday ~8h–9h).",
        },
        {
          range: "11h15 – 14h14",
          tierLabel: "Hard (7x)",
          difficulty: "HARD",
          units: 7,
          rule: "To-Dos only • Reduced 50% rate (+3h per tier).",
        },
        {
          range: "14h15+",
          tierLabel: "Hard (8x)",
          difficulty: "HARD",
          units: 8,
          rule: "To-Dos only • Reduced 50% rate • Maximum cap.",
        },
      ],
    },
    habitImportance: {
      title: "Habits: base rewards by importance",
      description:
        "Ongoing habits (unscheduled micro-behaviors and impulse control) use Importance (instead of difficulty) to set the base payout for the 1st log each day.",
      columns: ["Importance", "Base reward (100%)", "Usage examples"],
      items: [
        {
          key: "LOW",
          label: "Low",
          description:
            "Quick micro-actions (e.g., drink water, take vitamins/creatine, tidy desk).",
        },
        {
          key: "NORMAL",
          label: "Normal",
          description:
            "Small positive triggers (e.g., posture check, 5-min stretch, read a few pages).",
        },
        {
          key: "HIGH",
          label: "High",
          description:
            "High-activation impulse control (e.g., no morning social media, cold shower, drill set).",
        },
      ],
    },
    habitDecay: {
      title: "Habits: intraday diminishing returns (streaks never penalized)",
      description:
        "Consistency across days is never penalized: your 1st log each day always pays 100%. To prevent spam farming, extra logs within the same day taper down to a cap of 8 rewarded logs/day.",
      columns: [
        "Daily order",
        "Positive logs (same day)",
        "% of reward",
        "Why it happens",
      ],
      rows: [
        [
          "1st log",
          "1st time today",
          "100% of reward",
          "Full boost for daily consistency (Day 1 and Day 365 pay the same).",
        ],
        [
          "Light repeats",
          "2nd – 3rd times today",
          "75% of reward",
          "Rewards extra practice while keeping your balance healthy.",
        ],
        [
          "Moderate repeats",
          "4th – 5th times today",
          "50% of reward",
          "Curbs artificial farming without removing incentive.",
        ],
        [
          "Daily cap",
          "6th – 8th times today (9th+ = 0%)",
          "25% of reward",
          "Protects the 3:1 economy; logs past 8 still count in statistics.",
        ],
      ],
    },
    rewardPricing: {
      title: "Suggested Store pricing (3:1 to 4:1 ratio)",
      description:
        "A solid productive day earns around 15 to 20 coins/credits (15/day benchmark). Suggested prices follow roughly 3 to 4 hours of effort for 1 hour of rest.",
      columns: [
        "Leisure type / package",
        "Suggested price",
        "Equivalent effort",
        "How to use",
      ],
      coupons: {
        "30": {
          modelLabel: "Basic Coupon (30 min leisure)",
          effortEquivalent: "~1.5h to 2h of effort (~3 medium tasks)",
          balanceRule: "Half the daily benchmark (~8) unlocks a 30-min break.",
        },
        "60": {
          modelLabel: "Premium Coupon (60 min leisure)",
          effortEquivalent: "3h to 4h of effort (~1 standard day = 15)",
          balanceRule:
            "Official benchmark: a solid day earns 1h of guilt-free rest.",
        },
        "180": {
          modelLabel: "Epic Coupon (180 min / 3h leisure)",
          effortEquivalent: "~2.5 to 3 productive days",
          balanceRule:
            "Bundle discount (~11%) for weekend gaming, movies, or longer breaks.",
        },
        "480": {
          modelLabel: "Legendary Coupon (480 min / 8h free)",
          effortEquivalent: "~6 to 7 consistent days",
          balanceRule: "Full day off (~21% savings compared to single blocks).",
        },
      },
      singleUseBasicPremium: {
        modelLabel: "Single-use: quick / daily treat",
        effortEquivalent: "1–2 medium tasks to 1 productive day",
        balanceRule:
          "E.g., specialty coffee (4), one episode, or snack (15) without unbalancing your week.",
      },
      singleUseEpicLegendary: {
        modelLabel: "Single-use: weekly / big milestone",
        effortEquivalent: "~3–4 days to ~10 days of focus",
        balanceRule:
          "E.g., dinner treat, outing, new book (50), or bigger personal reward (150).",
      },
    },
    mysteryBoxes: {
      title: "Mystery Boxes and Break Draws (odds)",
      description:
        "Each tier uses balanced odds to keep draws exciting without throwing off your balance. The bonus Artifact (or Milestone) drop requires the tier minimum price (5 / 15 / 35 / 80).",
      columns: [
        "Package",
        "Suggested cost",
        "Common / good odds",
        "Epic / legendary odds",
      ],
    },
    userLevels: {
      title: "User levels and progression",
      description:
        "Lifetime XP/points are never spent or reset when buying rewards. Rank titles follow your active experience mode.",
      columns: [
        "Adventure Mode",
        "Essential Mode",
        "Required XP / points",
        "Est. medium tasks",
        "Est. time",
      ],
    },
    focusRewards: {
      title: "Focus Mode: Pomodoro, Stopwatch, and limits",
      description:
        "Focus sessions add XP/pts and a small share of coins/credits, keeping tasks as your main source of rewards.",
      columns: ["Mode", "Duration / cycle", "Base reward", "Rules and limits"],
      shortPomo: [
        "Short Pomodoro",
        "15 to 24 min",
        "Quick inertia breaker (1/3 of 1 easy task). Requires a finished cycle.",
      ],
      standardPomo: [
        "Standard Pomodoro",
        "25 to 49 min",
        "Classic focus block (~30%–40% of a task deliverable).",
      ],
      deepWorkPomo: [
        "Long Pomodoro",
        "50 min or more",
        "Deep immersion (40% of coins and 100% of XP of 1 medium task).",
      ],
      stopwatch: [
        "Free Stopwatch",
        "Every 30 min",
        "Continuous proportional payout. Capped at 120 min (2h) per session.",
      ],
      safetyLocks: [
        "Safety limits",
        "General",
        "Daily cap: 8h",
        "Min 10m to score. 4h–6h pay 50%, 6h–8h pay 25%, and past 8h pays 0%. Leisure coupons score 0. Manual logs: max 4h, up to 7 days back, and no overlap.",
      ],
    },
    achievementRarities: {
      title: "Achievements, rarities, and points",
      description:
        "All 63 permanent achievements (4,170 pts total) reward milestones across tasks, streaks, focus, economy, organization, and secret discoveries. Pin up to 4 on your Showcase.",
      columns: ["Rarity", "Points", "Count", "Example achievements"],
      items: [
        {
          rarity: "COMMON",
          label: "Common",
          countLabel: "12 achievements",
          examples:
            "1st Task, 10 Tasks, 3 and 7-day Streaks, 1st and 10 Focus Sessions, 100 Coins, 1st Reward, 100 / 300 / 750 XP, 1st Mystery Box (Secret).",
        },
        {
          rarity: "UNCOMMON",
          label: "Uncommon",
          countLabel: "14 achievements",
          examples:
            "50 and 100 Tasks, 5 Hard Tasks, 14 and 21-day Streaks, 45m Deep Work, 25 Pomodoros, 500 Coins, 25 Rewards, 3,000 XP, 2 Workspaces, Complete Trophy Shelf (4 Highlights), 1st Hardcore (Secret), 5 Mystery Boxes (Secret).",
        },
        {
          rarity: "RARE",
          label: "Rare",
          countLabel: "18 achievements",
          examples:
            "250 Tasks, Flawless Checklist (50), Royal Punctuality (20 On-Time To-Dos), 30 and 60-day Streaks, Impulse Mastery (7 Clean Habit Cycles), 90m Flow State, 10h Focus, Bullseye Focus (10 Activity Goals Met), 1,000 Coins, 500-coin Wallet, 5 Depleted Time Coupons, 6,000 / 12,000 XP, Curated Showcase, 10 Hardcore, Midnight Owl & Early Bird (Secret).",
        },
        {
          rarity: "EPIC",
          label: "Epic",
          countLabel: "13 achievements",
          examples:
            "500 Tasks, 25 Hard Tasks, 90 and 180-day Streaks, 50h / 100h Focus, 100 Pomodoros, 5,000 Coins, 100 Rewards, 25,000 XP, 1,000 Trophy Points, 50 Hardcore & 25 Mystery Boxes (Secret).",
        },
        {
          rarity: "LEGENDARY",
          label: "Legendary",
          countLabel: "6 achievements",
          examples:
            "1,000 Tasks, 100 Hard Tasks, 365-day Streak, 200h Focus, 15,000 Coins Earned, Legend Rank (60,000 XP).",
        },
      ],
    },
  },
};

/**
 * Builds the Help Center reference tables for the requested locale.
 * Cached by `HelpStaticContent` (`"use cache"` + `cacheLife("static")`).
 */
export function buildHelpTables(
  locale: AppLocale,
): Record<string, HelpTableEntry> {
  const copy = HELP_TABLES_COPY[locale];
  const numberLocale = toIntlLocale(locale);
  const coinCreditUnit = locale === "en" ? "Coins/Cr." : "Moedas/Cr.";
  const formatCoinValue = (value: number) => formatCoins(value, { locale });
  const levelProgressionMeta = LEVEL_PROGRESSION_META[locale];
  const mysteryBoxLabels = MYSTERY_BOX_PACKAGE_LABELS[locale];
  const couponPriceByMinutes = (minutes: number, fallback: number) =>
    COUPON_PACKAGE_OPTIONS.find((opt) => opt.suggestedMinutes === minutes)
      ?.suggestedPrice ?? fallback;
  const singleUsePriceById = (
    id: (typeof SINGLE_USE_TIER_OPTIONS)[number]["id"],
  ) =>
    SINGLE_USE_TIER_OPTIONS.find((opt) => opt.id === id)?.suggestedPrice ?? 0;

  return {
    experienceModes: {
      title: copy.experienceModes.title,
      description: copy.experienceModes.description,
      categories: ["OVERVIEW"],
      columns: copy.experienceModes.columns,
      rows: copy.experienceModes.rows,
    },
    difficulties: {
      title: copy.difficulties.title,
      description: copy.difficulties.description,
      categories: ["ECONOMY"],
      columns: copy.difficulties.columns,
      rows: copy.difficulties.items.map((item) => {
        const reward = DIFFICULTY_REWARDS[item.key];
        return [
          item.label,
          `${reward.xp} XP/pts • ${formatCoinValue(reward.gold)} ${coinCreditUnit}`,
          item.description,
        ];
      }),
    },
    taskFocusEffort: {
      title: copy.taskFocusEffort.title,
      description: copy.taskFocusEffort.description,
      categories: ["TASKS", "ECONOMY", "FOCUS"],
      columns: copy.taskFocusEffort.columns,
      rows: copy.taskFocusEffort.rows.map((row) => {
        const reward = DIFFICULTY_REWARDS[row.difficulty];
        return [
          row.range,
          row.tierLabel,
          `${reward.xp * row.units} XP/pts • ${formatCoinValue(reward.gold * row.units)} ${coinCreditUnit}`,
          row.rule,
        ];
      }),
    },
    habitImportance: {
      title: copy.habitImportance.title,
      description: copy.habitImportance.description,
      categories: ["TASKS", "ECONOMY"],
      columns: copy.habitImportance.columns,
      rows: copy.habitImportance.items.map((item) => {
        const reward = HABIT_IMPORTANCE_REWARDS[item.key];
        return [
          item.label,
          `${reward.xp} XP/pts • ${formatCoinValue(reward.gold)} ${coinCreditUnit}`,
          item.description,
        ];
      }),
    },
    habitDecay: {
      title: copy.habitDecay.title,
      description: copy.habitDecay.description,
      categories: ["TASKS", "ECONOMY"],
      columns: copy.habitDecay.columns,
      rows: copy.habitDecay.rows,
    },
    rewardPricing: {
      title: copy.rewardPricing.title,
      description: copy.rewardPricing.description,
      categories: ["REWARDS", "ECONOMY"],
      columns: copy.rewardPricing.columns,
      rows: [
        [
          copy.rewardPricing.coupons["30"].modelLabel,
          `${formatCoinValue(couponPriceByMinutes(30, 8))} ${coinCreditUnit}`,
          copy.rewardPricing.coupons["30"].effortEquivalent,
          copy.rewardPricing.coupons["30"].balanceRule,
        ],
        [
          copy.rewardPricing.coupons["60"].modelLabel,
          `${formatCoinValue(couponPriceByMinutes(60, DAILY_PRODUCTIVE_COINS_BENCHMARK))} ${coinCreditUnit}`,
          copy.rewardPricing.coupons["60"].effortEquivalent,
          copy.rewardPricing.coupons["60"].balanceRule,
        ],
        [
          copy.rewardPricing.coupons["180"].modelLabel,
          `${formatCoinValue(couponPriceByMinutes(180, 40))} ${coinCreditUnit}`,
          copy.rewardPricing.coupons["180"].effortEquivalent,
          copy.rewardPricing.coupons["180"].balanceRule,
        ],
        [
          copy.rewardPricing.coupons["480"].modelLabel,
          `${formatCoinValue(couponPriceByMinutes(480, 95))} ${coinCreditUnit}`,
          copy.rewardPricing.coupons["480"].effortEquivalent,
          copy.rewardPricing.coupons["480"].balanceRule,
        ],
        [
          copy.rewardPricing.singleUseBasicPremium.modelLabel,
          `${formatCoinValue(singleUsePriceById("BASIC"))} / ${formatCoinValue(singleUsePriceById("PREMIUM"))} ${coinCreditUnit}`,
          copy.rewardPricing.singleUseBasicPremium.effortEquivalent,
          copy.rewardPricing.singleUseBasicPremium.balanceRule,
        ],
        [
          copy.rewardPricing.singleUseEpicLegendary.modelLabel,
          `${formatCoinValue(singleUsePriceById("EPIC"))} / ${formatCoinValue(singleUsePriceById("LEGENDARY"))} ${coinCreditUnit}`,
          copy.rewardPricing.singleUseEpicLegendary.effortEquivalent,
          copy.rewardPricing.singleUseEpicLegendary.balanceRule,
        ],
      ],
    },
    mysteryBoxes: {
      title: copy.mysteryBoxes.title,
      description: copy.mysteryBoxes.description,
      categories: ["REWARDS", "ECONOMY"],
      columns: copy.mysteryBoxes.columns,
      rows: MYSTERY_BOX_TIERS.map((tier) => {
        const tierKey = tier.backendPackageLevel;
        const formatDrop = (
          drop: { percentage: number; label: string },
          index: number,
        ) => {
          const dropLabel =
            locale === "en"
              ? getEnglishTierDropLabel(tierKey, index)
              : drop.label;
          return `${drop.percentage}% ${dropLabel}`;
        };

        const commonDrops = tier.dropRates
          .slice(0, 2)
          .map((d, i) => formatDrop(d, i))
          .join(" • ");
        const rareDrops = tier.dropRates
          .slice(2)
          .map((d, i) => formatDrop(d, i + 2))
          .join(" • ");

        return [
          mysteryBoxLabels[tierKey] || tier.name,
          `${formatCoinValue(tier.recommendedPrice)} ${coinCreditUnit}`,
          commonDrops,
          rareDrops,
        ];
      }),
    },
    userLevels: {
      title: copy.userLevels.title,
      description: copy.userLevels.description,
      categories: ["LEVELS"],
      columns: copy.userLevels.columns,
      rows: USER_LEVELS.map((lvl) => {
        const meta = levelProgressionMeta[lvl.tier];
        const adventureTitle =
          locale === "en" ? LEVEL_TITLES_EN[lvl.tier] : lvl.title;
        const productivityTitle =
          locale === "en"
            ? LEVEL_TITLES_PRODUCTIVITY_EN[lvl.tier]
            : LEVEL_TITLES_PRODUCTIVITY_PT[lvl.tier];

        return [
          adventureTitle,
          productivityTitle,
          `${lvl.minXpRequired.toLocaleString(numberLocale)} XP/pts`,
          meta?.tasksEstimate || "-",
          meta?.timeEstimate || "-",
        ];
      }),
    },
    focusRewards: {
      title: copy.focusRewards.title,
      description: copy.focusRewards.description,
      categories: ["FOCUS", "ECONOMY"],
      columns: copy.focusRewards.columns,
      rows: [
        [
          copy.focusRewards.shortPomo[0],
          copy.focusRewards.shortPomo[1],
          `${FOCUS_REWARD_RULES.SHORT_POMO_XP_PER_CYCLE} XP/pts • ${formatCoinValue(FOCUS_REWARD_RULES.SHORT_POMO_COINS_PER_CYCLE)} ${coinCreditUnit}`,
          copy.focusRewards.shortPomo[2],
        ],
        [
          copy.focusRewards.standardPomo[0],
          copy.focusRewards.standardPomo[1],
          `${FOCUS_REWARD_RULES.STANDARD_XP_PER_CYCLE} XP/pts • ${formatCoinValue(FOCUS_REWARD_RULES.STANDARD_COINS_PER_CYCLE)} ${coinCreditUnit}`,
          copy.focusRewards.standardPomo[2],
        ],
        [
          copy.focusRewards.deepWorkPomo[0],
          copy.focusRewards.deepWorkPomo[1],
          `${FOCUS_REWARD_RULES.DEEP_WORK_XP_PER_CYCLE} XP/pts • ${formatCoinValue(FOCUS_REWARD_RULES.DEEP_WORK_COINS_PER_CYCLE)} ${coinCreditUnit}`,
          copy.focusRewards.deepWorkPomo[2],
        ],
        [
          copy.focusRewards.stopwatch[0],
          copy.focusRewards.stopwatch[1],
          `~${FOCUS_REWARD_RULES.STOPWATCH_XP_PER_30_MIN} XP/pts • ${formatCoinValue(FOCUS_REWARD_RULES.STOPWATCH_COINS_PER_30_MIN)} ${coinCreditUnit}`,
          copy.focusRewards.stopwatch[2],
        ],
        copy.focusRewards.safetyLocks,
      ],
    },
    achievementRarities: {
      title: copy.achievementRarities.title,
      description: copy.achievementRarities.description,
      categories: ["LEVELS"],
      columns: copy.achievementRarities.columns,
      rows: copy.achievementRarities.items.map((item) => [
        item.label,
        `+${getRarityTheme(item.rarity).points} pts`,
        item.countLabel,
        item.examples,
      ]),
    },
  };
}
