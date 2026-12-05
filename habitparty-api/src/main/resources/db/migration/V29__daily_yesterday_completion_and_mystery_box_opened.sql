-- V29: Suporte a conclusão retroativa de ontem (D-1) em tarefas Diárias (preservando streak anterior à quebra)
-- e tipo dedicado MYSTERY_BOX_OPENED para distinguir abertura de caixa misteriosa do consumo final do item.

ALTER TABLE daily
  ADD COLUMN IF NOT EXISTS previous_streak_before_break INTEGER NOT NULL DEFAULT 0;

ALTER TABLE daily
  ADD COLUMN IF NOT EXISTS streak_broken_on_date DATE NULL;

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
      'MYSTERY_BOX_OPENED',
      'FOCUS_COMPLETED',
      'MANUAL_ADJUSTMENT',
      'STREAK_RECOVERED'
    ]::text[]));

    -- Backfill retroativo: distingue aberturas de caixa misteriosa já registradas como ITEM_CONSUMED
    UPDATE public.transaction_history
    SET transaction_type = 'MYSTERY_BOX_OPENED'
    WHERE transaction_type = 'ITEM_CONSUMED'
      AND name_snapshot LIKE 'Caixa Aberta:%';

    -- Índice parcial para extrato padrão (aba ALL com includeOperational=false) sem varredura/sort desnecessários
    CREATE INDEX IF NOT EXISTS idx_tx_history_user_financial_created
      ON public.transaction_history (user_id, created_at DESC, transaction_history_id DESC)
      WHERE hidden_from_history = FALSE
        AND transaction_type NOT IN ('ITEM_CONSUMED', 'ITEM_DISCARDED', 'MYSTERY_BOX_OPENED');
  END IF;
END $$;
