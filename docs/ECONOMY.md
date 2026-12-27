# 🎮 HabitParty — Gamification & Economy Specification

> ← Back to [README (English)](../README.md) | [README (PT-BR)](../README_pt-BR.md)

The progression system is driven by lifetime Experience Points (XP / Points) earned from completing tasks and focused work sessions. The leveling curve is exponential: early levels grant quick wins for onboarding and momentum, while advanced ranks demand long-term consistency.

Both Experience Modes (**Essential Mode** and **Adventure Mode**) share strict `1:1` mathematical parity — only labels and aesthetics change (`Credits` / `Points` vs. `Gold Coins` / `XP`).

---

## 📊 Task Difficulties & Rewards (XP & Coins)

Rewards reflect real effort and estimated time required for each activity:

| Tier | Difficulty | Reward | Description & Typical Examples |
| :---: | :--- | :--- | :--- |
| 🟦 | **Trivial** | 2 XP <br> 0.25 🪙 | Almost automatic, short actions. <br>*Ex: Drinking water, taking vitamins, making the bed.* |
| 🟩 | **Easy** | 5 XP <br> 0.75 🪙 | Quick tasks requiring basic intent or organization. <br>*Ex: Replying to emails, 10 min reading, washing dishes.* |
| 🟨 | **Medium** (Standard) | 15 XP <br> 2.50 🪙 | The backbone of the economy. Moderate focus (30 to 60 minutes, centered at 45m → 20 XP/h • 3.33 🪙/h). <br>*Ex: Gym workout, practicing music (as a Daily), focusing on a work deliverable, cleaning the house.* |
| 🟪 | **Hard** | 30 XP <br> 5.00 🪙 | Intense cognitive or physical effort (1 to 2 hours, centered at 1.5h → 20 XP/h • 3.33 🪙/h). Above 2h, supports **Focus-Based Effort Upgrade** (up to `5x` for Dailies and up to `8x` for To-Dos). <br>*Ex: Focused study session, complex software engineering task.* |

### 📅 Dailies vs. Habits (Clear Boundary)

* **Daily (Scheduled Routine):** Commitments tied to specific calendar days with continuous real time/energy cost (e.g., *gym workout Mon/Wed/Fri*, *practicing music 45 min*). Supports checklists, Focus linking, Effort Upgrade (`1x–5x`), and a **`+10%` consistency bonus** once the scheduled streak threshold is reached:
  * **Daily (`repeatType = DAILY`):** `14` consecutive executions.
  * **Weekly (`repeatType = WEEKLY`):** `8` consecutive executions.
  * **Monthly (`repeatType = MONTHLY`):** `3` consecutive executions.
  * **Yearly (`repeatType = YEARLY`):** `2` consecutive executions.
* **Habit (Micro-behavior / Impulse Control):** Unscheduled, trigger-based actions or impulse tracking (`+`, `-`, or `±`) without weekday commitments (e.g., *drinking water*, *taking creatine*, *correcting posture*, *avoiding social media*).

### ⚔️ Hardcore Mode / Strict Deadline Economy

Available for **Dailies** and **To-Dos** (not awarded on Habits), Hardcore Mode creates a balanced risk-vs-reward commitment device:

* **Asymmetric Completion Bonus (On Time):** **`+25% XP`** and **`+15% 🪙`**, computed strictly on the **`1x` base difficulty** (additive with a Daily's `+10%` consistency bonus — never compounded and never multiplied across Focus Effort Upgrade tiers `2x–8x`).
* **Anti-Exploit Prior Commitment (Lock-in):**
  * **To-Dos:** Eligible starting the **next calendar day** after enabling Hardcore (`hardcoreBonusEligibleFrom = today + 1`). Enabling Hardcore and completing on the same day earns no bonus.
  * **Dailies:** Eligible starting on the **next scheduled occurrence** strictly after enabling Hardcore.
* **Daily Quota:** Up to **`3` bonused Hardcore completions per user per local day** (`MAX_DAILY_HARDCORE_BONUSES = 3`), preventing routine overload and protecting the `~3:1` economy.
* **Miss Penalty & Late To-Do Recovery:**
  * Missing a cycle/deadline deducts **`-50%`** of the `1x` base reward (rollover penalty).
  * Completing an overdue Hardcore To-Do pays **`75%`** of the base reward (instead of `50%`), leaving a steep loss compared to on-time completion (`+25%` net vs. `+115%` net) while still encouraging finishing late tasks instead of abandoning them.

### ⬆️ Focus-Based Effort Upgrade (3:1–4:1 Sync)

When **logged focus time linked to a task** exceeds its configured difficulty, HabitParty offers a **Focus-Based Effort Upgrade for the difference (delta)** — while keeping a Daily's recurring base difficulty unchanged for future cycles:

* **Calibrated Curve (`+1h30` per full unit):** keeps a constant **`20 XP/h`** and **`3.33 🪙/h`** task rate; paired with Focus earnings (`~1 🪙/h`), it preserves the **`~3.5:1`** duty-to-leisure balance whether you keep one large card or split across multiple cards.
* **Dailies:** evaluated on today's focus only and capped at **`5x`** (`6h45+` → `150 XP` • `25.00 🪙`), preserving any active `+10%` consistency bonus.
* **To-Dos:** evaluated on cumulative focus across days (including incremental reopens without reversal), scaling at **100%** up to **`6x`** (`8h15–11h14` → `180 XP` • `30.00 🪙`, covering a full `~8h–9h` workday) and entering a **50% Soft Cap (`+3h` per unit)** at **`7x`** (`11h15+` → `210 XP` • `35.00 🪙`) and **`8x`** (`14h15+` → `240 XP` • `40.00 🪙`, absolute card cap).

| Focused Time | Suggested Tier | Total Task Reward | Zone / Rule |
| :---: | :--- | :---: | :--- |
| `15 – 34 min` | 🟩 **Easy (1x)** | `5 XP • 0.75 🪙` | +15m tolerance above Trivial |
| `35 – 74 min` | 🟨 **Medium (1x)** | `15 XP • 2.50 🪙` | Standard tier (`~45m`) |
| `1h15 – 2h14` | 🟪 **Hard (1x)** | `30 XP • 5.00 🪙` | Base Hard (`~1h30`) |
| `2h15 – 3h44` | 🟪 **Hard (2x)** | `60 XP • 10.00 🪙` | Full 100% (`+1h30`) |
| `3h45 – 5h14` | 🟪 **Hard (3x)** | `90 XP • 15.00 🪙` | Full 100% (`+1h30`) |
| `5h15 – 6h44` | 🟪 **Hard (4x)** | `120 XP • 20.00 🪙` | Full 100% (`+1h30`) |
| `6h45 – 8h14` | 🟪 **Hard (5x)** | `150 XP • 25.00 🪙` | Full 100% • **Dailies cap** |
| `8h15 – 11h14` | 🟪 **Hard (6x)** | `180 XP • 30.00 🪙` | **To-Dos:** Full 100% Cap (`~8h–9h`) |
| `11h15 – 14h14` | 🟪 **Hard (7x)** | `210 XP • 35.00 🪙` | **To-Dos:** 50% Soft Cap (`+3h`) |
| `14h15+` | 🟪 **Hard (8x)** | `240 XP • 40.00 🪙` | **To-Dos:** 50% Soft Cap • **Absolute cap** |

---

## 🔄 Habits: Importance & Intraday Reward Decay

Unlike To-Dos and Dailies which use "Difficulty", Habits are measured by **Importance** (Low, Normal, High) and cover **unscheduled micro-behaviors and impulse control** (`+`, `-`, or `±`).

Consistency across days is **never penalized**: the **1st positive log of each day always pays 100%**, regardless of streak length. To prevent spam farming (up to `8` rewarded positive clicks per habit per day), HabitParty applies **intraday diminishing returns** per repetition within the same local day (mirroring the Focus 8h Soft Cap):

| Level | Base Reward (1st log/day) | Description & Examples |
| :--- | :---: | :--- |
| 🟦 **Low** | 5 XP • 0.75 🪙 | Quick daily micro-actions. <br>*Ex: Drinking water, taking daily creatine, tidying your desk.* |
| 🟩 **Normal** (Standard) | 10 XP • 1.75 🪙 | Trigger-based positive routines. <br>*Ex: Correcting posture, 5–10 min reading break, quick stretch.* |
| 🟪 **High** | 25 XP • 3.75 🪙 | High-activation impulse control habits. <br>*Ex: Skipping social media in the morning, cold shower, solving a study drill set.* |

### Intraday Decay Table (Per Local Day)
* **1st positive score today:** `100%` Reward (full incentive for daily consistency — Day 1 and Day 365 pay the same).
* **2nd – 3rd positive scores today:** `75%` Reward.
* **4th – 5th positive scores today:** `50%` Reward.
* **6th – 8th positive scores today:** `25%` Reward.
* **9th+ positive scores today:** `0%` additional XP/coins (counter still increments; anti-farming cap `MAX_DAILY_REWARDED_SCORES = 8`).

---

## 🛒 Example Reward Store (Balanced Economy)

To sustain motivation, store prices must align with daily earnings. In a typical productive day generating 60 to 80 coins, a sample catalog looks like:

| Reward | Cost | Type | Concept |
| :--- | :---: | :--- | :--- |
| **Coffee Break** | 3.75 🪙 | Time (15 min) | A quick guilt-free coffee break during work. |
| **TV Episode** | 7.50 🪙 | Single Use | Watching an episode of your favorite show. |
| **Gaming Session** | 15.00 🪙 | Time (1h) | Guilt-free PC or console gaming block. |
| **Pizza Night** | 25.00 🪙 | Single Use | Weekend delivery treat. |
| **Epic Mystery Box** | 35.00 🪙 | RNG Drop | Roll the dice for high-tier or extended rewards! |
| **Buy a Book/Game** | 62.50 🪙 | Single Use | Long-term milestone to purchase a desired real-world item. |

---

## 🎁 Mystery Boxes (RNG Loot Tables)

When purchasing a Mystery Box, the system rolls a weighted probability table based on 4 balanced tiers (matching `/help` and `MysteryBoxLootTable.java`; minimum prices for Artifact drops are `5 / 15 / 35 / 80 🪙`):

| Tier | Min Price (Artifacts) | Drop Probabilities & Defaults (Slot Max) | Artifact Drop Chance |
| :--- | :---: | :--- | :---: |
| 📦 **Basic** | 5.00 🪙 | **60%** Pausa Revigorante / Short Break (`10m`, max `15m`) <br> **30%** Cupom de Lazer Médio / Medium Leisure (`20m`, max `25m`) <br> **10%** Sessão Focada de Hobby / Focused Session (`40m`, max `45m`) | `5%` |
| 🎁 **Premium** | 15.00 🪙 | **50%** Sessão de Videogame / Standard Leisure (`35m`, max `45m`) <br> **35%** Vale-Lazer Estendido / Extended Leisure (`60m`, max `75m`) <br> **15%** Noite Gamer / Cinema (`100m`, max `120m`) | `15%` |
| 💎 **Epic** | 35.00 🪙 | **50%** Bloco Estendido de Lazer / Extended Block (`90m`, max `105m`) <br> **35%** Noite Livre Completa / Free Evening (`150m`, max `165m`) <br> **15%** Tarde de Desconexão / Full Afternoon Disconnect (`240m`, max `240m`) | `28%` |
| 👑 **Legendary** | 80.00 🪙 | **60%** Day-Off Parcial de Elite / Elite Partial Day-Off (`180m`, max `210m`) <br> **30%** Day-Off Integral / Full Day-Off (`360m`, max `360m`) <br> **10%** Celebração Absoluta / Absolute Celebration (`no timer`, max `480m`) | `50%` |

---

## 🏆 User Levels (`UserLevel`)

Player progression is tracked by lifetime cumulative XP (`totalXp`), which is **never spent or reset** when buying rewards. Rank titles automatically adapt to your active Experience Mode (Adventure Mode vs. Essential Mode):

| Tier | Adventure Mode (EN / PT-BR) | Essential Mode (EN / PT-BR) | Required XP / Points | Estimated Effort |
| :--- | :--- | :--- | :---: | :--- |
| `NOVICE` | Novice / Novato | Beginner / Iniciante | 0 XP / pts | Starting point. |
| `APPRENTICE` | Apprentice / Aprendiz | Practitioner / Praticante | 100 XP / pts | ~7 medium tasks (1st to 2nd day). |
| `ADVENTURER` | Adventurer / Aventureiro | Consistent / Consistente | 300 XP / pts | ~20 medium tasks (1st week). |
| `CHALLENGER` | Challenger / Desafiante | Focused / Focado | 750 XP / pts | ~50 medium tasks (2 to 3 weeks). |
| `AMATEUR` | Amateur / Amador | Organized / Organizado | 1,500 XP / pts | ~100 medium tasks (~1 month of consistency). |
| `PROFESSIONAL` | Professional / Profissional | Productive / Produtivo | 3,000 XP / pts | Demands quarterly consistency. |
| `EXPERT` | Expert / Especialista | Specialist / Especialista | 6,000 XP / pts | Mid-to-long term dedicated user. |
| `VETERAN` | Veteran / Veterano | Senior / Sênior | 12,000 XP / pts | High discipline maturity. |
| `MASTER` | Master / Mestre | Executive / Executivo | 25,000 XP / pts | Over 1,600 medium tasks completed. |
| `LEGEND` | Legend / Lenda | High Performance / Alta Performance | 60,000 XP / pts | The ultimate milestone (>1 year of daily discipline). |

---

## ⏱️ Focus Tools: Pomodoro, Stopwatch & Anti-Abuse Rules

While tasks reward the completion of outputs, focus tools reward time immersion (*input*) governed by safeguards against idle mining:

| Mode | Duration / Cycle | Base Reward | Rules & Equivalencies |
| :--- | :---: | :---: | :--- |
| **Short Pomodoro** | 15 to 24 min | **4 XP • 0.25 🪙** | Fast inertia breaker (1/3 of 1 Easy Task). Requires completed cycle. |
| **Standard Pomodoro** | 25 to 49 min | **8 XP • 0.50 🪙** | The classic standard. Worth ~30%–40% of a task deliverable. |
| **Deep Work Pomodoro** | 50 min or more | **15 XP • 1.00 🪙** | Deep immersion block. Worth 40% of coins and 100% of XP of 1 Medium Task. |
| **Free Stopwatch** | Per 30 min block | **~7 XP • 0.45 🪙** | Continuous proportional reward (capped at 120 min / 2h per session). |

### 🛡️ Anti-Abuse Safeguards
1. **Minimum Session Duration:** Sessions under **10 minutes** grant 0 XP and 0 coins to prevent accidental triggers or artificial farm transactions.
2. **Session Maximum Cap (Anti-AFK):** Any continuous session is capped at **120 minutes (2h)** of reward calculation (even if left running for hours).
3. **Daily Diminishing Returns (*8h Daily Soft Cap*):**
   * **0h to 4h daily (up to 240 min):** 100% of rewards.
   * **4h to 6h daily (240 to 360 min):** 50% of rewards (natural cognitive fatigue zone).
   * **6h to 8h daily (360 to 480 min):** 25% of rewards (extended anti-burnout zone).
   * **Over 8h daily (> 480 min):** 0% additional XP/coins (minutes are still tracked in statistics and achievements, shielding the user from burnout and the economy from inflation).
4. **Leisure Safeguard (Backpack Items):** Running a leisure item from your backpack (e.g., "Play Video Games 30m") yields **strictly ZERO coins and ZERO XP**.
5. **Manual Retroactive Focus Limits:** Manual retroactive productive entries (`anchorToServerTime = false`) are limited to **7 days** of retroactivity and **4 hours** per session. Live timer sessions (`anchorToServerTime = true`) and leisure coupons follow their natural limits.
