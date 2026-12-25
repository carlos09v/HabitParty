# 📋 Changelog

All notable completed releases of **HabitParty** are documented here. For upcoming milestones, see the Roadmap in [README.md](README.md) ([PT-BR](README_pt-BR.md)).

---

## 🎨 Release 1.4 — VIP Themes, Friendships & Privacy Controls (Latest: `v1.4.27`)

* **Atmospheric Themes (Free & VIP):** Dynamic color schemes across 7 themes — **4 Free** — 2 Dark (*Cosmic Dark* default + *Dark Knight* alternate) and 2 Light (*Cosmic Daylight* default + *Solar Parchment* alternate) — plus **3 VIP themes** (*Cyberpunk Neon*, *Forest Ranger*, and the extra VIP Light theme *Royal Gold*), with polarity-aware Dark/Light toggle memory.
* **Friendship Network & Friend Codes (`HP-XXXXXX`):** Find players via name, `@username`, or unique friend code (with regeneration and auto-accept on mutual invites), manage blocks/removals (up to 100 friends), and follow connections right from the Dashboard widget.
* **Public Showcases & Granular Privacy Controls:** Visit `/profile/[username]` public profiles and independently configure visibility (`Public`, `Friends Only`, or `Private`) for Profile, Stats, and Achievements, plus friend request policies (`Everyone`, `Friend Code Only`, `None`).
* **Social Activity Notifications:** Persistent in-app alerts with unread tracking for incoming friend requests, accepted invites, and friend level/achievement milestones.
* **Annual Retrospective & Collectible PNG Cards:** Seasonal year-in-review (`Dec 20 – Jan 31`, `2-of-3` activity gates, and 5 behavioral archetypes) paired with Canvas-rendered PNG Profile and Retrospective card exports (Dark/Light palettes and optional Friend Code).
* **Multi-Workspace Dashboard, Quick Focus & Platform Hardening:** Unified *"All Workspaces"* task view with quick workspace pills and Free-plan read-only guards, 1-click Quick Focus directly from task rows, reward deletion history checks, WYSIWYG rich-text descriptions (`2,000` chars), hierarchical `>` tags, per-user IANA timezones with automatic midnight rollover, and cross-workspace column moves.
* **Recent `v1.4.x` Highlights (`v1.4.20 – v1.4.27`):**
  * **v1.4.27:** Per-token JWT `jti` revocation & optional unauthenticated logout with rate limit, `409 Conflict` concurrent refresh handling, cross-tab auth sync & clock-skew-safe session timers, serialized task auto-save queue, ProseMirror rich-text editor overhaul, typed `BaseModal` size scale, and Dual-Mode/accessibility UI polish.
  * **v1.4.26:** Security hardening (`token_version`, audit logs, Turnstile/proxy guards), Stripe billing & webhook safeguards, concurrency/economy fixes, MapStruct/V39 migration & Actuator probes, and frontend resilience (`VerifyEmailConfirmCard`, `TransientErrorCacheGuard`, optimistic sidebar badge).
  * **v1.4.25:** Auto-upgrade effort on task complete (`V38`), Settings toggle & completion toast feedback, UI glow/pulse restraint polish, and refreshed README/CHANGELOG/ECONOMY docs + demo media.
  * **v1.4.24:** WCAG 2.5.8 / 2.4.7 accessibility & iOS touch-floor audit, unified `CatalogPageSkeleton` & shared queue/inventory/task hooks, batch reward queue creation, and Profile/Dashboard fixes.
  * **v1.4.23:** Reward Goal tracking & Past Inventory pagination (`V37`), free/VIP queue quotas & tracked retention, Zen continuity & unified PiP, and live Sidebar task progress.
  * **v1.4.22:** History search/tag/hidden filters & nightly retention cleanup (`V36`), reward queue focus tracking & light default theme (`V35`), Swagger security hardening, and Kanban Auth showcase.
  * **v1.4.21:** Reward queues (`V34`), real transaction reversals & editable notes, Clean/Colorful UI style switcher, focus continuity & debt alerts, and full Operate/Read design overhaul.
  * **v1.4.20:** Redesigned First Steps onboarding guide, History `V33` indexes & keyset pagination, focus lock & reopened-ToDo effort integrity, and Settings/UI fixes.

---

## 🛡️ Release 1.3 — Scheduled Events, Bulk History Management & Task-Linked Focus

* **Task-Linked Focus Sessions & Effort Metrics:** Connect Pomodoro/Deep Work timer sessions directly to Kanban tasks in 1 click, track accumulated focus time per card (e.g., `⏱️ 2h 15m focused`), view session history, and auto-complete tasks upon timer completion.
* **To-Dos as Scheduled Events & Duration (VIP):** Transform single-run To-Dos into calendar events with start and end times (`startTime` / `dueEndTime`) or all-day schedules (`isAllDay`), universal date & time selector (`DatePicker`), and live pulsing "In progress" status badges on the Kanban board.
* **Multi-Selection & Batch Delete on Transaction History:** Granular control over the transaction ledger with individual checkboxes, "select all", floating bulk action bar, and batch deletion (`DELETE /transactions/batch`).
* **Kanban Column Snapshots in Ledger:** Preserves the list/column name (`column_name_snapshot`) where the task was completed or failed, protecting historical context even if columns are renamed or deleted.
* **Cross-Workspace Search Hints:** Intelligent search banner that detects matching tasks in other workspaces and lets you switch workspaces with 1 click.
* **Global Time Format Preference (12h AM/PM vs 24h):** User-configurable time format setting in Appearance, seamlessly applied across cards, task details, history, and focus logs.
* **Expanded Task Descriptions (2,000 chars):** Rich task specifications with dynamic character counter and limit alerts.
* **Streak Lost Notifier:** Compassionate, motivational in-app notification when a daily consistency streak is broken.
* **Synchronized Focus & Task Deletion:** Confirmation modals with an option to simultaneously wipe linked ledger transactions when deleting tasks or focus sessions.

---

## 🏆 Release 1.2 — Light Theme, Personal Achievements & Public Profiles

* **Light Theme:** Fresh, clean, high-contrast visual mode designed for comfortable daytime productivity and effortless readability.
* **Personal Achievement System:** Milestone badges and trophies automatically unlocked by maintaining streaks, achieving consistency milestones, and earning gold.
* **Achievements Panel:** Dedicated *"My Achievements"* screen to track milestones, trophies, and journey progression.
* **Public Adventurer Profiles:** Shareable profile pages to showcase rank, level progression, and consistency on the platform.
* **Profile Highlights Showcase:** Interactive showcase to organize and highlight your rarest badges (including Founder Member 👑!), titles, and achievements at the top of your profile.

---

## 🎯 Release 1.1 — Internationalization (i18n) & Experience Modes

* **Native Internationalization (i18n):** Full native support for **English (EN)** and **Portuguese (PT-BR)** across all platform views, dialogs, and alerts.
* **Experience Modes (Essential vs. Adventure):** Choose between **Essential Mode (Productivity)** — with Credits, Points (`pts`), Strict Deadline, Inventory, and direct rewards — or **Adventure Mode (RPG Immersion)** — with Gold Coins (🪙), XP, Hardcore Mode, Backpack, and Mystery Boxes.
* **Security & Anti-Bot Protection:** Progressive email verification, IP rate limiting, and robust shields against bot registrations and abuse.
* **Performance & Infrastructure Hardening:** Database table refactoring, high-speed indexes, and accelerated response times on frequent queries.
