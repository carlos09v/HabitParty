-- V27: Suporte a Token Families, Grace Window de rotação (rotated_at) e teto absoluto de sessão
-- (absolute_expiration_date) em refresh_tokens; colunas de recuperação de ofensiva global em
-- user_stats; novo tipo de transação STREAK_RECOVERED e snapshots de base/juros de dívida em
-- transaction_history; juros diários incrementais e Modo Hardcore em dívidas na tabela rewards.

ALTER TABLE refresh_tokens
  ADD COLUMN IF NOT EXISTS family_id UUID;

ALTER TABLE refresh_tokens
  ADD COLUMN IF NOT EXISTS rotated_at TIMESTAMPTZ NULL;

ALTER TABLE refresh_tokens
  ADD COLUMN IF NOT EXISTS absolute_expiration_date TIMESTAMPTZ;

-- Backfill seguro para sessões existentes (cada token pré-existente inicia sua própria família)
UPDATE refresh_tokens
SET family_id = refresh_token_id
WHERE family_id IS NULL;

UPDATE refresh_tokens
SET absolute_expiration_date = COALESCE(expiration_date, CURRENT_TIMESTAMP) + INTERVAL '60 days'
WHERE absolute_expiration_date IS NULL;

ALTER TABLE refresh_tokens
  ALTER COLUMN family_id SET NOT NULL;

ALTER TABLE refresh_tokens
  ALTER COLUMN absolute_expiration_date SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_id
  ON refresh_tokens (family_id);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family_active
  ON refresh_tokens (family_id, revoked, expiration_date, absolute_expiration_date);

-- Recuperação / Proteção de Ofensiva Global com Moedas
ALTER TABLE user_stats
  ADD COLUMN IF NOT EXISTS recoverable_streak INTEGER NOT NULL DEFAULT 0;

ALTER TABLE user_stats
  ADD COLUMN IF NOT EXISTS recoverable_streak_missed_date DATE;

ALTER TABLE user_stats
  ADD COLUMN IF NOT EXISTS recoverable_streak_expires_on DATE;

ALTER TABLE user_stats
  ADD COLUMN IF NOT EXISTS last_streak_recovery_date DATE;

ALTER TABLE user_stats
  ADD COLUMN IF NOT EXISTS last_recovered_missed_date DATE;

-- Atualiza constraint de transaction_type para incluir STREAK_RECOVERED
DO $$
DECLARE
  constraint_record RECORD;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'transaction_history'
  ) THEN
    FOR constraint_record IN
      SELECT con.conname
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
      WHERE nsp.nspname = 'public'
        AND rel.relname = 'transaction_history'
        AND con.contype = 'c'
        AND pg_get_constraintdef(con.oid) ILIKE '%transaction_type%'
    LOOP
      EXECUTE format('ALTER TABLE public.transaction_history DROP CONSTRAINT IF EXISTS %I', constraint_record.conname);
    END LOOP;

    ALTER TABLE public.transaction_history DROP CONSTRAINT IF EXISTS transaction_history_transaction_type_check;

    ALTER TABLE public.transaction_history ADD CONSTRAINT transaction_history_transaction_type_check
    CHECK (transaction_type::text = ANY (ARRAY[
      'REWARD_BOUGHT',
      'DEBT_PAID',
      'HABIT_COMPLETED',
      'DAILY_COMPLETED',
      'TODO_COMPLETED',
      'TASK_COMPLETED',
      'TASK_FAILED',
      'BAD_HABIT_PENALTY',
      'ITEM_CONSUMED',
      'ITEM_DISCARDED',
      'FOCUS_COMPLETED',
      'MANUAL_ADJUSTMENT',
      'STREAK_RECOVERED'
    ]::text[]));
  END IF;
END $$;

-- Juros diários incrementais e Modo Hardcore em dívidas (rewards)
ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_interest_started_on DATE;

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_interest_daily_rate NUMERIC(5, 4);

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_interest_cap_rate NUMERIC(5, 4);

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_grace_days INTEGER;

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS is_hardcore_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_original_principal NUMERIC(10, 2);

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_accrued_interest_carry NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_interest_paid_total NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

-- Backfill a partir do deploy para dívidas ativas existentes (carência nova sem juros retroativos)
UPDATE rewards
SET debt_interest_started_on = COALESCE(debt_interest_started_on, CURRENT_DATE),
    debt_interest_daily_rate = COALESCE(
        debt_interest_daily_rate,
        CASE WHEN debt_reference_profile = 'CONSTRUCTIVE' THEN 0.0250 ELSE 0.0500 END
    ),
    debt_interest_cap_rate = COALESCE(debt_interest_cap_rate, 0.5000),
    debt_grace_days = COALESCE(debt_grace_days, 1),
    debt_original_principal = COALESCE(debt_original_principal, price)
WHERE category = 'DEBT';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'rewards'
  ) THEN
    ALTER TABLE public.rewards DROP CONSTRAINT IF EXISTS chk_rewards_debt_interest_daily_rate;
    ALTER TABLE public.rewards ADD CONSTRAINT chk_rewards_debt_interest_daily_rate
      CHECK (debt_interest_daily_rate IS NULL OR (debt_interest_daily_rate >= 0 AND debt_interest_daily_rate <= 1));

    ALTER TABLE public.rewards DROP CONSTRAINT IF EXISTS chk_rewards_debt_interest_cap_rate;
    ALTER TABLE public.rewards ADD CONSTRAINT chk_rewards_debt_interest_cap_rate
      CHECK (debt_interest_cap_rate IS NULL OR (debt_interest_cap_rate >= 0 AND debt_interest_cap_rate <= 5));

    ALTER TABLE public.rewards DROP CONSTRAINT IF EXISTS chk_rewards_debt_grace_days;
    ALTER TABLE public.rewards ADD CONSTRAINT chk_rewards_debt_grace_days
      CHECK (debt_grace_days IS NULL OR debt_grace_days >= 0);

    ALTER TABLE public.rewards DROP CONSTRAINT IF EXISTS chk_rewards_debt_partial_amounts;
    ALTER TABLE public.rewards ADD CONSTRAINT chk_rewards_debt_partial_amounts
      CHECK (
        debt_accrued_interest_carry >= 0
        AND debt_interest_paid_total >= 0
        AND (debt_original_principal IS NULL OR debt_original_principal > 0)
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_rewards_user_hardcore_debt
  ON rewards (user_id)
  WHERE category = 'DEBT' AND is_hardcore_mode_enabled = TRUE;

-- Snapshots de valor base, juros pagos e saldo restante na quitação/abatimento de dívidas (DEBT_PAID)
ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS debt_principal_snapshot NUMERIC(10, 2);

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS debt_interest_snapshot NUMERIC(10, 2);

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS debt_remaining_snapshot NUMERIC(10, 2);
