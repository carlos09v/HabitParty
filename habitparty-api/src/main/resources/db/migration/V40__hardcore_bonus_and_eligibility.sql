-- V40: Elegibilidade prévia do bônus Hardcore em tarefas e rastreamento da cota diária
-- no histórico de transações (sem triggers: regras dependem do fuso horário do usuário e
-- são serializadas em Java via lock pessimista User -> Task).
SET LOCAL statement_timeout = '0';

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS hardcore_bonus_eligible_from DATE NULL;

-- Backfill apenas para Diárias e Afazeres pré-existentes já em modo Hardcore
-- Usa CURRENT_DATE - 1 para não bloquear o bônus na mesma noite em fusos negativos (ex.: UTC-3 após 21h).
UPDATE tasks
SET hardcore_bonus_eligible_from = CURRENT_DATE - 1
WHERE is_hardcore_mode_enabled = TRUE
  AND task_type IN ('DAILY', 'TODO')
  AND hardcore_bonus_eligible_from IS NULL;

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS hardcore_bonus_applied BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS hardcore_bonus_xp INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS hardcore_bonus_coins NUMERIC(10, 2) NOT NULL DEFAULT 0.00;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_tx_history_hardcore_bonus_type'
      AND conrelid = to_regclass(format('%I.%I', current_schema(), 'transaction_history'))
  ) THEN
    ALTER TABLE transaction_history
      ADD CONSTRAINT chk_tx_history_hardcore_bonus_type
      CHECK (
        hardcore_bonus_applied = FALSE
        OR transaction_type IN ('DAILY_COMPLETED', 'TODO_COMPLETED')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_tx_history_hardcore_bonus_snapshot'
      AND conrelid = to_regclass(format('%I.%I', current_schema(), 'transaction_history'))
  ) THEN
    ALTER TABLE transaction_history
      ADD CONSTRAINT chk_tx_history_hardcore_bonus_snapshot
      CHECK (
        hardcore_bonus_xp >= 0
        AND hardcore_bonus_coins >= 0
        AND (
          hardcore_bonus_applied = TRUE
          OR (hardcore_bonus_xp = 0 AND hardcore_bonus_coins = 0)
        )
      );
  END IF;
END $$;

-- Índice parcial minúsculo para contagem rápida da cota diária (máx. 3 bônus/dia por usuário)
CREATE INDEX IF NOT EXISTS idx_tx_history_user_hardcore_bonus_created
  ON transaction_history (user_id, created_at DESC)
  WHERE hardcore_bonus_applied = TRUE;
