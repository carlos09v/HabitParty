-- V34: Fila opcional de itens por recompensa (reward_queue_items), vínculo de item da fila
-- no inventário (inventory_items.selected_queue_*) e suporte a estorno real e rastreável
-- no extrato (transaction_history.reversal_snapshot / reversed_at).

ALTER TABLE transaction_history
  ADD COLUMN IF NOT EXISTS reversal_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS reversed_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_tx_history_user_debt_active
  ON transaction_history (user_id, reference_id, created_at DESC, transaction_history_id DESC)
  WHERE transaction_type = 'DEBT_PAID' AND reversed_at IS NULL;

ALTER TABLE inventory_items
  ADD COLUMN IF NOT EXISTS selected_queue_item_id UUID,
  ADD COLUMN IF NOT EXISTS selected_queue_title VARCHAR(120),
  ADD COLUMN IF NOT EXISTS selected_queue_url VARCHAR(500);

CREATE TABLE IF NOT EXISTS reward_queue_items (
  reward_queue_item_id UUID PRIMARY KEY,
  user_id              UUID NOT NULL,
  reward_id            UUID NOT NULL,
  title                VARCHAR(120) NOT NULL,
  url                  VARCHAR(500),
  completed            BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at         TIMESTAMP,
  order_index          INT NOT NULL DEFAULT 0,
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reward_queue_user_reward_order
  ON reward_queue_items (user_id, reward_id, order_index ASC, created_at ASC);

-- Remove suporte legado de Etapas Recompensadas (subtask reward) em checklist_item;
-- o escalonamento de esforço acima de Difícil 1x passa a ser feito exclusivamente por tempo em Foco.
ALTER TABLE checklist_item
  DROP COLUMN IF EXISTS is_rewarded;

-- Preferência de estilo visual da interface (CLEAN = Limpo padrão, COLORFUL = Colorido intermediário).
ALTER TABLE user_preferences
  ADD COLUMN IF NOT EXISTS ui_style VARCHAR(20) NOT NULL DEFAULT 'CLEAN';
