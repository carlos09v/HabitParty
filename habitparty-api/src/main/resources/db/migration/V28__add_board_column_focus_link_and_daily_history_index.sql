-- V28: Visibilidade e vínculo opcional entre colunas do Kanban (board_columns) e atividades de foco
-- (focus_activity), além de índice composto em transaction_history para histórico semanal de Diárias.

ALTER TABLE board_columns
  ADD COLUMN IF NOT EXISTS include_in_focus BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE board_columns
  ADD COLUMN IF NOT EXISTS linked_focus_activity_id UUID NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'board_columns'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'focus_activity'
  ) THEN
    ALTER TABLE public.board_columns
      DROP CONSTRAINT IF EXISTS fk_board_columns_linked_focus_activity;
    ALTER TABLE public.board_columns
      ADD CONSTRAINT fk_board_columns_linked_focus_activity
      FOREIGN KEY (linked_focus_activity_id)
      REFERENCES public.focus_activity (focus_activity_id)
      ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_board_columns_linked_focus_activity
  ON board_columns (linked_focus_activity_id)
  WHERE linked_focus_activity_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tx_history_user_type_created
  ON transaction_history (user_id, transaction_type, created_at DESC);
