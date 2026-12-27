<div align="center">

# 👥 HabitParty

**Gamified Productivity Engine with a Strict Mathematical Economy**

🌐 **English** | [Português (PT-BR)](README_pt-BR.md) • 🚀 **[Live App (habitparty.app)](https://www.habitparty.app)**

[![Live Demo](https://img.shields.io/badge/demo-habitparty.app-7c3aed?style=flat-square&logo=vercel&logoColor=white)](https://www.habitparty.app)
[![Version](https://img.shields.io/github/v/tag/carlos09v/HabitParty?label=version&color=7c3aed&style=flat-square)](https://github.com/carlos09v/HabitParty/tags)
[![License](https://img.shields.io/badge/license-Source--Available-f59e0b?style=flat-square)](LICENSE)
[![Java 25](https://img.shields.io/badge/Java-25-ed8b00?style=flat-square&logo=openjdk&logoColor=white)](https://adoptium.net/)
[![Spring Boot 4.1](https://img.shields.io/badge/Spring%20Boot-4.1-6db33f?style=flat-square&logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19-20232a?style=flat-square&logo=react&logoColor=61dafb)](https://react.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169e1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ed?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)

A **source-available** productivity and gamification platform that converts real-world effort into exact currency value to redeem personal, guilt-free real-life rewards — built around honesty and sustainable daily consistency.

</div>

---

## 🎬 Demo

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/habitparty-demo-dark.webp" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/habitparty-demo-light.webp" />
  <img alt="HabitParty Dashboard Demo" src="docs/assets/habitparty-demo-light.webp" width="100%" />
</picture>

**Switch theme preview:** [☀️ Light Mode](docs/assets/habitparty-demo-light.webp) · [🌙 Dark Mode](docs/assets/habitparty-demo-dark.webp)

<sub>*Autoplays in a loop and adapts automatically to your GitHub theme.*</sub>

</div>

---

## ✨ Key Features

### Productivity & Gamification
* **Complete Routine Management:** Dedicated flows for **Habits** (micro-behaviors & impulse control with intraday diminishing returns), **Dailies** (recurring day-of-week schedules with frequency-scaled consistency bonus), and **To-Dos** (deadlines, subtask checklists, and VIP timed/all-day events).
* **Two Experience Modes (`1:1` Math Parity):** Switch anytime between **Essential Mode** (*Credits*, *Points*, professional ranks, *Inventory*, direct rewards) and **Adventure Mode** (*Gold Coins*, *XP*, RPG ranks, *Backpack*, *Mystery Boxes*, *Hardcore Mode*).
* **Kanban Board & Multi-Workspace Dashboard:** Isolate Work, Study, and Personal routines with customizable Kanban columns, cross-workspace moves, smart search hints, and a unified **"All Workspaces"** view.
* **Real-Life Rewards, Queues & Mystery Boxes:** Build a balanced reward catalog (Single Use, Time Vouchers, or weighted RNG Mystery Boxes across 4 tiers), track goals via reward queues, and store redeemed items in your **Inventory / Backpack**.
* **Focus Hero Stage (Pomodoro & Free Stopwatch):** 1-click Quick Focus from Dashboard rows, task-linked sessions, Focus-Based Effort Upgrades, 120 min anti-AFK session cap, 8h daily diminishing returns, and zero-coin leisure safeguards.

### Themes, Social & Personalization
* **7 Atmospheric Themes (4 Free + 3 VIP):** *Cosmic Dark*, *Dark Knight*, *Cosmic Daylight*, and *Solar Parchment* (Free), plus *Cyberpunk Neon*, *Forest Ranger*, and *Royal Gold* (VIP) — with polarity-aware Dark/Light toggle memory.
* **Friendships, Friend Codes & Privacy Controls:** Connect with up to 100 friends via `@username` or `HP-XXXXXX` codes, get social activity alerts, and configure independent visibility (`Public`, `Friends Only`, `Private`) for Profile, Stats, and Achievements.
* **Public Showcase, Annual Retrospective & PNG Cards:** Share `/profile/[username]` showcases, unlock seasonal Annual Retrospectives (5 behavioral archetypes), and export high-resolution PNG cards.
* **VIP Events & Procedural Audio:** Timed/all-day calendar events, animated avatar frames, exclusive VIP icons, and 4 browser-synthesized Web Audio API ambient soundscapes (Gentle Rain, Cozy Cafe, Lofi Zen, Fireplace).

### Platform, Security & Admin
* **Hybrid Auth & RBAC:** Google OAuth 2.0 + email/password with stateless JWT, Refresh Tokens, BCrypt, and role-based access control (`ROLE_USER`, `ROLE_ADMIN`).
* **Admin Observability Panel (`/admin`):** Real-time Resend monthly email quota telemetry, task volume tracking, per-user PostgreSQL storage estimates, role management, and dispatch audit logs (`EmailDispatchLog`).
* **Email Reminders & Ledger Audit:** Quota-protected Resend deadline reminders, transaction history with filters/reversals/batch actions, Kanban column snapshots, and full CSV export.
* **Native i18n:** Complete English (`EN`) and Portuguese (`PT-BR`) localization with per-user IANA timezones and 12h/24h time format preference.

---

## 🎮 Economy Overview

Rewards scale with real effort while lifetime **XP / Points** are never spent when redeeming breaks:

| Tier | Difficulty | Base Reward | Typical Examples |
| :---: | :--- | :---: | :--- |
| 🟦 | **Trivial** | `2 XP` • `0.25 🪙` | Drinking water, taking vitamins, making the bed |
| 🟩 | **Easy** | `5 XP` • `0.75 🪙` | Replying to emails, 10 min reading, washing dishes |
| 🟨 | **Medium** *(Standard)* | `15 XP` • `2.50 🪙` | Gym workout, focused deliverable (30–60 min) |
| 🟪 | **Hard** | `30 XP` • `5.00 🪙` | Deep study or complex engineering (1–2h; scales up to `5x`–`8x`) |

* **Habit Intraday Decay:** `100%` (1st log/day) → `75%` (2nd–3rd) → `50%` (4th–5th) → `25%` (6th–8th) → `0%` (9th+), rewarding consistency across days without penalizing streaks.
* **Hardcore Mode / Strict Deadline:** `+25% XP` and `+15% 🪙` additive bonus on the `1x` base difficulty (up to `3` bonused tasks/day, eligible after prior-day commitment / next occurrence); missed midnight penalty is `-50%` and late Hardcore To-Do delivery pays `75%`.
* **Focus Safeguards:** Minimum `10 min`, anti-AFK cap at `120 min/session`, daily soft cap across `4h / 6h / 8h` tiers, and `0` coins for backpack leisure items.
* **Ranks & Loot Tables:** 10 exponential ranks (`Novice / Beginner` → `Legend / High Performance`) and 4 balanced Mystery Box tiers (`Basic`, `Premium`, `Epic`, `Legendary`).

> 📘 **Full Mathematical Specification:** [docs/ECONOMY.md](docs/ECONOMY.md) (effort-upgrade curves `1x–8x`, decay rules, sample store prices, RNG probabilities, and all 10 `UserLevel` tiers).

---

## 🛠️ Tech Stack & Architecture

| Layer | Technologies & Patterns |
| :--- | :--- |
| **Backend (`habitparty-api`)** | **Java 25**, **Spring Boot 4.1**, **Hexagonal Architecture (Ports & Adapters)**, Strategy & Factory Method patterns, Spring Security (JWT + Refresh Tokens + BCrypt + RBAC), Google OAuth 2.0, PostgreSQL + Flyway, Resend API, Stripe (Checkout, Portal, Webhooks, Pix), Swagger / OpenAPI 3.0 |
| **Frontend (`habitparty-web`)** | **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS v4**, Zustand, Tiptap, `@dnd-kit`, `next-intl`, `openapi-fetch`, Biome, Lucide Icons, Web Audio API |
| **Infra & Tooling** | Docker & Docker Compose, OpenAPI codegen (`npm run api:generate`) |

**Architecture & Product Docs:**
* [Product Spec (docs/PRODUCT.md)](docs/PRODUCT.md) · [Design System (docs/DESIGN.md)](docs/DESIGN.md) · [Developer Notes (docs/DEV_NOTES.md)](docs/DEV_NOTES.md)
* Database Modeling: [Conceptual DER (SVG)](docs/modeling/HabitParty%20DER%20-%20Conceitual.drawio.svg) · [Logical DER (SVG)](docs/modeling/HabitParty%20DER%20-%20L%C3%B3gico.svg)

---

## 🚀 Getting Started

### Prerequisites
* [Docker & Docker Compose](https://docs.docker.com/get-docker/)
* [Java 25](https://adoptium.net/) (or run containerized via Docker)
* [Node.js 20+](https://nodejs.org/) and `npm`

### 1. Configure Environment Variables

```bash
cp habitparty-api/.env.example habitparty-api/.env
cp habitparty-web/.env.example habitparty-web/.env.local
```

### 2. Start PostgreSQL (Docker)

```bash
cd habitparty-api
docker compose up -d postgres
```

> *Tip:* Running only `postgres` keeps port `8080` free for running the API locally with Maven. To run both PostgreSQL and the API in containers, use `docker compose up -d`.

### 3. Run the Backend API (Spring Boot)

```bash
cd habitparty-api
./mvnw spring-boot:run
```

*(On Windows: `mvnw.cmd spring-boot:run` or `mvn spring-boot:run`.)*

* **Swagger UI:** `http://localhost:8080/swagger-ui.html`
* **OpenAPI 3.0 JSON:** `http://localhost:8080/v3/api-docs`

### 4. Run the Frontend (Next.js)

```bash
cd habitparty-web
npm install
npm run dev
```

* **Web App:** `http://localhost:3000`
* **Admin Dashboard:** `http://localhost:3000/admin` *(requires `ROLE_ADMIN`)*

> 💡 For Docker maintenance commands, environment variable tips, and HTTP client collections (Bruno/Postman), see [docs/DEV_NOTES.md](docs/DEV_NOTES.md).

---

## 🗺️ Roadmap

> ✅ **Completed releases (`v1.1` – `v1.4.27`):** see [CHANGELOG.md](CHANGELOG.md).

### ⚔️ Release 1.5 — Parties, Focus Squads & Cooperative Quests
* Small accountability squads (4–6 members) with fast invite codes.
* Cooperative daily quests granting coin bonuses and reward multipliers.
* Real-time party consistency dashboard, shared milestones, and co-op badges.

### 💬 Release 1.6 — Real-Time Chat, Live Presence & Instant Alerts
* WebSocket direct messages (DM) and party chat rooms.
* Live presence indicators (*"Focusing now ⏱️"*, *"Coffee Break ☕"*, *"Available"*).
* 1-click encouragement reactions and subtle non-intrusive audio/visual alerts.

### 🏰 Release 2.0 — Guilds & Full Social MMO
* Thematic guilds (Academics, Fitness, Coding, Public Exams).
* Cooperative Guild Quests & Boss Raids powered by member habits and focus hours.
* Global, friend-circle, and guild leaderboards.

---

## 📄 License

**Copyright (c) 2026 Carlos Vinicius / HabitParty. All rights reserved.**

This repository is published as **Source-Available** for transparency, study, security auditing, and strictly personal, private use. Commercial use, monetization, redistribution, or hosting as a service (SaaS) by third parties is **strictly prohibited**.

See the full terms in [LICENSE](LICENSE).
