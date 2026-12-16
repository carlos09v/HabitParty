-- V37: Adiciona marcação de Meta (is_goal) em rewards com índice único parcial por usuário
-- (no máximo 1 pacote/recompensa pode ser a meta ativa por usuário) e metadados de
-- encerramento em inventory_items para a aba Passados paginada (resolved_at + original_duration_seconds).
ALTER TABLE rewards
  ADD COLUMN IF NOT EXISTS is_goal BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_rewards_user_goal
  ON rewards (user_id)
  WHERE is_goal = TRUE;

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS original_duration_seconds INT;

-- Backfill seguro a partir do histórico de transações NÃO estornadas,
-- alinhando transaction_type ao status final do item (CONSUMED / DISCARDED).
WITH ranked_tx AS (
  SELECT reference_id,
         CASE
           WHEN transaction_type = 'ITEM_CONSUMED' THEN 'CONSUMED'
           ELSE 'DISCARDED'
         END AS expected_status,
         created_at,
         duration_minutes_snapshot,
         transaction_history_id
  FROM transaction_history
  WHERE reference_id IS NOT NULL
    AND reversed_at IS NULL
    AND transaction_type IN ('ITEM_CONSUMED', 'ITEM_DISCARDED')
),
latest_tx AS (
  SELECT DISTINCT ON (reference_id, expected_status)
         reference_id,
         expected_status,
         created_at,
         duration_minutes_snapshot
  FROM ranked_tx
  ORDER BY reference_id, expected_status, created_at DESC, transaction_history_id DESC
)
UPDATE inventory_items ii
SET resolved_at = COALESCE(ii.resolved_at, latest_tx.created_at),
    original_duration_seconds = COALESCE(
        ii.original_duration_seconds,
        CASE
          WHEN ii.reward_type_snapshot = 'TIME_BASED' AND latest_tx.duration_minutes_snapshot > 0
            THEN latest_tx.duration_minutes_snapshot * 60
          ELSE NULL
        END
    )
FROM latest_tx
WHERE ii.inventory_item_id = latest_tx.reference_id
  AND ii.status = latest_tx.expected_status
  AND (ii.resolved_at IS NULL OR ii.original_duration_seconds IS NULL);

-- Backfill de original_duration_seconds para cupons TIME_BASED pré-V37 ainda ativos
-- (AVAILABLE / IN_FOCUS), somando segundos já registrados em focus_records + remaining_seconds.
WITH spent_focus AS (
  SELECT inventory_item_id,
         SUM(GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (end_time - start_time)))))::BIGINT AS spent_seconds
  FROM focus_records
  WHERE inventory_item_id IS NOT NULL
  GROUP BY inventory_item_id
)
UPDATE inventory_items ii
SET original_duration_seconds = LEAST(
      2147483647,
      GREATEST(0, COALESCE(ii.remaining_seconds, 0))::BIGINT + COALESCE(sf.spent_seconds, 0)
    )::INT
FROM spent_focus sf
WHERE ii.inventory_item_id = sf.inventory_item_id
  AND ii.reward_type_snapshot = 'TIME_BASED'
  AND ii.status IN ('AVAILABLE', 'IN_FOCUS')
  AND ii.original_duration_seconds IS NULL
  AND (GREATEST(0, COALESCE(ii.remaining_seconds, 0))::BIGINT + COALESCE(sf.spent_seconds, 0)) > 0;

UPDATE inventory_items ii
SET original_duration_seconds = ii.remaining_seconds
WHERE ii.reward_type_snapshot = 'TIME_BASED'
  AND ii.status IN ('AVAILABLE', 'IN_FOCUS')
  AND ii.original_duration_seconds IS NULL
  AND ii.remaining_seconds > 0;

-- Índice parcial de expressão alinhado ao ORDER BY de findPastByUserId (COALESCE + desempate por ID).
CREATE INDEX IF NOT EXISTS idx_inventory_items_user_past_resolved
  ON inventory_items (user_id, COALESCE(resolved_at, acquired_at) DESC, acquired_at DESC, inventory_item_id DESC)
  WHERE status IN ('CONSUMED', 'DISCARDED');
