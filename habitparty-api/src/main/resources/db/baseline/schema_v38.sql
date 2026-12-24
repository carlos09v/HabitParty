-- HabitParty Consolidated Baseline Schema (equivalent to V1..V38)
-- Used ONLY by DatabaseBaselineConfig on a brand-new empty PostgreSQL database (Flyway Community safe).
-- Existing databases already migrated through V1..V38 skip this file completely.

-- 1. Core Identity & Account Tables
CREATE TABLE IF NOT EXISTS users (
  user_id UUID PRIMARY KEY,
  role VARCHAR(50) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  username VARCHAR(255) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  has_password BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified_at TIMESTAMP NULL,
  profile_photo_url VARCHAR(255) NULL,
  bio VARCHAR(160) NULL,
  avatar_frame VARCHAR(40) NOT NULL DEFAULT 'none',
  equipped_title VARCHAR(60) NULL,
  avatar_preset VARCHAR(40) NULL,
  birth_date DATE NULL,
  gender VARCHAR(50) NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'America/Sao_Paulo',
  timezone_updated_at TIMESTAMPTZ NULL,
  last_daily_reset_date DATE NULL,
  next_daily_reset_at TIMESTAMPTZ NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  friend_code VARCHAR(12) NOT NULL UNIQUE,
  profile_visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
  stats_visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
  achievements_visibility VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
  friend_request_policy VARCHAR(25) NOT NULL DEFAULT 'EVERYONE',
  CONSTRAINT chk_users_profile_visibility CHECK (profile_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
  CONSTRAINT chk_users_stats_visibility CHECK (stats_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
  CONSTRAINT chk_users_achievements_visibility CHECK (achievements_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
  CONSTRAINT chk_users_friend_request_policy CHECK (friend_request_policy IN ('EVERYONE', 'FRIEND_CODE_ONLY', 'NONE'))
);

CREATE INDEX IF NOT EXISTS idx_users_next_daily_reset_at ON users (next_daily_reset_at);
CREATE INDEX IF NOT EXISTS idx_users_lower_username ON users (LOWER(username));

CREATE TABLE IF NOT EXISTS user_stats (
  user_id UUID PRIMARY KEY REFERENCES users (user_id) ON DELETE CASCADE,
  current_coins NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  total_gold_earned NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  total_xp INT NOT NULL DEFAULT 0,
  current_streak INT NOT NULL DEFAULT 0,
  highest_streak INT NOT NULL DEFAULT 0,
  last_streak_date DATE NULL,
  recoverable_streak INT NOT NULL DEFAULT 0,
  recoverable_streak_missed_date DATE NULL,
  recoverable_streak_expires_on DATE NULL,
  last_streak_recovery_date DATE NULL,
  last_recovered_missed_date DATE NULL,
  total_tasks_completed INT NOT NULL DEFAULT 0,
  total_hard_tasks_completed INT NOT NULL DEFAULT 0,
  total_hardcore_tasks_completed INT NOT NULL DEFAULT 0,
  total_focus_minutes INT NOT NULL DEFAULT 0,
  total_focus_sessions INT NOT NULL DEFAULT 0,
  longest_focus_session_minutes INT NOT NULL DEFAULT 0,
  total_pomodoros_completed INT NOT NULL DEFAULT 0,
  total_rewards_redeemed INT NOT NULL DEFAULT 0,
  total_mystery_boxes_opened INT NOT NULL DEFAULT 0,
  achievement_points INT NOT NULL DEFAULT 0,
  total_night_focus_sessions INT NOT NULL DEFAULT 0,
  total_early_focus_sessions INT NOT NULL DEFAULT 0,
  total_coupons_depleted INT NOT NULL DEFAULT 0,
  total_workspaces_created INT NOT NULL DEFAULT 0,
  total_checklist_tasks_completed INT NOT NULL DEFAULT 0,
  total_on_time_todos_completed INT NOT NULL DEFAULT 0,
  total_clean_habit_cycles INT NOT NULL DEFAULT 0,
  total_activity_goals_met INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_subscriptions (
  user_id UUID PRIMARY KEY REFERENCES users (user_id) ON DELETE CASCADE,
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  is_founder BOOLEAN NOT NULL DEFAULT FALSE,
  stripe_customer_id VARCHAR(255) UNIQUE,
  stripe_subscription_id VARCHAR(255) NULL,
  subscription_status VARCHAR(50) NOT NULL DEFAULT 'FREE',
  subscription_ends_at TIMESTAMP NULL,
  prepaid_ends_at TIMESTAMP NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_stripe_subscription_id ON user_subscriptions (stripe_subscription_id);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_premium_founder ON user_subscriptions (is_premium, is_founder);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id UUID PRIMARY KEY REFERENCES users (user_id) ON DELETE CASCADE,
  theme VARCHAR(40) NOT NULL DEFAULT 'light',
  ui_style VARCHAR(20) NOT NULL DEFAULT 'CLEAN',
  experience_mode VARCHAR(30) NOT NULL DEFAULT 'PRODUCTIVITY',
  usage_mode VARCHAR(20) NULL,
  primary_goals JSONB NULL,
  main_obstacle VARCHAR(30) NULL,
  daily_focus_goal_minutes INT NULL,
  peak_period VARCHAR(20) NULL,
  discipline_style VARCHAR(20) NULL,
  focus_preferences JSONB NULL,
  onboarding_guide JSONB NOT NULL DEFAULT '{"dismissed":false,"collapsed":false,"completedSteps":[],"completedAt":null}'::jsonb,
  hidden_welcome_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  auto_upgrade_effort_on_complete BOOLEAN NOT NULL DEFAULT TRUE,
  version BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Auth, Security & Payments
CREATE TABLE IF NOT EXISTS user_tokens (
  token_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  token_type VARCHAR(40) NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expiration_date TIMESTAMPTZ NOT NULL,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  used_at TIMESTAMPTZ NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_tokens_user_type_active ON user_tokens (user_id, token_type, used);
CREATE INDEX IF NOT EXISTS idx_user_tokens_expiration ON user_tokens (expiration_date);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  refresh_token_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  family_id UUID NOT NULL,
  token VARCHAR(255) NOT NULL UNIQUE,
  expiration_date TIMESTAMPTZ NOT NULL,
  absolute_expiration_date TIMESTAMPTZ NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  rotated_at TIMESTAMPTZ NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_active ON refresh_tokens (user_id, revoked, expiration_date);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expiration_date ON refresh_tokens (expiration_date);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_active
  ON refresh_tokens (family_id, revoked, expiration_date, absolute_expiration_date);

CREATE TABLE IF NOT EXISTS processed_payment_events (
  event_id UUID PRIMARY KEY,
  user_id UUID NULL REFERENCES users (user_id) ON DELETE SET NULL,
  stripe_event_id VARCHAR(120) NOT NULL UNIQUE,
  event_type VARCHAR(100) NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PROCESSED',
  error_message VARCHAR(500) NULL,
  processed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_processed_payment_events_user_id ON processed_payment_events (user_id);

-- 3. Workspaces, Focus Activities, Board Columns & Tasks
CREATE TABLE IF NOT EXISTS workspaces (
  workspace_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  name VARCHAR(25) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_workspaces_user_created ON workspaces (user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS focus_activity (
  focus_activity_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  icon VARCHAR(255) NOT NULL,
  order_index INT NOT NULL,
  record_type VARCHAR(50) NOT NULL,
  pomo_time_minutes INT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_focus_activity_user_order ON focus_activity (user_id, order_index ASC);

CREATE TABLE IF NOT EXISTS board_columns (
  board_column_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  include_in_focus BOOLEAN NOT NULL DEFAULT TRUE,
  linked_focus_activity_id UUID NULL,
  name VARCHAR(30) NOT NULL,
  icon VARCHAR(20) NULL,
  order_index INT NOT NULL,
  CONSTRAINT fk_board_columns_linked_focus_activity
    FOREIGN KEY (linked_focus_activity_id)
    REFERENCES focus_activity (focus_activity_id)
    ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_board_columns_workspace_order ON board_columns (workspace_id, order_index);
CREATE INDEX IF NOT EXISTS idx_board_columns_workspace_visible_order ON board_columns (workspace_id, is_visible, order_index);
CREATE INDEX IF NOT EXISTS idx_board_columns_user_id ON board_columns (user_id);
CREATE INDEX IF NOT EXISTS idx_board_columns_linked_focus_activity
  ON board_columns (linked_focus_activity_id)
  WHERE linked_focus_activity_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS tasks (
  task_id UUID PRIMARY KEY,
  board_column_id UUID NOT NULL REFERENCES board_columns (board_column_id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description VARCHAR(2000) NULL,
  order_index INT NOT NULL,
  priority VARCHAR(50) NULL,
  tags TEXT[] NULL,
  difficulty VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  task_type VARCHAR(50) NOT NULL,
  is_hardcore_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  due_date DATE NULL,
  total_focus_minutes INT NOT NULL DEFAULT 0,
  focus_cycles_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_tasks_column_order ON tasks (board_column_id, order_index);
CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks (user_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_status_due_date ON tasks (status, due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_column_type_status_due ON tasks (board_column_id, task_type, status, due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_user_task_type ON tasks (user_id, task_type);

CREATE TABLE IF NOT EXISTS habit (
  task_id UUID PRIMARY KEY REFERENCES tasks (task_id) ON DELETE CASCADE,
  current_streak INT NOT NULL DEFAULT 0,
  highest_streak INT NOT NULL DEFAULT 0,
  habit_type VARCHAR(50) NOT NULL,
  reset_counter VARCHAR(50) NOT NULL,
  importance_type VARCHAR(50) NOT NULL,
  last_completed_at TIMESTAMP NULL,
  positive_count INT NOT NULL DEFAULT 0,
  negative_count INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS daily (
  task_id UUID PRIMARY KEY REFERENCES tasks (task_id) ON DELETE CASCADE,
  current_streak INT NOT NULL DEFAULT 0,
  highest_streak INT NOT NULL DEFAULT 0,
  previous_streak_before_break INT NOT NULL DEFAULT 0,
  streak_broken_on_date DATE NULL,
  start_date DATE NOT NULL,
  repeat_type VARCHAR(50) NOT NULL,
  repeat_every INT NOT NULL,
  days_of_week TEXT[] NULL,
  repeat_monthly_option VARCHAR(50) NULL,
  last_completed_at TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS todo (
  task_id UUID PRIMARY KEY REFERENCES tasks (task_id) ON DELETE CASCADE,
  due_time TIME NULL,
  start_time TIME NULL,
  due_end_time TIME NULL,
  is_all_day BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_type VARCHAR(50) NOT NULL,
  reminder_at TIMESTAMP NULL,
  completed_at TIMESTAMP NULL,
  is_penalty_applied BOOLEAN NOT NULL DEFAULT FALSE,
  send_email_reminder BOOLEAN NOT NULL DEFAULT FALSE,
  email_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_attempts INT NOT NULL DEFAULT 0,
  claimed_xp INT NOT NULL DEFAULT 0,
  claimed_coins NUMERIC(19, 2) NOT NULL DEFAULT 0.00,
  claimed_effort_units INT NOT NULL DEFAULT 0,
  claimed_difficulty VARCHAR(30) NULL,
  last_completion_rewarded BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_todo_pending_reminders
  ON todo (reminder_at)
  WHERE send_email_reminder = TRUE AND email_reminder_sent = FALSE;
CREATE INDEX IF NOT EXISTS idx_todo_penalty_applied
  ON todo (is_penalty_applied)
  WHERE is_penalty_applied = FALSE;

CREATE TABLE IF NOT EXISTS checklist_item (
  checklist_item_id UUID PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES tasks (task_id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  order_index INT NOT NULL DEFAULT 0,
  auto_completed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_checklist_item_task_order
  ON checklist_item (task_id, order_index, checklist_item_id);
CREATE INDEX IF NOT EXISTS idx_checklist_item_user_id ON checklist_item (user_id);

-- 4. Economy: Rewards, Queue, Inventory & Focus Records
CREATE TABLE IF NOT EXISTS rewards (
  reward_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  name VARCHAR(30) NOT NULL,
  icon VARCHAR(20) NULL,
  description VARCHAR(140) NULL,
  order_index INT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  tags TEXT[] NULL,
  reward_type VARCHAR(50) NOT NULL,
  category VARCHAR(50) NULL,
  package_level VARCHAR(50) NULL,
  base_duration_minutes INT NULL,
  debt_reference_profile VARCHAR(30) NULL,
  debt_interest_started_on DATE NULL,
  debt_interest_daily_rate NUMERIC(5, 4) NULL,
  debt_interest_cap_rate NUMERIC(5, 4) NULL,
  debt_grace_days INT NULL,
  is_hardcore_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_goal BOOLEAN NOT NULL DEFAULT FALSE,
  debt_original_principal NUMERIC(10, 2) NULL,
  debt_accrued_interest_carry NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  debt_interest_paid_total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  loot_items JSONB NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT rewards_category_check CHECK (
    category IS NULL OR category::text = ANY (ARRAY[
      'NONE', 'ENTERTAINMENT', 'WELLNESS', 'SHOPPING', 'DEVELOPMENT', 'LUCK', 'HOBBIES', 'DEBT'
    ]::text[])
  ),
  CONSTRAINT chk_rewards_debt_interest_daily_rate
    CHECK (debt_interest_daily_rate IS NULL OR (debt_interest_daily_rate >= 0 AND debt_interest_daily_rate <= 1)),
  CONSTRAINT chk_rewards_debt_interest_cap_rate
    CHECK (debt_interest_cap_rate IS NULL OR (debt_interest_cap_rate >= 0 AND debt_interest_cap_rate <= 5)),
  CONSTRAINT chk_rewards_debt_grace_days
    CHECK (debt_grace_days IS NULL OR debt_grace_days >= 0),
  CONSTRAINT chk_rewards_debt_partial_amounts CHECK (
    debt_accrued_interest_carry >= 0
    AND debt_interest_paid_total >= 0
    AND (debt_original_principal IS NULL OR debt_original_principal > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_rewards_user_order ON rewards (user_id, order_index ASC);
CREATE INDEX IF NOT EXISTS idx_rewards_user_hardcore_debt
  ON rewards (user_id)
  WHERE category = 'DEBT' AND is_hardcore_mode_enabled = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_rewards_user_goal
  ON rewards (user_id)
  WHERE is_goal = TRUE;

CREATE TABLE IF NOT EXISTS reward_queue_items (
  reward_queue_item_id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  reward_id UUID NOT NULL,
  title VARCHAR(120) NOT NULL,
  url VARCHAR(500) NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  track_time BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMP NULL,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_queue_user_reward_order
  ON reward_queue_items (user_id, reward_id, order_index ASC, created_at ASC);

CREATE TABLE IF NOT EXISTS inventory_items (
  inventory_item_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  reward_id UUID NOT NULL,
  name_snapshot VARCHAR(255) NOT NULL,
  icon_snapshot VARCHAR(255) NULL,
  price_snapshot NUMERIC(10, 2) NOT NULL,
  package_level_snapshot VARCHAR(50) NULL,
  reward_type_snapshot VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  order_index INT NOT NULL,
  remaining_seconds INT NULL,
  loot_items_snapshot JSONB NULL,
  selected_queue_item_id UUID NULL,
  selected_queue_title VARCHAR(120) NULL,
  selected_queue_url VARCHAR(500) NULL,
  acquired_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at TIMESTAMP NULL,
  original_duration_seconds INT NULL,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_inventory_items_user_status_order
  ON inventory_items (user_id, status, order_index ASC);
CREATE INDEX IF NOT EXISTS idx_inventory_items_user_past_resolved
  ON inventory_items (user_id, COALESCE(resolved_at, acquired_at) DESC, acquired_at DESC, inventory_item_id DESC)
  WHERE status IN ('CONSUMED', 'DISCARDED');

CREATE TABLE IF NOT EXISTS focus_records (
  focus_record_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  focus_activity_id UUID NULL,
  inventory_item_id UUID NULL,
  reward_queue_item_id UUID NULL REFERENCES reward_queue_items (reward_queue_item_id) ON DELETE SET NULL,
  queue_item_title_snapshot VARCHAR(120) NULL,
  task_id UUID NULL,
  task_name_snapshot VARCHAR(255) NULL,
  notes VARCHAR(500) NULL,
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  record_type VARCHAR(50) NULL,
  completed_pomos INT NULL,
  pomo_target_minutes INT NULL,
  duration_minutes INT NOT NULL,
  xp_earned INT NULL,
  coins_earned NUMERIC(10, 2) NULL,
  reward_locked BOOLEAN NOT NULL DEFAULT FALSE,
  task_link_locked BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_focus_records_user_start_time ON focus_records (user_id, start_time DESC);
CREATE INDEX IF NOT EXISTS idx_focus_records_activity_start_time ON focus_records (focus_activity_id, start_time DESC);
CREATE INDEX IF NOT EXISTS idx_focus_records_user_end ON focus_records (user_id, end_time DESC);
CREATE INDEX IF NOT EXISTS idx_focus_records_user_end_productive
  ON focus_records (user_id, end_time DESC)
  WHERE inventory_item_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_focus_records_inventory_item_start
  ON focus_records (inventory_item_id, start_time ASC)
  WHERE inventory_item_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_focus_records_task_end_start
  ON focus_records (task_id, end_time DESC, start_time DESC)
  WHERE task_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_focus_records_user_end_productive_task
  ON focus_records (user_id, end_time DESC)
  INCLUDE (task_id, duration_minutes)
  WHERE inventory_item_id IS NULL AND task_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_focus_records_user_queue_item
  ON focus_records (user_id, reward_queue_item_id)
  INCLUDE (start_time, end_time, duration_minutes)
  WHERE reward_queue_item_id IS NOT NULL;

-- 5. Transaction History & Search Trigger
CREATE TABLE IF NOT EXISTS transaction_history (
  transaction_history_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  transaction_type VARCHAR(50) NOT NULL,
  reference_id UUID NULL,
  name_snapshot VARCHAR(255) NOT NULL,
  gold_amount NUMERIC(10, 2) NULL,
  xp_amount INT NULL,
  price_snapshot NUMERIC(10, 2) NULL,
  icon_snapshot VARCHAR(255) NULL,
  difficulty_snapshot VARCHAR(50) NULL,
  package_level_snapshot VARCHAR(50) NULL,
  tags_snapshot TEXT[] NULL,
  column_name_snapshot VARCHAR(255) NULL,
  description_snapshot VARCHAR(500) NULL,
  checklist_completed_snapshot BOOLEAN NULL,
  effort_units_snapshot INT NULL,
  reward_type_snapshot VARCHAR(30) NULL,
  reward_category_snapshot VARCHAR(30) NULL,
  duration_minutes_snapshot INT NULL,
  debt_principal_snapshot NUMERIC(10, 2) NULL,
  debt_interest_snapshot NUMERIC(10, 2) NULL,
  debt_remaining_snapshot NUMERIC(10, 2) NULL,
  hidden_from_history BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_at TIMESTAMP NULL,
  reversal_snapshot TEXT NULL,
  reversed_at TIMESTAMP NULL,
  search_text TEXT NULL,
  tags_search TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT transaction_history_transaction_type_check CHECK (
    transaction_type::text = ANY (ARRAY[
      'REWARD_BOUGHT', 'DEBT_PAID', 'HABIT_COMPLETED', 'DAILY_COMPLETED', 'TODO_COMPLETED',
      'TASK_COMPLETED', 'TASK_FAILED', 'BAD_HABIT_PENALTY', 'ITEM_CONSUMED', 'ITEM_DISCARDED',
      'MYSTERY_BOX_OPENED', 'FOCUS_COMPLETED', 'MANUAL_ADJUSTMENT', 'STREAK_RECOVERED'
    ]::text[])
  )
);

CREATE OR REPLACE FUNCTION hp_sync_tx_history_search_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_tags_plain TEXT := '';
  v_tags_delimited TEXT := NULL;
  v_tag TEXT;
  v_clean TEXT;
BEGIN
  IF TG_OP = 'UPDATE'
     AND NEW.hidden_from_history = TRUE
     AND NEW.search_text IS NULL
     AND NEW.description_snapshot IS NULL
     AND NEW.column_name_snapshot IS NULL
     AND NEW.tags_snapshot IS NULL
     AND NEW.icon_snapshot IS NULL THEN
    NEW.tags_search := NULL;
    RETURN NEW;
  END IF;

  IF NEW.tags_snapshot IS NOT NULL AND cardinality(NEW.tags_snapshot) > 0 THEN
    FOREACH v_tag IN ARRAY NEW.tags_snapshot LOOP
      IF v_tag IS NOT NULL THEN
        v_clean := btrim(v_tag);
        IF v_clean <> '' THEN
          v_tags_plain := CASE WHEN v_tags_plain = '' THEN v_clean ELSE v_tags_plain || ' ' || v_clean END;
        END IF;
        v_clean := lower(btrim(replace(replace(v_tag, E'\r', ' '), E'\n', ' ')));
        IF v_clean <> '' THEN
          IF v_tags_delimited IS NULL THEN
            v_tags_delimited := E'\n' || v_clean || E'\n';
          ELSE
            v_tags_delimited := v_tags_delimited || v_clean || E'\n';
          END IF;
        END IF;
      END IF;
    END LOOP;
  END IF;

  NEW.search_text := lower(btrim(
    coalesce(NEW.name_snapshot, '')
    || CASE WHEN NEW.column_name_snapshot IS NOT NULL AND btrim(NEW.column_name_snapshot) <> ''
            THEN ' ' || btrim(NEW.column_name_snapshot) ELSE '' END
    || CASE WHEN NEW.description_snapshot IS NOT NULL AND btrim(NEW.description_snapshot) <> ''
            THEN ' ' || btrim(NEW.description_snapshot) ELSE '' END
    || CASE WHEN v_tags_plain <> ''
            THEN ' ' || v_tags_plain ELSE '' END
  ));
  NEW.tags_search := v_tags_delimited;
  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_tx_history_sync_search ON transaction_history;
CREATE TRIGGER trg_tx_history_sync_search
  BEFORE INSERT OR UPDATE OF name_snapshot, column_name_snapshot, description_snapshot, tags_snapshot
  ON transaction_history
  FOR EACH ROW
  EXECUTE FUNCTION hp_sync_tx_history_search_columns();

DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION
  WHEN insufficient_privilege OR undefined_file OR feature_not_supported THEN
    RAISE WARNING 'pg_trgm extension unavailable; skipping GIN trigram indexes on transaction_history';
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS idx_tx_history_search_trgm
      ON transaction_history USING gin (search_text gin_trgm_ops)
      WHERE hidden_from_history = FALSE;

    CREATE INDEX IF NOT EXISTS idx_tx_history_tags_search_trgm
      ON transaction_history USING gin (tags_search gin_trgm_ops)
      WHERE hidden_from_history = FALSE AND tags_search IS NOT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transaction_history_user_created ON transaction_history (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_history_user_type_created ON transaction_history (user_id, transaction_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_history_focus_reference
  ON transaction_history (reference_id)
  WHERE transaction_type = 'FOCUS_COMPLETED';
CREATE INDEX IF NOT EXISTS idx_tx_history_user_reward_type_created
  ON transaction_history (user_id, reward_type_snapshot, created_at DESC)
  WHERE hidden_from_history = FALSE
    AND transaction_type IN ('REWARD_BOUGHT', 'DEBT_PAID')
    AND reward_type_snapshot IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_reward_cat_created
  ON transaction_history (user_id, reward_category_snapshot, created_at DESC)
  WHERE hidden_from_history = FALSE
    AND transaction_type IN ('REWARD_BOUGHT', 'DEBT_PAID')
    AND reward_category_snapshot IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_financial_created
  ON transaction_history (user_id, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE
    AND transaction_type NOT IN ('ITEM_CONSUMED', 'ITEM_DISCARDED', 'MYSTERY_BOX_OPENED');
CREATE INDEX IF NOT EXISTS idx_tx_history_user_type_ref_created
  ON transaction_history (user_id, transaction_type, reference_id, created_at DESC)
  WHERE reference_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_gold_desc
  ON transaction_history (user_id, gold_amount DESC NULLS LAST, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_gold_asc
  ON transaction_history (user_id, gold_amount ASC NULLS LAST, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_debt_active
  ON transaction_history (user_id, reference_id, created_at DESC, transaction_history_id DESC)
  WHERE transaction_type = 'DEBT_PAID' AND reversed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_created
  ON transaction_history (user_id, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_type_created
  ON transaction_history (user_id, transaction_type, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_hidden_created
  ON transaction_history (user_id, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = TRUE;
CREATE INDEX IF NOT EXISTS idx_tx_history_hidden_at
  ON transaction_history (hidden_at ASC, transaction_history_id ASC)
  WHERE hidden_from_history = TRUE AND hidden_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tx_history_reversal_snapshot_candidates
  ON transaction_history (created_at ASC, transaction_history_id ASC)
  WHERE reversal_snapshot IS NOT NULL;

-- 6. Email Dispatch Logs & ShedLock
CREATE TABLE IF NOT EXISTS email_dispatch_logs (
  id UUID PRIMARY KEY,
  user_id UUID NULL,
  task_id UUID NULL,
  email_type VARCHAR(30) NOT NULL,
  recipient_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NULL,
  status VARCHAR(20) NOT NULL,
  error_message VARCHAR(500) NULL,
  sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT email_dispatch_logs_email_type_check CHECK (
    email_type::text = ANY (ARRAY[
      'TASK_REMINDER', 'PASSWORD_RESET', 'EMAIL_VERIFICATION', 'SYSTEM'
    ]::text[])
  )
);

CREATE INDEX IF NOT EXISTS idx_email_dispatch_logs_user_sent ON email_dispatch_logs (user_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_dispatch_logs_status_sent ON email_dispatch_logs (status, sent_at);
CREATE INDEX IF NOT EXISTS idx_email_dispatch_logs_sent_at ON email_dispatch_logs (sent_at);

CREATE TABLE IF NOT EXISTS shedlock (
  name VARCHAR(64) NOT NULL,
  lock_until TIMESTAMP NOT NULL,
  locked_at TIMESTAMP NOT NULL,
  locked_by VARCHAR(255) NOT NULL,
  PRIMARY KEY (name)
);

-- 7. Achievements, Profile Highlights & Artifacts
CREATE TABLE IF NOT EXISTS achievements (
  achievement_id UUID PRIMARY KEY,
  code VARCHAR(60) NOT NULL UNIQUE,
  title VARCHAR(120) NOT NULL,
  description VARCHAR(300) NOT NULL,
  icon_name VARCHAR(60) NOT NULL,
  points INT NOT NULL DEFAULT 10,
  category VARCHAR(40) NOT NULL,
  rarity VARCHAR(30) NOT NULL,
  target_value INT NOT NULL DEFAULT 1,
  display_order INT NOT NULL DEFAULT 0,
  is_secret BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_achievements_category_order ON achievements (category, display_order);

CREATE TABLE IF NOT EXISTS user_achievements (
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES achievements (achievement_id) ON DELETE CASCADE,
  unlocked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_seen BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_user_unlocked ON user_achievements (user_id, unlocked_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user_unseen
  ON user_achievements (user_id)
  WHERE is_seen = FALSE;

CREATE TABLE IF NOT EXISTS profile_highlights (
  highlight_id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  display_order INT NOT NULL,
  highlight_type VARCHAR(40) NOT NULL,
  reference_id UUID NULL REFERENCES achievements (achievement_id) ON DELETE CASCADE,
  highlight_key VARCHAR(60) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_profile_highlights_user_slot UNIQUE (user_id, display_order)
);

CREATE TABLE IF NOT EXISTS artifacts (
  artifact_id UUID PRIMARY KEY,
  code VARCHAR(60) NOT NULL UNIQUE,
  icon_name VARCHAR(60) NOT NULL,
  rarity VARCHAR(30) NOT NULL,
  source_type VARCHAR(30) NOT NULL,
  required_achievement_code VARCHAR(60) NULL,
  display_order INT NOT NULL DEFAULT 0,
  CONSTRAINT chk_artifacts_rarity CHECK (rarity IN ('COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY')),
  CONSTRAINT chk_artifacts_source CHECK (source_type IN ('ACHIEVEMENT', 'MYSTERY_BOX', 'SPECIAL'))
);

CREATE INDEX IF NOT EXISTS idx_artifacts_order ON artifacts (display_order ASC);

CREATE TABLE IF NOT EXISTS user_artifacts (
  user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  artifact_id UUID NOT NULL REFERENCES artifacts (artifact_id) ON DELETE CASCADE,
  obtained_source VARCHAR(40) NOT NULL,
  unlocked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_seen BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (user_id, artifact_id)
);

CREATE INDEX IF NOT EXISTS idx_user_artifacts_user_unlocked ON user_artifacts (user_id, unlocked_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_artifacts_user_unseen
  ON user_artifacts (user_id)
  WHERE is_seen = FALSE;

-- 8. Social Network
CREATE TABLE IF NOT EXISTS friendships (
  friendship_id UUID PRIMARY KEY,
  requester_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at TIMESTAMP NULL,
  CONSTRAINT chk_friendships_distinct_users CHECK (requester_id <> addressee_id),
  CONSTRAINT chk_friendships_status CHECK (status IN ('PENDING', 'ACCEPTED', 'BLOCKED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_friendships_user_pair
  ON friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS idx_friendships_requester_status ON friendships (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee_status ON friendships (addressee_id, status);

CREATE TABLE IF NOT EXISTS social_notifications (
  notification_id UUID PRIMARY KEY,
  recipient_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
  actor_id UUID NULL REFERENCES users (user_id) ON DELETE CASCADE,
  notification_type VARCHAR(40) NOT NULL,
  reference_id UUID NULL,
  payload VARCHAR(500) NULL,
  is_seen BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_social_notifications_type CHECK (
    notification_type IN (
      'FRIEND_REQUEST_RECEIVED',
      'FRIEND_REQUEST_ACCEPTED',
      'FRIEND_MILESTONE_LEVEL',
      'FRIEND_MILESTONE_ACHIEVEMENT'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_social_notifications_recipient_created
  ON social_notifications (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_notifications_recipient_unseen
  ON social_notifications (recipient_id)
  WHERE is_seen = FALSE;
CREATE INDEX IF NOT EXISTS idx_social_notifications_actor_id ON social_notifications (actor_id);
CREATE INDEX IF NOT EXISTS idx_social_notifications_ref_type_unseen
  ON social_notifications (reference_id, notification_type)
  WHERE is_seen = FALSE;

-- 9. Catalog Seed Data: 63 Achievements (state as of V22) & 20 Artifacts (V15)
INSERT INTO achievements (achievement_id, code, title, description, icon_name, points, category, rarity, target_value, display_order, is_secret)
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'TASK_FIRST', 'Primeira Missão', 'Conclua sua primeira tarefa na plataforma.', 'CheckCircle2', 10, 'TASKS', 'COMMON', 1, 1, FALSE),
  ('a1000000-0000-4000-8000-000000000002', 'TASK_10', 'Ritmo de Caçada', 'Conclua 10 tarefas acumuladas.', 'ListChecks', 10, 'TASKS', 'COMMON', 10, 2, FALSE),
  ('a1000000-0000-4000-8000-000000000003', 'TASK_50', 'Exterminador de Pendências', 'Conclua 50 tarefas acumuladas.', 'Swords', 25, 'TASKS', 'UNCOMMON', 50, 3, FALSE),
  ('a1000000-0000-4000-8000-000000000031', 'TASK_100', 'Centurião da Rotina', 'Conclua 100 tarefas acumuladas na sua jornada.', 'Target', 25, 'TASKS', 'UNCOMMON', 100, 4, FALSE),
  ('a1000000-0000-4000-8000-000000000004', 'TASK_250', 'Veterano de Batalha', 'Conclua 250 tarefas acumuladas.', 'ShieldCheck', 50, 'TASKS', 'RARE', 250, 5, FALSE),
  ('a1000000-0000-4000-8000-000000000032', 'TASK_500', 'Conquistador de Reinos', 'Conclua 500 tarefas acumuladas.', 'Castle', 100, 'TASKS', 'EPIC', 500, 6, FALSE),
  ('a1000000-0000-4000-8000-000000000005', 'TASK_1000', 'Imparável', 'Conclua 1.000 tarefas acumuladas na sua jornada.', 'Crown', 250, 'TASKS', 'LEGENDARY', 1000, 7, FALSE),
  ('a1000000-0000-4000-8000-000000000033', 'TASK_HARD_5', 'Primeira Provação', 'Conclua 5 tarefas de dificuldade Difícil.', 'Sword', 25, 'TASKS', 'UNCOMMON', 5, 8, FALSE),
  ('a1000000-0000-4000-8000-000000000006', 'TASK_HARD_25', 'Caçador de Chefões', 'Conclua 25 tarefas de dificuldade Difícil.', 'Skull', 100, 'TASKS', 'EPIC', 25, 9, FALSE),
  ('a1000000-0000-4000-8000-000000000034', 'TASK_HARD_100', 'Domador de Titãs', 'Conclua 100 tarefas de dificuldade Difícil.', 'Axe', 250, 'TASKS', 'LEGENDARY', 100, 10, FALSE),
  ('a1000000-0000-4000-8000-000000000035', 'CHECKLIST_PERFECTIONIST', 'Checklist Impecável', 'Conclua 50 tarefas com todos os itens do checklist marcados.', 'ClipboardCheck', 50, 'TASKS', 'RARE', 50, 11, FALSE),
  ('a1000000-0000-4000-8000-000000000060', 'PUNCTUAL_EXECUTOR_20', 'Pontualidade Real', 'Conclua 20 Afazeres com data de vencimento dentro do prazo.', 'CalendarClock', 50, 'TASKS', 'RARE', 20, 12, FALSE),
  ('a1000000-0000-4000-8000-000000000007', 'STREAK_3', 'Faísca Acesa', 'Alcance uma ofensiva de 3 dias consecutivos.', 'Flame', 10, 'STREAKS', 'COMMON', 3, 13, FALSE),
  ('a1000000-0000-4000-8000-000000000008', 'STREAK_7', 'Chama Semanal', 'Alcance uma ofensiva de 7 dias consecutivos.', 'Flame', 10, 'STREAKS', 'COMMON', 7, 14, FALSE),
  ('a1000000-0000-4000-8000-000000000036', 'STREAK_14', 'Quinzena Inabalável', 'Mantenha sua chama acesa por 14 dias consecutivos.', 'Footprints', 25, 'STREAKS', 'UNCOMMON', 14, 15, FALSE),
  ('a1000000-0000-4000-8000-000000000009', 'STREAK_21', 'Hábito Forjado', 'Alcance 21 dias consecutivos de ofensiva (marco de consolidação cerebral).', 'Hammer', 25, 'STREAKS', 'UNCOMMON', 21, 16, FALSE),
  ('a1000000-0000-4000-8000-000000000010', 'STREAK_30', 'Guardião do Mês', 'Alcance uma ofensiva de 30 dias consecutivos.', 'CalendarCheck', 50, 'STREAKS', 'RARE', 30, 17, FALSE),
  ('a1000000-0000-4000-8000-000000000037', 'STREAK_60', 'Disciplina Blindada', 'Alcance uma ofensiva de 60 dias consecutivos.', 'CalendarRange', 50, 'STREAKS', 'RARE', 60, 18, FALSE),
  ('a1000000-0000-4000-8000-000000000011', 'STREAK_90', 'Vontade de Ferro', 'Alcance uma ofensiva de 90 dias consecutivos.', 'Award', 100, 'STREAKS', 'EPIC', 90, 19, FALSE),
  ('a1000000-0000-4000-8000-000000000038', 'STREAK_180', 'Guardião do Solstício', 'Alcance meio ano (180 dias) de ofensiva ininterrupta.', 'SunMedium', 100, 'STREAKS', 'EPIC', 180, 20, FALSE),
  ('a1000000-0000-4000-8000-000000000012', 'STREAK_365', 'Chama Imortal', 'Alcance uma ofensiva histórica de 365 dias consecutivos.', 'Sun', 250, 'STREAKS', 'LEGENDARY', 365, 21, FALSE),
  ('a1000000-0000-4000-8000-000000000061', 'IMPULSE_CONTROL_7', 'Domínio do Impulso', 'Complete 7 ciclos em Hábitos Negativos ou Mistos sem registrar recaídas.', 'ShieldBan', 50, 'STREAKS', 'RARE', 7, 22, FALSE),
  ('a1000000-0000-4000-8000-000000000013', 'FOCUS_FIRST', 'Mente Presente', 'Conclua sua primeira sessão produtiva no Palco de Foco.', 'Timer', 10, 'FOCUS', 'COMMON', 1, 23, FALSE),
  ('a1000000-0000-4000-8000-000000000039', 'FOCUS_SESSIONS_10', 'Ritual de Concentração', 'Conclua 10 sessões produtivas no Palco de Foco.', 'Repeat', 10, 'FOCUS', 'COMMON', 10, 24, FALSE),
  ('a1000000-0000-4000-8000-000000000014', 'FOCUS_DEEP_WORK', 'Mergulho Profundo', 'Conclua uma sessão contínua de foco com pelo menos 45 minutos.', 'Brain', 25, 'FOCUS', 'UNCOMMON', 45, 25, FALSE),
  ('a1000000-0000-4000-8000-000000000015', 'FOCUS_POMO_25', 'Mestre do Relógio', 'Complete 25 ciclos de Pomodoro.', 'Hourglass', 25, 'FOCUS', 'UNCOMMON', 25, 26, FALSE),
  ('a1000000-0000-4000-8000-000000000040', 'FOCUS_MARATHON_90', 'Estado de Fluxo', 'Conclua uma única sessão contínua de pelo menos 90 minutos.', 'Waves', 50, 'FOCUS', 'RARE', 90, 27, FALSE),
  ('a1000000-0000-4000-8000-000000000016', 'FOCUS_HOURS_10', 'Aprendiz do Templo', 'Acumule 10 horas (600 minutos) de foco produtivo.', 'Clock', 50, 'FOCUS', 'RARE', 600, 28, FALSE),
  ('a1000000-0000-4000-8000-000000000062', 'FOCUS_ACTIVITY_GOAL_10', 'Mira Certeira', 'Atinja a meta de tempo configurada em uma Atividade de Foco em 10 sessões.', 'Crosshair', 50, 'FOCUS', 'RARE', 10, 29, FALSE),
  ('a1000000-0000-4000-8000-000000000017', 'FOCUS_HOURS_50', 'Monge da Concentração', 'Acumule 50 horas (3.000 minutos) de foco produtivo.', 'Sparkles', 100, 'FOCUS', 'EPIC', 3000, 30, FALSE),
  ('a1000000-0000-4000-8000-000000000041', 'FOCUS_POMO_100', 'Arquiteto do Tempo', 'Complete 100 ciclos de Pomodoro acumulados.', 'AlarmClock', 100, 'FOCUS', 'EPIC', 100, 31, FALSE),
  ('a1000000-0000-4000-8000-000000000042', 'FOCUS_HOURS_100', 'Sábio da Imersão', 'Acumule 100 horas (6.000 minutos) de foco produtivo.', 'Telescope', 100, 'FOCUS', 'EPIC', 6000, 32, FALSE),
  ('a1000000-0000-4000-8000-000000000018', 'FOCUS_HOURS_200', 'Senhor do Tempo', 'Acumule 200 horas (12.000 minutos) de foco produtivo.', 'Infinity', 250, 'FOCUS', 'LEGENDARY', 12000, 33, FALSE),
  ('a1000000-0000-4000-8000-000000000019', 'GOLD_100', 'Bolsa de Moedas', 'Acumule 100 moedas/créditos ganhos através do seu esforço.', 'Coins', 10, 'ECONOMY', 'COMMON', 100, 34, FALSE),
  ('a1000000-0000-4000-8000-000000000022', 'REWARD_FIRST', 'Descanso Merecido', 'Resgate sua primeira recompensa na Loja.', 'Gift', 10, 'ECONOMY', 'COMMON', 1, 35, FALSE),
  ('a1000000-0000-4000-8000-000000000043', 'GOLD_500', 'Cofre Cheio', 'Acumule 500 moedas/créditos ganhos pelo seu esforço.', 'PiggyBank', 25, 'ECONOMY', 'UNCOMMON', 500, 36, FALSE),
  ('a1000000-0000-4000-8000-000000000023', 'REWARD_25', 'Vida Equilibrada', 'Resgate 25 recompensas na Loja para celebrar suas entregas.', 'ShoppingBag', 25, 'ECONOMY', 'UNCOMMON', 25, 37, FALSE),
  ('a1000000-0000-4000-8000-000000000020', 'GOLD_1000', 'Tesouro da Guilda', 'Acumule 1.000 moedas/créditos ganhos na carreira.', 'Gem', 50, 'ECONOMY', 'RARE', 1000, 38, FALSE),
  ('a1000000-0000-4000-8000-000000000044', 'WALLET_SAVER_500', 'Dragão Guardião', 'Mantenha um saldo disponível de 500 moedas na carteira.', 'Wallet', 50, 'ECONOMY', 'RARE', 500, 39, FALSE),
  ('a1000000-0000-4000-8000-000000000045', 'COUPON_MASTER', 'Alquimista do Tempo', 'Esgote 5 cupons de tempo da Mochila até o fim no Palco de Foco.', 'Ticket', 50, 'ECONOMY', 'RARE', 5, 40, FALSE),
  ('a1000000-0000-4000-8000-000000000021', 'GOLD_5000', 'Magnata Cósmico', 'Acumule 5.000 moedas/créditos ganhos na carreira.', 'Landmark', 100, 'ECONOMY', 'EPIC', 5000, 41, FALSE),
  ('a1000000-0000-4000-8000-000000000046', 'REWARD_100', 'Mestre do Equilíbrio', 'Resgate 100 recompensas na Loja.', 'Scale', 100, 'ECONOMY', 'EPIC', 100, 42, FALSE),
  ('a1000000-0000-4000-8000-000000000047', 'GOLD_15000', 'Imperador Dourado', 'Acumule 15.000 moedas/créditos ganhos na sua jornada.', 'Banknote', 250, 'ECONOMY', 'LEGENDARY', 15000, 43, FALSE),
  ('a1000000-0000-4000-8000-000000000048', 'LEVEL_APPRENTICE', 'Primeiros Passos', 'Alcance 100 XP/pts (Nível Aprendiz).', 'Sprout', 10, 'PROGRESSION', 'COMMON', 100, 44, FALSE),
  ('a1000000-0000-4000-8000-000000000024', 'LEVEL_ADVENTURER', 'Jornada Iniciada', 'Alcance 300 XP/pts (Nível Aventureiro / Consistente).', 'Compass', 10, 'PROGRESSION', 'COMMON', 300, 45, FALSE),
  ('a1000000-0000-4000-8000-000000000049', 'LEVEL_CHALLENGER', 'Espírito Desafiante', 'Alcance 750 XP/pts (Nível Desafiante).', 'Flag', 10, 'PROGRESSION', 'COMMON', 750, 46, FALSE),
  ('a1000000-0000-4000-8000-000000000025', 'LEVEL_PROFESSIONAL', 'Força Reconhecida', 'Alcance 3.000 XP/pts (Nível Profissional / Produtivo).', 'TrendingUp', 25, 'PROGRESSION', 'UNCOMMON', 3000, 47, FALSE),
  ('a1000000-0000-4000-8000-000000000050', 'LEVEL_EXPERT', 'Mestre de Ofício', 'Alcance 6.000 XP/pts (Nível Especialista).', 'GraduationCap', 50, 'PROGRESSION', 'RARE', 6000, 48, FALSE),
  ('a1000000-0000-4000-8000-000000000051', 'LEVEL_VETERAN', 'Veterano de Guerra', 'Alcance 12.000 XP/pts (Nível Veterano).', 'BadgeCheck', 50, 'PROGRESSION', 'RARE', 12000, 49, FALSE),
  ('a1000000-0000-4000-8000-000000000026', 'LEVEL_MASTER', 'Grão-Mestre', 'Alcance 25.000 XP/pts (Nível Mestre / Executivo).', 'Medal', 100, 'PROGRESSION', 'EPIC', 25000, 50, FALSE),
  ('a1000000-0000-4000-8000-000000000027', 'LEVEL_LEGEND', 'Lenda Viva', 'Alcance o patamar supremo de 60.000 XP/pts (Nível Lenda / Alta Performance).', 'Trophy', 250, 'PROGRESSION', 'LEGENDARY', 60000, 51, FALSE),
  ('a1000000-0000-4000-8000-000000000030', 'SHOWCASE_CURATOR', 'Identidade Forjada', 'Personalize sua Vitrine de Destaques ou ostente a Insígnia de Fundador.', 'Shield', 50, 'SPECIAL', 'RARE', 1, 52, FALSE),
  ('a1000000-0000-4000-8000-000000000063', 'SHOWCASE_FULL_SLOTS', 'Estante Real Completa', 'Preencha todos os 4 espaços de destaque na sua Vitrine de Perfil.', 'Frame', 25, 'SPECIAL', 'UNCOMMON', 4, 53, FALSE),
  ('a1000000-0000-4000-8000-000000000052', 'WORKSPACE_ARCHITECT', 'Arquiteto de Mundos', 'Crie 2 ambientes de trabalho (Workspaces) para organizar suas áreas de vida.', 'LayoutGrid', 25, 'SPECIAL', 'UNCOMMON', 2, 54, FALSE),
  ('a1000000-0000-4000-8000-000000000053', 'TROPHY_HUNTER_1000', 'Colecionador de Glórias', 'Acumule 1.000 Pontos de Conquista desbloqueando medalhas.', 'Star', 100, 'SPECIAL', 'EPIC', 1000, 55, FALSE),
  ('a1000000-0000-4000-8000-000000000054', 'HARDCORE_FIRST', 'Sem Margem para Erro', 'Conclua sua primeira tarefa com Modo Hardcore / Prazo Rígido ativado.', 'Bomb', 25, 'SPECIAL', 'UNCOMMON', 1, 56, TRUE),
  ('a1000000-0000-4000-8000-000000000028', 'HARDCORE_SURVIVOR', 'Sangue Frio', 'Conclua 10 tarefas com Modo Hardcore / Prazo Rígido ativado.', 'Zap', 50, 'SPECIAL', 'RARE', 10, 57, TRUE),
  ('a1000000-0000-4000-8000-000000000055', 'HARDCORE_MASTER_50', 'Imune ao Caos', 'Conclua 50 tarefas com Modo Hardcore / Prazo Rígido ativado.', 'ShieldAlert', 100, 'SPECIAL', 'EPIC', 50, 58, TRUE),
  ('a1000000-0000-4000-8000-000000000056', 'MYSTERY_BOX_FIRST', 'Curiosidade Premiada', 'Abra sua primeira Caixa Misteriosa na Mochila.', 'Package', 10, 'SPECIAL', 'COMMON', 1, 59, TRUE),
  ('a1000000-0000-4000-8000-000000000029', 'MYSTERY_BOX_LUCK', 'Aposta do Destino', 'Abra 5 Caixas Misteriosas na sua Mochila.', 'PackageOpen', 25, 'SPECIAL', 'UNCOMMON', 5, 60, TRUE),
  ('a1000000-0000-4000-8000-000000000057', 'MYSTERY_BOX_25', 'Senhor da Fortuna', 'Abra 25 Caixas Misteriosas na sua Mochila.', 'Dices', 100, 'SPECIAL', 'EPIC', 25, 61, TRUE),
  ('a1000000-0000-4000-8000-000000000058', 'NIGHT_OWL', 'Coruja da Meia-Noite', 'Conclua 5 sessões de foco (10+ min) terminando entre 23h e 5h.', 'MoonStar', 50, 'SPECIAL', 'RARE', 5, 62, TRUE),
  ('a1000000-0000-4000-8000-000000000059', 'EARLY_BIRD', 'Madrugador', 'Conclua 5 sessões de foco (10+ min) iniciadas entre 5h e 7h.', 'Sunrise', 50, 'SPECIAL', 'RARE', 5, 63, TRUE)
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  icon_name = EXCLUDED.icon_name,
  points = EXCLUDED.points,
  category = EXCLUDED.category,
  rarity = EXCLUDED.rarity,
  target_value = EXCLUDED.target_value,
  display_order = EXCLUDED.display_order,
  is_secret = EXCLUDED.is_secret;

INSERT INTO artifacts (artifact_id, code, icon_name, rarity, source_type, required_achievement_code, display_order)
VALUES
  ('b1000000-0000-4000-8000-000000000001', 'ASTRO_COMPASS', 'Compass', 'RARE', 'ACHIEVEMENT', 'STREAK_30', 1),
  ('b1000000-0000-4000-8000-000000000002', 'QUARTZ_HOURGLASS', 'Hourglass', 'RARE', 'ACHIEVEMENT', 'FOCUS_HOURS_10', 2),
  ('b1000000-0000-4000-8000-000000000003', 'CENTURION_SCROLL', 'ScrollText', 'RARE', 'ACHIEVEMENT', 'TASK_250', 3),
  ('b1000000-0000-4000-8000-000000000004', 'GUILD_SAPPHIRE', 'Gem', 'RARE', 'ACHIEVEMENT', 'GOLD_1000', 4),
  ('b1000000-0000-4000-8000-000000000005', 'CITADEL_SEAL', 'Castle', 'EPIC', 'ACHIEVEMENT', 'TASK_500', 5),
  ('b1000000-0000-4000-8000-000000000006', 'SOLSTICE_LANTERN', 'Flame', 'EPIC', 'ACHIEVEMENT', 'STREAK_180', 6),
  ('b1000000-0000-4000-8000-000000000007', 'IMMERSION_ASTROLABE', 'Telescope', 'EPIC', 'ACHIEVEMENT', 'FOCUS_HOURS_100', 7),
  ('b1000000-0000-4000-8000-000000000008', 'ALCHEMIST_SCALE', 'Scale', 'EPIC', 'ACHIEVEMENT', 'REWARD_100', 8),
  ('b1000000-0000-4000-8000-000000000009', 'GRANDMASTER_CODEX', 'BookOpen', 'EPIC', 'ACHIEVEMENT', 'LEVEL_MASTER', 9),
  ('b1000000-0000-4000-8000-000000000010', 'OBSIDIAN_AEGIS', 'ShieldAlert', 'EPIC', 'ACHIEVEMENT', 'HARDCORE_MASTER_50', 10),
  ('b1000000-0000-4000-8000-000000000011', 'UNSTOPPABLE_CROWN', 'Crown', 'LEGENDARY', 'ACHIEVEMENT', 'TASK_1000', 11),
  ('b1000000-0000-4000-8000-000000000012', 'TITAN_CORE', 'Axe', 'LEGENDARY', 'ACHIEVEMENT', 'TASK_HARD_100', 12),
  ('b1000000-0000-4000-8000-000000000013', 'ETERNAL_SUNFLAME', 'Sun', 'LEGENDARY', 'ACHIEVEMENT', 'STREAK_365', 13),
  ('b1000000-0000-4000-8000-000000000014', 'INFINITY_CHRONOMETER', 'Infinity', 'LEGENDARY', 'ACHIEVEMENT', 'FOCUS_HOURS_200', 14),
  ('b1000000-0000-4000-8000-000000000015', 'EMPEROR_CHALICE', 'Trophy', 'LEGENDARY', 'ACHIEVEMENT', 'GOLD_15000', 15),
  ('b1000000-0000-4000-8000-000000000016', 'LEGEND_PHILOSOPHER_STONE', 'Sparkles', 'LEGENDARY', 'ACHIEVEMENT', 'LEVEL_LEGEND', 16),
  ('b1000000-0000-4000-8000-000000000017', 'FATE_DICE', 'Dices', 'RARE', 'MYSTERY_BOX', NULL, 17),
  ('b1000000-0000-4000-8000-000000000018', 'HORIZON_KEY', 'KeyRound', 'RARE', 'MYSTERY_BOX', NULL, 18),
  ('b1000000-0000-4000-8000-000000000019', 'AETHER_PRISM', 'Pyramid', 'EPIC', 'MYSTERY_BOX', NULL, 19),
  ('b1000000-0000-4000-8000-000000000020', 'ASTRAL_RELIQUARY', 'Orbit', 'LEGENDARY', 'MYSTERY_BOX', NULL, 20)
ON CONFLICT (code) DO UPDATE SET
  icon_name = EXCLUDED.icon_name,
  rarity = EXCLUDED.rarity,
  source_type = EXCLUDED.source_type,
  required_achievement_code = EXCLUDED.required_achievement_code,
  display_order = EXCLUDED.display_order;
