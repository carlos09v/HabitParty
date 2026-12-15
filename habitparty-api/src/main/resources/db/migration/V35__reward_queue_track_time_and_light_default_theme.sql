-- V35: Registro opcional de tempo de foco por item da lista de recompensas (track_time + link em focus_records)
-- e mudança do tema padrão de novos registros de user_preferences para 'light' (sem alterar usuários existentes).

ALTER TABLE reward_queue_items
  ADD COLUMN IF NOT EXISTS track_time BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE focus_records
  ADD COLUMN IF NOT EXISTS reward_queue_item_id UUID REFERENCES reward_queue_items(reward_queue_item_id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS queue_item_title_snapshot VARCHAR(120);

CREATE INDEX IF NOT EXISTS idx_focus_records_user_queue_item
  ON focus_records (user_id, reward_queue_item_id)
  INCLUDE (start_time, end_time, duration_minutes)
  WHERE reward_queue_item_id IS NOT NULL;

ALTER TABLE user_preferences
  ALTER COLUMN theme SET DEFAULT 'light';
