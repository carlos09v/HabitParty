-- V31: Suporte a reabertura incremental de Afazeres (To-Do) mantendo o piso já pago
-- (claimed_xp, claimed_coins, claimed_effort_units, claimed_difficulty) para crédito apenas do delta,
-- garantia de suporte a até 40 caracteres em checklist_item.name,
-- e persistência sincronizada de preferências de Foco/Áudio em users.focus_preferences.

DO $$
DECLARE
  checklist_name_len INTEGER;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'todo'
  ) THEN
    ALTER TABLE todo
      ADD COLUMN IF NOT EXISTS claimed_xp INTEGER NOT NULL DEFAULT 0;

    ALTER TABLE todo
      ADD COLUMN IF NOT EXISTS claimed_coins NUMERIC(19, 2) NOT NULL DEFAULT 0.00;

    ALTER TABLE todo
      ADD COLUMN IF NOT EXISTS claimed_effort_units INTEGER NOT NULL DEFAULT 0;

    ALTER TABLE todo
      ADD COLUMN IF NOT EXISTS claimed_difficulty VARCHAR(30) NULL;

    ALTER TABLE todo
      ADD COLUMN IF NOT EXISTS last_completion_rewarded BOOLEAN NOT NULL DEFAULT FALSE;

    -- Backfill de Afazeres já concluídos a partir da transação TODO_COMPLETED mais recente
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'transaction_history'
    ) AND EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'tasks'
    ) THEN
      UPDATE todo td
      SET
        claimed_xp = GREATEST(0, COALESCE(tx.xp_amount, 0)),
        claimed_coins = GREATEST(0.00, COALESCE(tx.gold_amount, 0.00)),
        claimed_effort_units = GREATEST(1, COALESCE(tx.effort_units_snapshot, 1)),
        claimed_difficulty = COALESCE(tx.difficulty_snapshot, t.difficulty),
        last_completion_rewarded = (t.status = 'COMPLETED')
      FROM tasks t
      INNER JOIN LATERAL (
        SELECT th.xp_amount, th.gold_amount, th.effort_units_snapshot, th.difficulty_snapshot
        FROM transaction_history th
        WHERE th.user_id = t.user_id
          AND th.transaction_type = 'TODO_COMPLETED'
          AND th.reference_id = t.task_id
        ORDER BY th.created_at DESC, th.transaction_history_id DESC
        LIMIT 1
      ) tx ON TRUE
      WHERE td.task_id = t.task_id
        AND td.completed_at IS NOT NULL
        AND td.claimed_effort_units = 0;

      UPDATE todo td
      SET last_completion_rewarded = TRUE
      FROM tasks t
      WHERE td.task_id = t.task_id
        AND t.status = 'COMPLETED'
        AND td.completed_at IS NOT NULL
        AND td.last_completion_rewarded = FALSE;
    END IF;
  END IF;

  -- Garante que checklist_item.name suporte ao menos 40 caracteres sem encurtar colunas já mais largas (ex.: VARCHAR(255))
  SELECT character_maximum_length
  INTO checklist_name_len
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'checklist_item'
    AND column_name = 'name';

  IF checklist_name_len IS NOT NULL AND checklist_name_len < 40 THEN
    ALTER TABLE checklist_item
      ALTER COLUMN name TYPE VARCHAR(40);
  END IF;

  -- Preferências sincronizadas de Pomodoro e Áudio do usuário (JSONB)
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'users'
  ) THEN
    ALTER TABLE users
      ADD COLUMN IF NOT EXISTS focus_preferences JSONB;
  END IF;
END $$;
