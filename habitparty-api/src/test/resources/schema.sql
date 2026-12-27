CREATE TABLE IF NOT EXISTS shedlock (
  name VARCHAR(64) NOT NULL,
  lock_until TIMESTAMP NOT NULL,
  locked_at TIMESTAMP NOT NULL,
  locked_by VARCHAR(255) NOT NULL,
  PRIMARY KEY (name)
);

-- Tabelas com colunas PostgreSQL nativas (text[] / jsonb) que o Hibernate DDL não cria no H2.
CREATE TABLE IF NOT EXISTS tasks (
  task_id UUID PRIMARY KEY,
  board_column_id UUID NOT NULL,
  user_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  description VARCHAR(2000),
  order_index INTEGER NOT NULL,
  priority VARCHAR(50),
  tags VARCHAR ARRAY,
  difficulty VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL,
  task_type VARCHAR(50) NOT NULL,
  is_hardcore_mode_enabled BOOLEAN NOT NULL,
  hardcore_bonus_eligible_from DATE,
  due_date DATE,
  total_focus_minutes INTEGER NOT NULL DEFAULT 0,
  focus_cycles_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS habit (
  task_id UUID PRIMARY KEY,
  current_streak INTEGER NOT NULL,
  highest_streak INTEGER NOT NULL DEFAULT 0,
  habit_type VARCHAR(50) NOT NULL,
  reset_counter VARCHAR(50) NOT NULL,
  importance_type VARCHAR(50) NOT NULL,
  last_completed_at TIMESTAMP,
  positive_count INTEGER NOT NULL DEFAULT 0,
  negative_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS daily (
  task_id UUID PRIMARY KEY,
  current_streak INTEGER NOT NULL,
  highest_streak INTEGER NOT NULL DEFAULT 0,
  highest_streak_previously_achieved BOOLEAN NOT NULL DEFAULT FALSE,
  previous_streak_before_break INTEGER NOT NULL DEFAULT 0,
  streak_broken_on_date DATE,
  start_date DATE NOT NULL,
  repeat_type VARCHAR(50) NOT NULL,
  repeat_every INTEGER NOT NULL,
  days_of_week VARCHAR ARRAY,
  repeat_monthly_option VARCHAR(50),
  last_completed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS todo (
  task_id UUID PRIMARY KEY,
  due_time TIME,
  start_time TIME,
  due_end_time TIME,
  is_all_day BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_type VARCHAR(50) NOT NULL,
  reminder_at TIMESTAMP,
  completed_at TIMESTAMP,
  is_penalty_applied BOOLEAN NOT NULL DEFAULT FALSE,
  send_email_reminder BOOLEAN NOT NULL DEFAULT FALSE,
  email_reminder_sent BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_attempts INTEGER NOT NULL DEFAULT 0,
  claimed_xp INTEGER NOT NULL DEFAULT 0,
  claimed_coins NUMERIC(19, 2) NOT NULL DEFAULT 0.00,
  claimed_effort_units INTEGER NOT NULL DEFAULT 0,
  claimed_difficulty VARCHAR(30),
  last_completion_rewarded BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS checklist_item (
  checklist_item_id UUID PRIMARY KEY,
  task_id UUID NOT NULL,
  user_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  order_index INTEGER NOT NULL DEFAULT 0,
  auto_completed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS rewards (
  reward_id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  name VARCHAR(30) NOT NULL,
  icon VARCHAR(20),
  description VARCHAR(140),
  order_index INTEGER NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  tags VARCHAR ARRAY,
  reward_type VARCHAR(50) NOT NULL,
  category VARCHAR(50),
  package_level VARCHAR(50),
  base_duration_minutes INTEGER,
  debt_reference_profile VARCHAR(30),
  debt_interest_started_on DATE,
  debt_interest_daily_rate NUMERIC(5, 4),
  debt_interest_cap_rate NUMERIC(5, 4),
  debt_grace_days INTEGER,
  is_hardcore_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_goal BOOLEAN NOT NULL DEFAULT FALSE,
  debt_original_principal NUMERIC(10, 2),
  debt_accrued_interest_carry NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  debt_interest_paid_total NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  loot_items JSON,
  created_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS transaction_history (
  transaction_history_id UUID PRIMARY KEY,
  user_id UUID NOT NULL,
  transaction_type VARCHAR(50) NOT NULL,
  reference_id UUID,
  name_snapshot VARCHAR(255) NOT NULL,
  gold_amount NUMERIC(38, 2),
  xp_amount INTEGER,
  price_snapshot NUMERIC(38, 2),
  icon_snapshot VARCHAR(255),
  difficulty_snapshot VARCHAR(50),
  package_level_snapshot VARCHAR(50),
  tags_snapshot VARCHAR ARRAY,
  column_name_snapshot VARCHAR(255),
  description_snapshot VARCHAR(500),
  checklist_completed_snapshot BOOLEAN,
  effort_units_snapshot INTEGER,
  reward_type_snapshot VARCHAR(30),
  reward_category_snapshot VARCHAR(30),
  duration_minutes_snapshot INTEGER,
  debt_principal_snapshot NUMERIC(10, 2),
  debt_interest_snapshot NUMERIC(10, 2),
  debt_remaining_snapshot NUMERIC(10, 2),
  reversal_snapshot TEXT,
  reversed_at TIMESTAMP,
  search_text TEXT,
  tags_search TEXT,
  hidden_from_history BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_at TIMESTAMP,
  hardcore_bonus_applied BOOLEAN NOT NULL DEFAULT FALSE,
  hardcore_bonus_xp INTEGER NOT NULL DEFAULT 0,
  hardcore_bonus_coins NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMP NOT NULL
);
