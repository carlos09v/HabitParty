<div align="center">

# 👥 HabitParty

**Motor de Produtividade Gamificado com Economia Matemática Rígida**

🌐 [English](README.md) | **Português (PT-BR)** • 🚀 **[Acessar App (habitparty.app)](https://www.habitparty.app)**

[![Live Demo](https://img.shields.io/badge/demo-habitparty.app-7c3aed?style=flat-square&logo=vercel&logoColor=white)](https://www.habitparty.app)
[![Versão](https://img.shields.io/github/v/tag/carlos09v/HabitParty?label=vers%C3%A3o&color=7c3aed&style=flat-square)](https://github.com/carlos09v/HabitParty/tags)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-Source--Available-f59e0b?style=flat-square)](LICENSE)
[![Java 25](https://img.shields.io/badge/Java-25-ed8b00?style=flat-square&logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Spring Boot 4.1](https://img.shields.io/badge/Spring%20Boot-4.1-6db33f?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb)](https://react.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

Uma plataforma **source-available** de produtividade e gamificação que converte esforço real em valor exato para resgatar recompensas pessoais na vida real — construída sobre honestidade, descanso sem culpa e consistência diária.

</div>

---

## 🎬 Demonstração

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/habitparty-demo-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/habitparty-demo-light.webp" />
  <img alt="Demonstração do HabitParty" src="docs/assets/habitparty-demo-light.webp" width="100%" />
</picture>

**Ver outra versão:** [☀️ Modo Claro](docs/assets/habitparty-demo-light.webp) · [🌙 Modo Escuro](docs/assets/habitparty-demo-dark.webp)

<sub>*Reproduz automaticamente em loop e se adapta ao tema do seu GitHub.*</sub>

</div>

---

## ✨ Funcionalidades Principais

### Produtividade & Gamificação
* **Gestão de Rotina Completa:** Fluxos dedicados para **Hábitos** (microcomportamentos e controle de impulsos com decaimento intradiário), **Tarefas Diárias** (*Dailies* por dias da semana com bônus de consistência ajustado por frequência) e **Afazeres** (*To-Dos* com prazos, checklists e eventos VIP cronometrados ou dia inteiro).
* **Dois Modos de Experiência (Paridade `1:1`):** Alterne a qualquer momento entre **Modo Essencial** (*Créditos*, *Pontos*, títulos profissionais, *Inventário*, recompensas diretas) e **Modo Aventura** (*Moedas de Ouro*, *XP*, ranks RPG, *Mochila*, *Caixas Misteriosas*, *Modo Hardcore*).
* **Quadro Kanban & Múltiplos Workspaces:** Separe Trabalho, Estudos e Vida Pessoal com colunas Kanban personalizáveis, movimentação entre ambientes, busca inteligente entre workspaces e visão unificada **"Todos os Workspaces"**.
* **Loja da Vida Real, Filas & Caixas Misteriosas:** Catálogo balanceado (Uso Único, Vouchers por Tempo ou Caixas RNG em 4 níveis), acompanhamento de metas por filas de recompensa e **Inventário / Mochila** para consumo posterior.
* **Palco de Foco (Pomodoro & Cronômetro Livre):** Foco Rápido em 1 clique no Dashboard, sessões vinculadas a tarefas, Elevação de Esforço por Foco, trava anti-AFK (`120 min`), rendimento decrescente diário (`8h`) e trava de lazer (`0` moedas para itens da mochila).

### Temas, Social & Personalização
* **7 Temas Atmosféricos (4 Gratuitos + 3 VIP):** *Dark Cósmico*, *Dark Knight*, *Cosmic Daylight* e *Solar Parchment* (Gratuitos), mais *Cyberpunk Neon*, *Forest Ranger* e *Royal Gold* (VIP) — memorizando a última escolha em cada polaridade.
* **Rede de Amizades, Códigos & Privacidade:** Conecte-se com até 100 amigos por `@username` ou código `HP-XXXXXX`, receba alertas sociais e ajuste visibilidade independente (`Público`, `Apenas Amigos`, `Privado`) para Perfil, Estatísticas e Conquistas.
* **Vitrine Pública, Retrospectiva Anual & Cards PNG:** Compartilhe `/profile/[username]`, desbloqueie Retrospectivas Anuais (5 arquétipos comportamentais) e baixe cards PNG em alta resolução.
* **Eventos VIP & Áudio Procedural:** Eventos com início/término ou dia inteiro, molduras animadas, pacote exclusivo de ícones VIP e 4 sons ambientes via Web Audio API (Chuva Suave, Cafeteria, Lofi Zen e Fogueira).

### Plataforma, Segurança & Administração
* **Autenticação Híbrida & RBAC:** Login social via Google OAuth 2.0 e e-mail/senha com JWT stateless, Refresh Tokens, BCrypt e controle por papéis (`ROLE_USER`, `ROLE_ADMIN`).
* **Painel Administrativo (`/admin`):** Telemetria em tempo real da cota mensal do Resend, volume global de tarefas, estimativa de armazenamento no PostgreSQL por usuário, gestão de papéis e logs (`EmailDispatchLog`).
* **Lembretes por E-mail & Auditoria:** Lembretes via Resend com controle de cota, histórico com filtros/estornos/ações em lote, snapshots de coluna Kanban e exportação completa em CSV.
* **Internacionalização Nativa (i18n):** Suporte completo a **Português (`PT-BR`)** e **Inglês (`EN`)**, fuso horário IANA por usuário e formato de horário `12h/24h`.

---

## 🎮 Resumo da Economia

As recompensas refletem o esforço real, enquanto o **XP / Pontos** vitalício nunca é gasto ao resgatar recompensas:

| Nível | Dificuldade | Recompensa Base | Exemplos Típicos |
| :---: | :--- | :---: | :--- |
| 🟦 | **Trivial** | `2 XP` • `0,25 🪙` | Beber água, tomar vitaminas, arrumar a cama |
| 🟩 | **Fácil** | `5 XP` • `0,75 🪙` | Responder e-mails, ler 10 min, lavar a louça |
| 🟨 | **Médio** *(Padrão)* | `15 XP` • `2,50 🪙` | Academia, entrega focada (30–60 min) |
| 🟪 | **Difícil** | `30 XP` • `5,00 🪙` | Estudo intenso ou tarefa complexa (1–2h; escala até `5x`–`8x`) |

* **Decaimento Intradiário (Hábitos):** `100%` (1º registro/dia) → `75%` (2º–3º) → `50%` (4º–5º) → `25%` (6º–8º) → `0%` (9º+), sem punir a consistência entre dias.
* **Modo Hardcore / Prazo Rígido:** Bônus aditivo de `+25% XP` e `+15% 🪙` sobre a base `1x` (até `3` tarefas bonificadas/dia, elegível após compromisso prévio / próxima ocorrência); falha à meia-noite aplica `-50%` e entrega tardia de Afazer Hardcore paga `75%`.
* **Salvaguardas de Foco:** Mínimo `10 min`, teto anti-AFK de `120 min/sessão`, *soft cap* diário em `4h / 6h / 8h` e `0` moedas ao executar itens de lazer.
* **Ranks & Loot Tables:** 10 ranks exponenciais (`Novato / Iniciante` → `Lenda / Alta Performance`) e 4 níveis de Caixa Misteriosa (`Básica`, `Premium`, `Épica`, `Lendária`).

> 📘 **Especificação Matemática Completa (EN):** [docs/ECONOMY.md](docs/ECONOMY.md) (curva de elevação `1x–8x`, decaimento, exemplos de loja, probabilidades RNG e todos os 10 níveis `UserLevel`).

---

## 🛠️ Stack Tecnológica & Arquitetura

| Camada | Tecnologias & Padrões |
| :--- | :--- |
| **Backend (`habitparty-api`)** | **Java 25**, **Spring Boot 4.1**, **Arquitetura Hexagonal (Ports & Adapters)**, Strategy & Factory Method, Spring Security (JWT + Refresh Tokens + BCrypt + RBAC), Google OAuth 2.0, PostgreSQL + Flyway, Resend API, Stripe (Checkout, Portal, Webhooks, Pix), Swagger / OpenAPI 3.0 |
| **Frontend (`habitparty-web`)** | **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, Zustand, Tiptap, `@dnd-kit`, `next-intl`, `openapi-fetch`, Biome, Lucide Icons, Web Audio API |
| **Infra & Ferramentas** | Docker & Docker Compose, codegen OpenAPI (`npm run api:generate`) |

**Documentação de Arquitetura e Produto:**
* [Product Spec (docs/PRODUCT.md)](docs/PRODUCT.md) · [Design System (docs/DESIGN.md)](docs/DESIGN.md) · [Guia do Desenvolvedor (docs/DEV_NOTES.md)](docs/DEV_NOTES.md)
* Modelagem do Banco: [DER Conceitual (SVG)](docs/modeling/HabitParty%20DER%20-%20Conceitual.drawio.svg) · [DER Lógico (SVG)](docs/modeling/HabitParty%20DER%20-%20L%C3%B3gico.svg)

---

## 🚀 Como Rodar o Projeto

### Pré-requisitos
* [Docker & Docker Compose](https://docs.docker.com/get-docker/)
* [Java 25](https://adoptium.net/) (ou execução em container)
* [Node.js 20+](https://nodejs.org/) e `npm`

### 1. Configurar Variáveis de Ambiente

```bash
cp habitparty-api/.env.example habitparty-api/.env
cp habitparty-web/.env.example habitparty-web/.env.local
```

### 2. Iniciar o PostgreSQL (Docker)

```bash
cd habitparty-api
docker compose up -d postgres
```

> *Dica:* Subir apenas o `postgres` deixa a porta `8080` livre para rodar a API localmente via Maven. Para rodar banco e API conteinerizados, execute `docker compose up -d`.

### 3. Iniciar o Backend (Spring Boot API)

```bash
cd habitparty-api
./mvnw spring-boot:run
```

*(No Windows: `mvnw.cmd spring-boot:run` ou `mvn spring-boot:run`.)*

* **Swagger UI:** `http://localhost:8080/swagger-ui.html`
* **OpenAPI 3.0 JSON:** `http://localhost:8080/v3/api-docs`

### 4. Iniciar o Frontend (Next.js)

```bash
cd habitparty-web
npm install
npm run dev
```

* **Aplicação Web:** `http://localhost:3000`
* **Painel Administrativo:** `http://localhost:3000/admin` *(requer conta com `ROLE_ADMIN`)*

> 💡 Para comandos de manutenção Docker, dicas de variáveis e coleções HTTP (Bruno/Postman), consulte [docs/DEV_NOTES.md](docs/DEV_NOTES.md).

---

## 🗺️ Roadmap

> ✅ **Releases concluídas (`v1.1` – `v1.4.27`):** consulte o [CHANGELOG.md](CHANGELOG.md).

### ⚔️ Release 1.5 — Parties, Esquadrões de Foco & Quests Cooperativas
* Pequenos grupos de consistência (4–6 membros) com código de convite rápido.
* Missões diárias cooperativas com multiplicadores de XP e bônus de ouro.
* Painel de consistência da Party em tempo real, marcos compartilhados e insígnias co-op.

### 💬 Release 1.6 — Chat em Tempo Real, Presença ao Vivo & Alertas Instantâneos
* Mensagens diretas (DM) e salas de chat por Party via WebSockets.
* Indicadores de presença ao vivo (*"Focando agora ⏱️"*, *"Pausa ☕"*, *"Disponível"*).
* Reações rápidas de incentivo em 1 clique e alertas sutis sem interromper o fluxo.

### 🏰 Release 2.0 — Guildas & O MMO Social Completo
* Guildas temáticas (Estudos, Saúde, Programação, Concursos).
* Quests & Raids de Guilda cooperativas impulsionadas por hábitos e horas de foco.
* Leaderboards globais, entre amigos e entre guildas rivais.

---

## 📄 Licença

**Copyright (c) 2026 Carlos Vinicius / HabitParty. All rights reserved.**

O código-fonte deste projeto é disponibilizado como **Source-Available** para transparência, estudo, auditoria e uso estritamente pessoal e privado. É **estritamente proibido** o uso, cópia, redistribuição ou modificação para qualquer finalidade comercial, monetização ou oferta como serviço (SaaS) por terceiros.

Consulte os termos completos em [LICENSE](LICENSE).
