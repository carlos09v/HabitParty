-- V26: Persistência de perfil de referência em dívidas (rewards.debt_reference_profile),
-- snapshots estruturados de recompensa/dívida (reward_type_snapshot, reward_category_snapshot,
-- duration_minutes_snapshot) no histórico de transações (REWARD_BOUGHT e DEBT_PAID),
-- índices parciais alinhados às queries reais do histórico e índices de escopo em focus_records.

ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS debt_reference_profile VARCHAR(30);

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS reward_type_snapshot VARCHAR(30);

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS reward_category_snapshot VARCHAR(30);

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS duration_minutes_snapshot INT;

CREATE INDEX IF NOT EXISTS idx_tx_history_user_reward_type_created
  ON transaction_history (user_id, reward_type_snapshot, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE
    AND transaction_type IN ('REWARD_BOUGHT', 'DEBT_PAID');

CREATE INDEX IF NOT EXISTS idx_tx_history_user_reward_cat_created
  ON transaction_history (user_id, reward_category_snapshot, created_at DESC, transaction_history_id DESC)
  WHERE hidden_from_history = FALSE
    AND transaction_type IN ('REWARD_BOUGHT', 'DEBT_PAID');

CREATE INDEX IF NOT EXISTS idx_focus_records_user_start_inventory
  ON focus_records (user_id, start_time DESC)
  WHERE inventory_item_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_focus_records_user_start_productive
  ON focus_records (user_id, start_time DESC)
  WHERE inventory_item_id IS NULL;

-- Backfill seguro para registros existentes de REWARD_BOUGHT cuja recompensa ainda existe na tabela rewards
UPDATE transaction_history th
SET reward_type_snapshot = COALESCE(th.reward_type_snapshot, r.reward_type),
    reward_category_snapshot = COALESCE(
        th.reward_category_snapshot,
        CASE WHEN r.category IS NOT NULL AND r.category NOT IN ('NONE', 'DEBT') THEN r.category ELSE NULL END
    ),
    duration_minutes_snapshot = COALESCE(
        th.duration_minutes_snapshot,
        CASE WHEN r.reward_type = 'TIME_BASED' AND r.base_duration_minutes > 0 THEN r.base_duration_minutes ELSE NULL END
    )
FROM rewards r
WHERE th.reference_id = r.reward_id
  AND th.transaction_type = 'REWARD_BOUGHT'
  AND (
    th.reward_type_snapshot IS NULL
    OR (th.reward_category_snapshot IS NULL AND r.category IS NOT NULL AND r.category NOT IN ('NONE', 'DEBT'))
    OR (r.reward_type = 'TIME_BASED' AND r.base_duration_minutes > 0 AND th.duration_minutes_snapshot IS NULL)
  );
