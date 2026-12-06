-- V30: Trava anti-exploit de reatribuição de tarefa após elevação de esforço por foco (task_link_locked)
-- e índices parciais/compostos para eliminar full table scans em cupons, paginação por tarefa e snapshot de foco.

-- 1. Coluna anti-exploit em focus_records: impede transferir uma sessão já usada em upgrade de esforço para outra tarefa
ALTER TABLE focus_records
  ADD COLUMN IF NOT EXISTS task_link_locked BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Índice parcial para consolidação cronológica de sessões de cupons (findAllByInventoryItemIdOrderByStartTimeAsc)
CREATE INDEX IF NOT EXISTS idx_focus_records_inventory_item_start
  ON focus_records (inventory_item_id, start_time ASC)
  WHERE inventory_item_id IS NOT NULL;

-- 3. Índice parcial ordenado para paginação do histórico de foco por tarefa (substitui idx_focus_records_task_id)
CREATE INDEX IF NOT EXISTS idx_focus_records_task_end_start
  ON focus_records (task_id, end_time DESC, start_time DESC)
  WHERE task_id IS NOT NULL;

DROP INDEX IF EXISTS idx_focus_records_task_id;

-- 4. Índice covering (Index-Only Scan) para somar minutos focados hoje por tarefa no carregamento de boards/colunas
CREATE INDEX IF NOT EXISTS idx_focus_records_user_end_productive_task
  ON focus_records (user_id, end_time DESC)
  INCLUDE (task_id, duration_minutes)
  WHERE inventory_item_id IS NULL AND task_id IS NOT NULL;

-- 5. Índice composto em transaction_history para lookup em lote por reference_id (elevação de esforço e notas de cupom)
CREATE INDEX IF NOT EXISTS idx_tx_history_user_type_ref_created
  ON transaction_history (user_id, transaction_type, reference_id, created_at DESC)
  WHERE reference_id IS NOT NULL;
