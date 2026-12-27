import { HELP_FAQS_EN } from "@/constants/help.en";
import type { AppLocale } from "@/i18n/config";
import type { HelpFaqItem } from "@/types/help";

export const HELP_FAQS: HelpFaqItem[] = [
  {
    id: "philosophy",
    category: "OVERVIEW",
    question: "O que é o HabitParty e como ele funciona?",
    answer:
      "O HabitParty transforma suas tarefas em progresso real e momentos de descanso sem culpa. Cada tarefa concluída ou sessão de foco gera Moedas e XP no Modo Aventura — ou Créditos e Pontos (pts) no Modo Essencial. Depois, você usa esse saldo na Loja para resgatar pausas e recompensas reais que você mesmo definiu (jogar, ver séries, pedir um lanche ou tirar uma folga).",
    tags: [
      "visão geral",
      "gamificação",
      "introdução",
      "filosofia",
      "moedas",
      "créditos",
      "pontos",
    ],
    highlightBadge: "Comece aqui",
    actionLink: { label: "Ir para o Painel", href: "/dashboard" },
  },
  {
    id: "experience-modes",
    category: "OVERVIEW",
    question: "Qual a diferença entre o Modo Essencial e o Modo Aventura?",
    answer:
      "Os dois modos têm exatamente os mesmos recursos, regras, quadros, Foco e recompensas — muda apenas o visual, os nomes e o estilo dos sons:",
    bullets: [
      "Modo Essencial (Produtividade Limpa): Visual sóbrio e direto. Usa Créditos (1 Crédito ≈ 4 min de lazer; 15 Créditos = 1h livre) e Pontos (pts), patentes profissionais (Iniciante a Alta Performance), níveis discretos de esforço, 'Prazo Rígido' / 'Compromisso Diário', Inventário, Sorteio de Pausa na Loja e sons suaves.",
      "Modo Aventura (Imersão RPG): Visual de jogo com feedback comemorativo. Usa Moedas de Ouro e XP, patentes de aventureiro (Novato a Lenda), espadas de dificuldade, Modo Hardcore, Caixas Misteriosas na Loja, Mochila e sons estilo arcade.",
      "Troca livre a qualquer momento: 1 Moeda = 1 Crédito e 1 XP = 1 Ponto. Você escolhe seu estilo no início e pode alternar em Configurações > Aparência > Estilo de Experiência sem perder histórico, nível nem saldo.",
    ],
    tags: [
      "experiência",
      "modo essencial",
      "modo aventura",
      "produtividade",
      "imersão",
      "gamificação",
      "créditos",
      "pontos",
      "moedas",
      "xp",
      "rpg",
      "sorteio de pausa",
      "configurações",
    ],
    highlightBadge: "Experiência",
    actionLink: { label: "Configurar Modo", href: "/settings" },
  },
  {
    id: "task-types",
    category: "TASKS",
    question: "Qual a diferença entre Hábitos, Diárias e Afazeres?",
    answer:
      "Sua rotina é dividida em três tipos complementares, e você pode organizá-los com etiquetas em níveis (ex: 'Estudos > Inglês' usando '>') para filtrar do geral ao específico:",
    bullets: [
      "Hábitos: Microcomportamentos contínuos ou de controle de impulso sem agenda fixa, que podem ser positivos (+), negativos (-) ou mistos. Usam Importância (Baixa, Normal, Alta), pagam 100% na 1ª vez do dia independente da ofensiva e têm decaimento intradiário nas repetições extras (2ª–3ª: 75%, 4ª–5ª: 50%, 6ª–8ª: 25%, 9ª+: 0%).",
      "Diárias: Compromissos agendados nos dias escolhidos com custo contínuo de tempo/energia (ex: academia, praticar música). Renovam automaticamente à meia-noite no seu fuso horário (junto com o checklist), mantêm 100% do valor base e liberam +10% de bônus de consistência conforme a frequência (14 diárias, 8 semanais, 3 mensais ou 2 anuais seguidas).",
      "Afazeres: Tarefas pontuais com prazo de entrega (data e horário gratuitos), lembretes programados, checklists de subtarefas e descrições com texto formatado (listas, negrito e links) de até 2.000 caracteres. No plano Premium, Afazeres também podem ser agendados como Eventos (com início e término ou dia inteiro) e exibem o aviso 'Em andamento' ao vivo.",
    ],
    tags: [
      "tarefas",
      "hábitos",
      "diárias",
      "afazeres",
      "rotina",
      "tags",
      "etiquetas",
      "formatação",
      "subtarefas",
      "checklist",
    ],
    highlightBadge: "Estrutura",
    actionLink: { label: "Ver Minhas Tarefas", href: "/tasks" },
  },
  {
    id: "focus-effort-upgrade",
    category: "TASKS",
    question:
      "O que acontece quando foco mais tempo do que a dificuldade da tarefa?",
    answer:
      "Se o tempo cronometrado no Foco em uma Diária (foco de hoje) ou em um Afazer (tempo acumulado) passar da dificuldade marcada no card, o app detecta automaticamente e permite resgatar a diferença extra — sem você precisar dividir a tarefa em vários cards:",
    bullets: [
      "Progressão justa por tempo: A partir de 1h15 (Difícil 1x) e 2h15 (Difícil 2x), cada nível extra pede +1h30 de foco, mantendo a mesma recompensa por hora das tarefas Médias e Difíceis.",
      "Diárias (até 5x sem alterar sua rotina): Consideram só o foco de hoje e vão até Difícil 5x (6h45+), mantendo o bônus de consistência (+10%) quando ativo e deixando a dificuldade dos próximos dias intacta.",
      "Afazeres (até 6x completo, com bônus reduzido até 8x): Somam o foco acumulado ao longo de vários dias (inclusive se você reabrir um Afazer). Rendem 100% até Difícil 6x (8h15–11h14). Acima disso, cada nível extra exige +3h até o teto de 8x em 14h15+ (máximo de 240 XP/pts e 40 moedas/créditos).",
      "Sem contagem dupla: As sessões usadas para elevar a recompensa ficam vinculadas àquela tarefa e não podem ser reaproveitadas em outro card.",
    ],
    tags: [
      "elevação",
      "esforço",
      "foco",
      "soft cap",
      "teto",
      "6x",
      "8x",
      "reabrir",
      "economia",
    ],
    highlightBadge: "Foco & Tarefas",
    actionLink: { label: "Ver Minhas Tarefas", href: "/tasks" },
  },
  {
    id: "hardcore-mode",
    category: "TASKS",
    question:
      "O que é o Prazo Rígido / Compromisso Diário / Modo Hardcore nas tarefas?",
    answer:
      "É uma trava opcional de responsabilidade para Hábitos, Diárias e Afazeres. O nome acompanha seu modo: 'Prazo Rígido' (em Afazeres) ou 'Compromisso Diário' (em Hábitos e Diárias) no Modo Essencial, e 'Modo Hardcore' no Modo Aventura. Quando ativado:",
    bullets: [
      "Afazeres: A data de entrega vira obrigatória e não pode ser adiada depois de vencer. Entregar atrasado após a multa rende 75% da recompensa base (em vez de 50%).",
      "Bônus por cumprir no prazo (Diárias e Afazeres): +25% XP/pts e +15% Moedas/Créditos calculados sobre a base 1x (somado de forma aditiva ao +10% de consistência da Diária, sem multiplicar sobre elevações por Foco). Limite de até 3 tarefas Hardcore bonificadas por dia.",
      "Compromisso prévio anti-atalho: Para Afazeres, o bônus vale a partir do dia seguinte à ativação. Para Diárias, vale a partir da próxima ocorrência agendada após a ativação.",
      "Penalidade à meia-noite: Se a atividade não for concluída até as 23:59 do dia ou prazo, o app desconta 50% do valor da tarefa em Moedas/XP (Aventura) ou Créditos/Pontos (Essencial).",
      "Hábitos e Diárias: Falhar na rotina marcada reinicia a ofensiva para o Dia 1 e aplica a penalidade. Hábitos não recebem bônus Hardcore.",
      "Quando usar: Reserve para até 3 compromissos inegociáveis do dia ou da semana.",
    ],
    tags: [
      "prazo rígido",
      "hardcore",
      "penalidade",
      "compromisso",
      "disciplina",
      "autossabotagem",
      "prazo fatal",
      "afazeres",
    ],
    highlightBadge: "Disciplina",
  },
  {
    id: "email-reminders-quota",
    category: "TASKS",
    question:
      "Como funcionam os lembretes por e-mail para Afazeres e quais são os limites?",
    answer:
      "Ao criar ou editar um Afazer com prazo, você pode programar alertas (1 dia antes, 2 dias antes, 3 dias antes, 1 semana antes ou data e hora personalizadas). Marcando 'Receber lembrete por e-mail', enviamos o aviso para a sua caixa de entrada no horário escolhido:",
    bullets: [
      "Plano Gratuito: Até 5 Afazeres com lembrete por e-mail ativo ao mesmo tempo e até 20 envios por mês. Ao concluir a tarefa ou enviar o alerta, a vaga é liberada.",
      "Plano Guardião Cósmico (Premium): Até 30 Afazeres ativos ao mesmo tempo e até 100 envios por mês.",
    ],
    tags: [
      "lembretes",
      "e-mail",
      "notificação",
      "afazeres",
      "limites",
      "premium",
      "gratuito",
    ],
    highlightBadge: "Importante",
  },
  {
    id: "economy-inflation",
    category: "ECONOMY",
    question:
      "Por que os valores de moedas são contidos? Como funciona o equilíbrio entre esforço e lazer?",
    answer:
      "A ideia do HabitParty é manter o descanso com valor real. Por isso, um dia produtivo padrão rende cerca de 15 a 20 moedas ou créditos (referência oficial de 15 por dia) — o mesmo valor sugerido para 1 hora de lazer livre na Loja:",
    bullets: [
      "Proporção 3:1 a 4:1: Cerca de 3 a 4 horas de produtividade real (combinando tarefas, hábitos e foco) rendem ~15 moedas/créditos, suficientes para 1 hora de pausa sem culpa. Já ~1h30 a 2h rendem ~8, o suficiente para 30 minutos livres.",
      "Por que não pagar mais? Se tarefas rápidas dessem dezenas de moedas, 1 hora de lazer ficaria barata demais e perderia o sentido de recompensa merecida.",
      "Vale igual nos dois modos: No Modo Essencial, os mesmos valores aparecem como Créditos e Pontos (1 Moeda = 1 Crédito). Ser sincero ao escolher o esforço de cada tarefa é o que faz o sistema funcionar bem.",
    ],
    tags: [
      "economia",
      "matemática",
      "3:1",
      "4:1",
      "dever",
      "recompensa",
      "ouro",
      "créditos",
      "inflação",
      "regras",
    ],
    highlightBadge: "Equilíbrio",
  },
  {
    id: "habit-reset",
    category: "ECONOMY",
    question: "O que acontece se eu quebrar a ofensiva de um hábito?",
    answer:
      "A ofensiva daquele hábito volta para o Dia 1, mas você nunca é punido por manter ofensivas longas: a 1ª execução de cada dia sempre paga 100% do valor base. O decaimento acontece apenas nas repetições extras dentro do mesmo dia (até 8 registros recompensados por dia).",
    tags: ["streak", "ofensiva", "reset", "decaimento", "hábitos"],
  },
  {
    id: "global-streak-recovery",
    category: "ECONOMY",
    question: "Posso recuperar minha Ofensiva Global se eu perder um dia?",
    answer:
      "Sim! Ao chegar a 14 dias seguidos de Ofensiva Global, você libera a Proteção de Ofensiva. Se perder exatamente 1 dia (ontem), aparece uma opção para recuperá-la no card de Ofensiva do Painel até a meia-noite de hoje:",
    bullets: [
      "Custos por faixa: 14–29 dias (25 moedas/créditos), 30–59 dias (40 moedas/créditos), 60–119 dias (60 moedas/créditos) e 120+ dias (80 moedas/créditos).",
      "Cobre só 1 dia perdido: Se passar 2 dias seguidos sem atividade, a ofensiva zera normalmente.",
      "Intervalo entre usos: A proteção pode ser usada 1 vez a cada 14 dias.",
      "Se você já completou 1 tarefa ou 30 min de foco hoje antes de recuperar, sua ofensiva sobe direto para o valor restaurado + 1.",
    ],
    tags: [
      "streak",
      "ofensiva",
      "recuperar",
      "proteção",
      "escudo",
      "moedas",
      "créditos",
      "14 dias",
    ],
    highlightBadge: "A partir de 14 dias",
    actionLink: { label: "Ir para o Painel", href: "/dashboard" },
  },
  {
    id: "rewards-store",
    category: "REWARDS",
    question: "Como funciona a Loja de Recompensas?",
    answer:
      "Você cadastra seus próprios mimos, pausas e momentos de lazer da vida real. Há três tipos de recompensa:",
    bullets: [
      "Uso Único: Itens para aproveitar uma vez (ex: pedir pizza, comprar um livro, tomar um café especial).",
      "Baseado em Tempo: Blocos de tempo livre (ex: 30 minutos de videogame, 1 hora de descanso).",
      "Caixa Misteriosa (Aventura) / Sorteio de Pausa (Essencial): Um sorteio equilibrado que escolhe uma recompensa entre as opções que você cadastrou.",
    ],
    tags: ["loja", "recompensas", "produtos", "tempo", "compras", "sorteio"],
    actionLink: { label: "Explorar a Loja", href: "/rewards" },
  },
  {
    id: "mystery-box-system",
    category: "REWARDS",
    question: "Como funcionam as Caixas Misteriosas e os Sorteios de Pausa?",
    answer:
      "Ao criar ou comprar um sorteio na Loja (Caixa Misteriosa no Modo Aventura ou Sorteio de Pausa no Modo Essencial), você escolhe entre 4 faixas de preço e chances: Básica (5 moedas/créditos), Premium (15 moedas/créditos), Épica (35 moedas/créditos) e Lendária (80 moedas/créditos). O prêmio sorteado vai direto para a sua Mochila ou Inventário. Para concorrer ao drop bônus de Artefatos (ou Marcos), a caixa precisa custar pelo menos o preço mínimo da faixa (5, 15, 35 ou 80 moedas/créditos).",
    tags: [
      "caixa misteriosa",
      "sorteio de pausa",
      "sorteio",
      "roleta",
      "prêmios",
    ],
    actionLink: { label: "Ver na Loja", href: "/rewards" },
  },
  {
    id: "reward-debts-and-hardcore",
    category: "REWARDS",
    question:
      "Como funcionam as Dívidas na Loja, juros diários, abatimento parcial e trava?",
    answer:
      "As Dívidas permitem anotar um lazer ou gasto fora do planejado quando você ainda não tinha saldo — sem ocupar seus espaços normais da vitrine. Elas ficam fixadas no topo até serem pagas e somem automaticamente ao quitar:",
    bullets: [
      "Carência e juros diários: No dia em que a dívida é criada não há juros (0%). A partir do 2º dia no seu fuso horário, entram juros simples diários de +5%/dia (Entretenimento/Uso Único) ou +2,5%/dia (Construtivo), limitados a no máximo +50% do valor original.",
      "Abatimento parcial: Você não precisa juntar tudo de uma vez — clique em 'Abater' para pagar qualquer valor. O pagamento quita primeiro os juros acumulados e depois reduz o valor principal, diminuindo os juros diários dos dias seguintes.",
      "Modo Hardcore / Compromisso Estrito: Ao ativar essa opção em uma dívida, novas compras na Loja ficam travadas até a quitação total. Depois de salva, a trava é definitiva: não dá para desligar, reduzir o valor, baixar os juros nem excluir o card até pagar 100%.",
      "Exceção da Ofensiva Global: Mesmo com a Loja travada por uma dívida, a Recuperação de Ofensiva no Painel continua disponível.",
    ],
    tags: [
      "dívida",
      "dívidas",
      "juros",
      "abatimento",
      "pagamento parcial",
      "hardcore",
      "compromisso estrito",
      "trava da loja",
    ],
    highlightBadge: "Disciplina",
    actionLink: { label: "Gerenciar Dívidas na Loja", href: "/rewards" },
  },
  {
    id: "inventory-usage",
    category: "INVENTORY",
    question: "Para onde vão os itens depois que eu compro na Loja?",
    answer:
      "Tudo o que você compra vai direto para a sua Mochila (Modo Aventura) ou Inventário (Modo Essencial). Lá você acompanha o que tem guardado, marca como usado quando aproveitar no mundo real ou inicia uma sessão de Foco ligada àquele tempo de pausa.",
    tags: ["mochila", "inventário", "consumo", "itens"],
    actionLink: { label: "Abrir Mochila / Inventário", href: "/inventory" },
  },
  {
    id: "focus-sessions",
    category: "FOCUS",
    question: "Como funcionam o Pomodoro e o Cronômetro no Modo Foco?",
    answer:
      "O HabitParty já vem com Pomodoro e cronômetro integrados. Você escolhe a atividade ou tarefa em que vai se concentrar, registra os minutos concluídos no histórico e ganha XP/pontos e moedas/créditos:",
    bullets: [
      "Pomodoro: Ciclos prontos de 15 a 50 min com pausas. Ao terminar o ciclo, você recebe o bônus completo daquele bloco.",
      "Cronômetro livre: Ideal para trabalhar sem ciclos fixos. Recompensa proporcionalmente ao tempo focado, até o limite de 2h por sessão.",
      "Usar itens da Mochila / Inventário: Você pode ativar cupons de tempo comprados na Loja. O timer desconta o tempo disponível, consome o item ao zerar e não gera novos ganhos.",
    ],
    tags: ["foco", "pomodoro", "cronômetro", "estudo", "timer"],
    highlightBadge: "Foco",
    actionLink: { label: "Iniciar Sessão de Foco", href: "/focus" },
  },
  {
    id: "focus-economy",
    category: "FOCUS",
    question: "Quais são os limites de ganho nas sessões de Foco?",
    answer:
      "Para evitar ganhos por timer esquecido ligado e incentivar um ritmo saudável nos dois modos:",
    bullets: [
      "Tempo mínimo: Sessões com menos de 10 minutos não geram pontos nem moedas/créditos.",
      "Limite por sessão (2h): Se o cronômetro ficar rodando por mais tempo, os ganhos contam no máximo até 120 minutos contínuos por sessão.",
      "Limite diário para evitar cansaço (8h): As primeiras 4h de foco do dia pagam 100%; entre 4h e 6h pagam 50%; entre 6h e 8h pagam 25%. Acima de 8h no mesmo dia, o tempo continua registrado nas métricas, mas não gera novos ganhos.",
      "Tempo de lazer não paga: Sessões com cupons da Mochila ou Inventário têm ganho zero.",
      "Registros manuais: Até 4h por sessão, até 7 dias retroativos e sem sobreposição de horário com outro registro.",
    ],
    tags: [
      "foco",
      "economia",
      "teto diário",
      "teto 2h",
      "limite",
      "recompensas",
    ],
  },
  {
    id: "workspaces-concept",
    category: "OVERVIEW",
    question: "O que são Ambientes e como devo organizá-los?",
    answer:
      "Ambientes servem para separar diferentes áreas da sua vida. Você pode ter um para 'Trabalho', outro para 'Estudos' e outro para 'Vida Pessoal'. Cada ambiente tem seu próprio quadro com colunas personalizadas e busca inteligente: ao procurar uma tarefa, avisamos se houver resultados em outro ambiente para você alternar em 1 clique.",
    tags: [
      "ambientes",
      "workspaces",
      "áreas",
      "kanban",
      "organização",
      "busca",
    ],
    actionLink: { label: "Gerenciar Quadro", href: "/tasks" },
  },
  {
    id: "user-plans",
    category: "OVERVIEW",
    question: "Qual a diferença entre a conta Gratuita e o plano Premium?",
    answer:
      "A conta Gratuita já inclui tudo o que você precisa para tarefas, hábitos, saldo, loja e mochila. O plano Guardião Cósmico (Premium) expande limites e libera mais personalização:",
    bullets: [
      "Afazeres como Eventos: Agende tarefas com horário de início e término ou dia inteiro, com aviso 'Em andamento' ao vivo no quadro.",
      "Molduras de avatar: 5 molduras animadas exclusivas para o seu perfil.",
      "Sons ambientes de Foco: Chuva Suave, Cafeteria, Lofi Zen e Fogueira integrados ao timer.",
      "Pacote de ícones VIP: Ícones dourados para colunas, rotinas, foco e loja.",
      "Mais espaço: Até 4 Ambientes (o dobro do gratuito), até 6 colunas por quadro, até 6 atividades de Foco, 100 itens na Mochila/Inventário, até 50 cards na Loja (contra 12 no gratuito, com até 4 pacotes por card) e até 50 itens pendentes na Lista de cada card (contra 25 no gratuito, com registro de tempo no Foco).",
      "7 temas visuais: 4 gratuitos (Dark Cósmico, Cosmic Daylight, Cavaleiro das Trevas e Pergaminho Solar) + 3 VIP (Cyberpunk Neon, Guardião da Floresta e Ouro Real).",
      "Destaque no perfil: Selo VIP de Guardião Cósmico e anel dourado no avatar.",
      "Valores e pagamento: R$ 9,90/mês ou R$ 99,00/ano (~17% de economia), com Cartão de Crédito recorrente ou Pix avulso de 30/365 dias sem renovação automática.",
    ],
    tags: [
      "plano",
      "gratuito",
      "premium",
      "vantagens",
      "benefícios",
      "guardião cósmico",
      "assinatura",
      "pix",
      "molduras",
      "sons ambiente",
      "eventos",
    ],
    highlightBadge: "Planos",
    actionLink: { label: "Ver Planos & Assinatura", href: "/settings" },
  },
  {
    id: "avatar-frames",
    category: "OVERVIEW",
    question:
      "Como funcionam as molduras de avatar e a personalização do perfil?",
    answer:
      "Na sua Vitrine do Perfil, clique no ícone de moldura sobre o avatar para escolher uma moldura circular para sua foto. Contas gratuitas têm a moldura clássica, e assinantes Premium liberam 5 molduras animadas: Guardião Cósmico (dourada), Cyberpunk Neon (ciano e magenta), Fogo da Fênix (chamas), Aura Esmeralda (verde) e Vácuo Ametista (violeta).",
    tags: [
      "molduras",
      "avatar",
      "perfil",
      "personalização",
      "cosméticos",
      "vip",
    ],
    highlightBadge: "Visual",
    actionLink: { label: "Personalizar na Vitrine", href: "/profile" },
  },
  {
    id: "ambient-sounds",
    category: "FOCUS",
    question: "Como funcionam os sons ambientes no Modo Foco?",
    answer:
      "Os sons ambientes são gerados direto no navegador — são leves, não têm atraso e funcionam mesmo offline. Assinantes Premium podem escolher entre quatro opções para manter a concentração:",
    bullets: [
      "Chuva Suave: Som contínuo e leve de chuva para abafar ruídos externos.",
      "Cafeteria: Murmúrio acolhedor que lembra uma cafeteria tranquila.",
      "Lofi Zen: Harmonia suave e constante pensada para foco profundo.",
      "Fogueira: Fundo quente com estalidos sutis de lenha.",
      "Onde ajustar: Ligue e controle o volume em Configurações > Áudio ou direto nos controles de som dentro do Modo Foco.",
    ],
    tags: [
      "sons ambiente",
      "foco",
      "pomodoro",
      "chuva",
      "cafeteria",
      "lofi",
      "fogueira",
      "áudio",
    ],
    highlightBadge: "Foco",
    actionLink: { label: "Configurar Sons & Áudio", href: "/settings" },
  },
  {
    id: "payment-cancellation",
    category: "OVERVIEW",
    question: "Como funcionam o pagamento da assinatura e o cancelamento?",
    answer:
      "Os pagamentos são processados com segurança pela Stripe, em duas opções transparentes:",
    bullets: [
      "Cartão de crédito (recorrente): Renova automaticamente todo mês ou ano. Você cancela quando quiser em Configurações > Perfil > Gerenciar Assinatura, mantendo o acesso até o fim do período pago.",
      "Pix avulso (sem renovação automática): Pagamento único por QR Code que libera 30 dias (mensal) ou 365 dias (anual) de acesso, sem cobranças futuras.",
    ],
    tags: [
      "pagamento",
      "stripe",
      "pix",
      "cancelamento",
      "cartão",
      "assinatura",
    ],
    actionLink: { label: "Gerenciar Assinatura", href: "/settings" },
  },
  {
    id: "premium-expiration-data",
    category: "OVERVIEW",
    question:
      "O que acontece com minhas colunas, ambientes e dados se o Premium expirar?",
    answer:
      "Nada é apagado. Quando o período Premium termina, todos os seus dados permanecem salvos e o app apenas pausa temporariamente os recursos extras:",
    bullets: [
      "Colunas do quadro (até 6 criadas): O quadro volta a exibir até 4 colunas ativas ao mesmo tempo. As demais ficam guardadas e você pode escolher livremente quais 4 ficam visíveis.",
      "Atividades de Foco (até 6 criadas): As 4 primeiras continuam ativas; as 2 últimas ficam guardadas até a renovação.",
      "Ambientes: Todos continuam salvos e acessíveis em modo somente leitura para consulta.",
      "Tarefas e Histórico: Tudo permanece preservado para consultar, concluir, mover ou editar.",
      "Mochila / Inventário: Itens já comprados continuam seus e podem ser usados normalmente.",
      "Aviso prévio: Quando restam 7, 3 e 1 dia de assinatura, um aviso aparece no rodapé da barra lateral para renovar com 1 clique.",
      "Volta imediata: Ao renovar, todos os recursos extras voltam automaticamente sem precisar reconfigurar nada.",
    ],
    tags: [
      "expiração",
      "premium",
      "colunas",
      "mochila",
      "dados",
      "segurança",
      "ambientes",
      "workspaces",
      "gratuito",
      "aviso",
    ],
    highlightBadge: "Transparência",
  },
  {
    id: "profile-showcase",
    category: "LEVELS",
    question: "Como funcionam a Vitrine do Perfil e os 4 espaços de destaque?",
    answer:
      "Clicando no seu cartão no rodapé da barra lateral, você abre sua Vitrine do Perfil — seu resumo pessoal com identidade visual, estatísticas de longo prazo e uma estante de destaques:",
    bullets: [
      "Identidade e bio: Mostra seu avatar com moldura, selos de Fundador ou VIP, nível atual, total de pontos de conquista e uma bio curta de até 160 caracteres.",
      "4 espaços de destaque: Fixe até 4 itens no topo combinando conquistas desbloqueadas e insígnias da conta (Fundador, VIP, Conta Verificada e Patente de Nível). Suas estatísticas gerais aparecem logo abaixo.",
      "Visão de Visitante: Clique em 'Visão de Visitante' para conferir em 1 clique como outras pessoas enxergam seu perfil.",
    ],
    tags: [
      "vitrine",
      "perfil",
      "destaques",
      "badges",
      "insígnias",
      "bio",
      "fundador",
    ],
    actionLink: { label: "Abrir Minha Vitrine", href: "/profile" },
  },
  {
    id: "achievements-system",
    category: "LEVELS",
    question:
      "Como funcionam as 63 conquistas, os pontos e as medalhas secretas?",
    answer:
      "São 63 medalhas permanentes (4.170 pontos no total) divididas em 6 categorias (Missões & Execução, Ofensiva, Foco, Economia & Loja, Evolução e Especiais) e 5 raridades (Comum a Lendária):",
    bullets: [
      "Desbloqueio automático: Concluindo tarefas, mantendo hábitos, focando, resgatando recompensas, abrindo sorteios ou criando Ambientes, o app libera as medalhas automaticamente com som comemorativo.",
      "Pontos de conquista: Cada medalha vale de +10 pts (Comum) a +250 pts (Lendária) e soma no seu placar de prestígio (sem interferir no saldo da Loja). Com 1.000 pts você libera 'Colecionador de Glórias'.",
      "Marcos variados: Há medalhas para quem entrega Afazeres no prazo, completa checklists inteiros, bate metas de Foco, mantém hábitos sem recaídas, junta moedas na carteira, personaliza a Vitrine ou cria novos Ambientes.",
      "8 conquistas secretas (???): Algumas medalhas ficam escondidas até você cumprir o desafio delas (ligadas a Hardcore, Caixas Misteriosas e horários de foco, usando o relógio local do seu dispositivo).",
    ],
    tags: [
      "conquistas",
      "medalhas",
      "troféus",
      "pontos de conquista",
      "secretas",
      "raridade",
      "som",
    ],
    actionLink: { label: "Ver Galeria de Conquistas", href: "/profile" },
  },
  {
    id: "history-batch-and-time-format",
    category: "ECONOMY",
    question:
      "Como funcionam a exclusão em lote no Histórico e o formato de horário (12h/24h)?",
    answer:
      "Você tem controles práticos para manter seu histórico limpo e ajustar a exibição de horários ao seu gosto:",
    bullets: [
      "Exclusão em lote: No Histórico, marque vários registros (ou clique em 'Selecionar tudo') para apagar tudo de uma vez.",
      "Exclusão sincronizada: Ao apagar uma tarefa ou sessão de Foco, você pode optar por remover também os registros ligados a ela no Histórico.",
      "Nome original da lista: Cada registro guarda o nome da lista em que a tarefa estava ao ser concluída, mesmo se você renomear ou apagar a coluna depois.",
      "Relógio 12h ou 24h: Em Configurações > Aparência, escolha entre 24h (14:30) ou 12h (2:30 PM) — a mudança vale em todo o app.",
      "Restrições de estorno: Não é possível estornar Caixas Misteriosas já abertas, cupons já usados parcialmente ou dívidas com trava Hardcore / Compromisso Estrito elevada.",
    ],
    tags: [
      "histórico",
      "extrato",
      "lote",
      "excluir",
      "horário",
      "12h",
      "24h",
      "am/pm",
    ],
    actionLink: { label: "Abrir Histórico", href: "/history" },
  },
  {
    id: "friends-privacy-network",
    category: "OVERVIEW",
    question:
      "Como funcionam a Rede de Amigos, o código HP-XXXXXX e a privacidade?",
    answer:
      "Na aba Amigos do seu Perfil, você se conecta com outras pessoas mantendo total controle do que aparece — suas listas de tarefas e seu histórico continuam sempre privados:",
    bullets: [
      "Busca e código único: Encontre amigos por @username, nome ou código HP-XXXXXX. Nas Configurações você define quem pode enviar pedidos (Todos, Apenas por código ou Ninguém).",
      "Avisos em tempo real: Pedidos recebidos, aceites e marcos de amigos chegam no botão Notificações da barra lateral.",
      "Privacidade por item: Em Configurações > Privacidade, dá para ocultar separadamente nível/XP, ofensivas, horas de foco ou tirar seu perfil das buscas.",
    ],
    tags: [
      "amigos",
      "social",
      "privacidade",
      "código",
      "hp-",
      "username",
      "vitrine",
      "notificações",
    ],
    highlightBadge: "Novo • 1.4",
    actionLink: { label: "Abrir Rede de Amigos", href: "/profile?tab=friends" },
  },
  {
    id: "retrospective-and-customization",
    category: "OVERVIEW",
    question:
      "Como funcionam a Retrospectiva Anual, os cards PNG, os 7 temas e o fuso horário?",
    answer:
      "Além do dia a dia, você pode acompanhar resumos anuais e deixar o app com a sua cara e no horário da sua região:",
    bullets: [
      "Retrospectiva Anual e cards PNG: Entre 20 de dezembro e 31 de janeiro, um banner no Perfil gera seu resumo do ano com 1 de 5 perfis comportamentais. Você pode baixar cards PNG da Retrospectiva e do Perfil a qualquer momento.",
      "Fuso horário automático: O app acompanha o horário da sua região para que a virada da meia-noite (Diárias, ofensivas e alertas) aconteça na hora certa.",
      "7 temas e Foco rápido: Escolha entre 4 temas gratuitos (2 escuros e 2 claros) e 3 temas VIP em Configurações > Aparência, e inicie um Pomodoro ou cronômetro direto pela linha de qualquer tarefa.",
    ],
    tags: [
      "retrospectiva",
      "png",
      "card",
      "arquétipos",
      "temas",
      "fuso horário",
      "meia-noite",
      "foco rápido",
    ],
    highlightBadge: "Novo • 1.4",
    actionLink: { label: "Personalizar Aparência", href: "/settings" },
  },
];

/** Retorna as perguntas frequentes no idioma solicitado. */
export function getHelpFaqs(locale: AppLocale): HelpFaqItem[] {
  return locale === "en" ? HELP_FAQS_EN : HELP_FAQS;
}
