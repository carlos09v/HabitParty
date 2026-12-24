-- Wave 1 (Onda 1): Segurança, Revogação de JWT, Billing Monotônico & Auditoria Admin
SET LOCAL statement_timeout = '0';

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 0;

ALTER TABLE user_subscriptions
  ADD COLUMN IF NOT EXISTS last_stripe_event_created_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  audit_log_id UUID PRIMARY KEY,
  actor_user_id UUID NOT NULL,
  target_user_id UUID NULL,
  action VARCHAR(80) NOT NULL,
  previous_value VARCHAR(255) NULL,
  new_value VARCHAR(255) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_created
  ON admin_audit_logs (target_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor_created
  ON admin_audit_logs (actor_user_id, created_at DESC);

-- Wave 2 (Onda 2): Integridade de Estorno de Caixa Misteriosa & Recorde de Ofensiva de Diárias

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS opened_from_mystery_box BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE daily
  ADD COLUMN IF NOT EXISTS highest_streak_previously_achieved BOOLEAN NOT NULL DEFAULT FALSE;

-- Wave 3 (Onda 3): prepaid_days_bonus, FKs, Poda de Índices Redundantes & GIN pg_trgm
-- Obs.: sem CONCURRENTLY porque a V39 executa dentro da transação padrão do Flyway.

ALTER TABLE user_subscriptions
  ADD COLUMN IF NOT EXISTS prepaid_days_bonus INT NOT NULL DEFAULT 0;

-- FKs ausentes da V34/V35 (NOT VALID para não falhar em eventuais órfãos legados e proteger novas escritas)
DO $$
BEGIN
  IF to_regclass(format('%I.%I', current_schema(), 'reward_queue_items')) IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'fk_reward_queue_items_user'
        AND conrelid = to_regclass(format('%I.%I', current_schema(), 'reward_queue_items'))
    ) THEN
      ALTER TABLE reward_queue_items
        ADD CONSTRAINT fk_reward_queue_items_user
        FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE NOT VALID;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'fk_reward_queue_items_reward'
        AND conrelid = to_regclass(format('%I.%I', current_schema(), 'reward_queue_items'))
    ) THEN
      ALTER TABLE reward_queue_items
        ADD CONSTRAINT fk_reward_queue_items_reward
        FOREIGN KEY (reward_id) REFERENCES rewards (reward_id) ON DELETE CASCADE NOT VALID;
    END IF;
  END IF;

  IF to_regclass(format('%I.%I', current_schema(), 'inventory_items')) IS NOT NULL
     AND to_regclass(format('%I.%I', current_schema(), 'reward_queue_items')) IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'fk_inventory_items_selected_queue_item'
        AND conrelid = to_regclass(format('%I.%I', current_schema(), 'inventory_items'))
    ) THEN
      ALTER TABLE inventory_items
        ADD CONSTRAINT fk_inventory_items_selected_queue_item
        FOREIGN KEY (selected_queue_item_id) REFERENCES reward_queue_items (reward_queue_item_id) ON DELETE SET NULL NOT VALID;
    END IF;
  END IF;
END $$;

-- Índice liderado por reward_queue_item_id para evitar Seq Scan no ON DELETE SET NULL da V35
CREATE INDEX IF NOT EXISTS idx_focus_records_reward_queue_item_id
  ON focus_records (reward_queue_item_id)
  WHERE reward_queue_item_id IS NOT NULL;

-- Poda de índices 100% duplicados ou sobrepostos por índices compostos/UNIQUE
DROP INDEX IF EXISTS idx_profile_highlights_user_order;
DROP INDEX IF EXISTS idx_refresh_tokens_family_id;
DROP INDEX IF EXISTS idx_checklist_item_task_id;
DROP INDEX IF EXISTS idx_focus_records_task_id;
DROP INDEX IF EXISTS idx_transaction_history_habit_daily_cap;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_ref_id
  ON transaction_history (user_id, reference_id)
  WHERE reference_id IS NOT NULL;
DROP INDEX IF EXISTS idx_tasks_type;
DROP INDEX IF EXISTS idx_artifacts_source_type;
DROP INDEX IF EXISTS idx_tx_history_name_trgm;
DROP INDEX IF EXISTS idx_tx_history_column_trgm;
DROP INDEX IF EXISTS idx_tx_history_desc_trgm;

-- Corrige colisão silenciosa V24/V28 recriando idx_tx_history_user_type_created em ordem DESC
DROP INDEX IF EXISTS idx_tx_history_user_type_created;
CREATE INDEX IF NOT EXISTS idx_tx_history_user_type_created
  ON transaction_history (user_id, transaction_type, created_at DESC);

-- Índices GIN pg_trgm para acelerar buscas LOWER(...) LIKE '%...%'
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION
  WHEN insufficient_privilege OR undefined_file OR feature_not_supported THEN
    RAISE WARNING 'pg_trgm extension unavailable; skipping Wave 3 GIN trigram indexes';
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
    CREATE INDEX IF NOT EXISTS idx_users_username_trgm
      ON users USING gin (LOWER(username) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_users_full_name_trgm
      ON users USING gin (LOWER(full_name) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_users_email_trgm
      ON users USING gin (LOWER(email) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_tasks_name_trgm
      ON tasks USING gin (LOWER(name) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_tasks_desc_trgm
      ON tasks USING gin (LOWER(COALESCE(description, '')) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_inventory_items_name_trgm
      ON inventory_items USING gin (LOWER(name_snapshot) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS idx_inventory_items_queue_title_trgm
      ON inventory_items USING gin (LOWER(COALESCE(selected_queue_title, '')) gin_trgm_ops);
  END IF;
END $$;

-- Wave 4 (Onda 4): Conversão de timestamps sociais da V11 para TIMESTAMPTZ (alinhado com JPA Instant)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'friendships'
      AND column_name = 'created_at' AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE friendships
      ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'friendships'
      AND column_name = 'responded_at' AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE friendships
      ALTER COLUMN responded_at TYPE TIMESTAMPTZ USING responded_at AT TIME ZONE 'UTC';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'social_notifications'
      AND column_name = 'created_at' AND data_type = 'timestamp without time zone'
  ) THEN
    ALTER TABLE social_notifications
      ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';
  END IF;
END $$;
