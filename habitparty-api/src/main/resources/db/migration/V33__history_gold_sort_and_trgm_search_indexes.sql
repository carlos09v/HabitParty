-- V33: Índices parciais para ordenação por valor de moedas (HIGHEST_GOLD / LOWEST_GOLD com keyset pagination)
-- e índices GIN pg_trgm (quando a extensão estiver disponível) para acelerar buscas textuais LIKE '%...%' no Histórico.

DO $$
BEGIN
  IF to_regclass('public.transaction_history') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_gold_desc
      ON public.transaction_history (user_id, gold_amount DESC NULLS LAST, created_at DESC, transaction_history_id DESC)
      WHERE hidden_from_history = FALSE;

    CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_gold_asc
      ON public.transaction_history (user_id, gold_amount ASC NULLS LAST, created_at DESC, transaction_history_id DESC)
      WHERE hidden_from_history = FALSE;

    BEGIN
      CREATE EXTENSION IF NOT EXISTS pg_trgm;
    EXCEPTION
      WHEN insufficient_privilege OR undefined_file OR feature_not_supported THEN
        NULL;
    END;

    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
      CREATE INDEX IF NOT EXISTS idx_tx_history_name_trgm
        ON public.transaction_history USING gin (lower(name_snapshot) gin_trgm_ops)
        WHERE hidden_from_history = FALSE;

      CREATE INDEX IF NOT EXISTS idx_tx_history_column_trgm
        ON public.transaction_history USING gin (lower(coalesce(column_name_snapshot, '')) gin_trgm_ops)
        WHERE hidden_from_history = FALSE;

      CREATE INDEX IF NOT EXISTS idx_tx_history_desc_trgm
        ON public.transaction_history USING gin (lower(coalesce(description_snapshot, '')) gin_trgm_ops)
        WHERE hidden_from_history = FALSE;
    END IF;
  END IF;
END $$;
