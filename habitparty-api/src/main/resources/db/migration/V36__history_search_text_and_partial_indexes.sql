-- V36: Colunas desnormalizadas search_text e tags_search mantidas por trigger (eliminando o OR
-- com CAST(tags_snapshot AS TEXT) que inviabilizava os 3 índices GIN pg_trgm da V33),
-- coluna hidden_at para retenção segura de registros ocultos (cron de limpeza em lotes),
-- índice GIN único parcial para busca textual, índice GIN parcial para filtro exato de #tag,
-- conversão dos índices da V23 em índices parciais (WHERE hidden_from_history = FALSE)
-- e índices parciais dedicados à visualização/restauração e limpeza de registros ocultos.

DO $$
BEGIN
  IF to_regclass('public.transaction_history') IS NOT NULL THEN
    ALTER TABLE transaction_history
      ADD COLUMN IF NOT EXISTS search_text TEXT,
      ADD COLUMN IF NOT EXISTS tags_search TEXT,
      ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMP;

    -- Função e trigger para manter search_text e tags_search sincronizados mesmo em UPDATEs em massa (JPQL/SQL).
    -- Preserva search_text = NULL quando o cron de limpeza enxuga (scrubbing) linhas ocultas antigas.
    CREATE OR REPLACE FUNCTION hp_sync_tx_history_search_columns()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $fn$
    DECLARE
      v_tags_plain TEXT := '';
      v_tags_delimited TEXT := NULL;
      v_tag TEXT;
      v_clean TEXT;
    BEGIN
      IF TG_OP = 'UPDATE'
         AND NEW.hidden_from_history = TRUE
         AND NEW.search_text IS NULL
         AND NEW.description_snapshot IS NULL
         AND NEW.column_name_snapshot IS NULL
         AND NEW.tags_snapshot IS NULL
         AND NEW.icon_snapshot IS NULL THEN
        NEW.tags_search := NULL;
        RETURN NEW;
      END IF;

      IF NEW.tags_snapshot IS NOT NULL AND cardinality(NEW.tags_snapshot) > 0 THEN
        FOREACH v_tag IN ARRAY NEW.tags_snapshot LOOP
          IF v_tag IS NOT NULL THEN
            v_clean := btrim(v_tag);
            IF v_clean <> '' THEN
              v_tags_plain := CASE WHEN v_tags_plain = '' THEN v_clean ELSE v_tags_plain || ' ' || v_clean END;
            END IF;
            v_clean := lower(btrim(replace(replace(v_tag, E'\r', ' '), E'\n', ' ')));
            IF v_clean <> '' THEN
              IF v_tags_delimited IS NULL THEN
                v_tags_delimited := E'\n' || v_clean || E'\n';
              ELSE
                v_tags_delimited := v_tags_delimited || v_clean || E'\n';
              END IF;
            END IF;
          END IF;
        END LOOP;
      END IF;

      NEW.search_text := lower(btrim(
        coalesce(NEW.name_snapshot, '')
        || CASE WHEN NEW.column_name_snapshot IS NOT NULL AND btrim(NEW.column_name_snapshot) <> ''
                THEN ' ' || btrim(NEW.column_name_snapshot) ELSE '' END
        || CASE WHEN NEW.description_snapshot IS NOT NULL AND btrim(NEW.description_snapshot) <> ''
                THEN ' ' || btrim(NEW.description_snapshot) ELSE '' END
        || CASE WHEN v_tags_plain <> ''
                THEN ' ' || v_tags_plain ELSE '' END
      ));
      NEW.tags_search := v_tags_delimited;
      RETURN NEW;
    END;
    $fn$;

    DROP TRIGGER IF EXISTS trg_tx_history_sync_search ON transaction_history;
    CREATE TRIGGER trg_tx_history_sync_search
      BEFORE INSERT OR UPDATE OF name_snapshot, column_name_snapshot, description_snapshot, tags_snapshot
      ON transaction_history
      FOR EACH ROW
      EXECUTE FUNCTION hp_sync_tx_history_search_columns();

    -- Backfill de duration_minutes_snapshot em sessões FOCUS_COMPLETED legadas que gravaram a duração em tags_snapshot[1]
    UPDATE transaction_history
    SET duration_minutes_snapshot = CASE
          WHEN btrim(tags_snapshot[1]) ~* '^\d{1,6}\s*min$' THEN
            GREATEST(1, substring(btrim(tags_snapshot[1]) FROM '^(\d{1,6})')::int)
          WHEN btrim(tags_snapshot[1]) ~* '^\d{1,6}s$' THEN
            1
          WHEN btrim(tags_snapshot[1]) ~* '^\d{1,6}m\s+\d{1,2}s$' THEN
            GREATEST(
              1,
              ROUND((
                substring(btrim(tags_snapshot[1]) FROM '^(\d{1,6})m')::int * 60
                + substring(btrim(tags_snapshot[1]) FROM 'm\s+(\d{1,2})s$')::int
              ) / 60.0)::int
            )
          ELSE duration_minutes_snapshot
        END,
        tags_snapshot = CASE
          WHEN cardinality(tags_snapshot) > 1 THEN tags_snapshot[2:cardinality(tags_snapshot)]
          ELSE ARRAY[]::text[]
        END
    WHERE transaction_type = 'FOCUS_COMPLETED'
      AND duration_minutes_snapshot IS NULL
      AND tags_snapshot IS NOT NULL
      AND cardinality(tags_snapshot) > 0
      AND btrim(tags_snapshot[1]) ~* '^(?:\d{1,6}\s*min|\d{1,6}s|\d{1,6}m\s+\d{1,2}s)$';

    -- Backfill dos registros existentes
    UPDATE transaction_history
    SET name_snapshot = name_snapshot
    WHERE search_text IS NULL
       OR (tags_snapshot IS NOT NULL AND cardinality(tags_snapshot) > 0 AND tags_search IS NULL);

    -- Dá janela graciosa de retenção (30 dias a partir da migration) para registros ocultados antes desta versão
    UPDATE transaction_history
    SET hidden_at = CURRENT_TIMESTAMP
    WHERE hidden_from_history = TRUE
      AND hidden_at IS NULL;

    -- Remove os 3 índices GIN pg_trgm da V33 (inutilizados pelo OR com tags_snapshot sem índice)
    DROP INDEX IF EXISTS idx_tx_history_name_trgm;
    DROP INDEX IF EXISTS idx_tx_history_column_trgm;
    DROP INDEX IF EXISTS idx_tx_history_desc_trgm;

    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') THEN
      CREATE INDEX IF NOT EXISTS idx_tx_history_search_trgm
        ON transaction_history USING gin (search_text gin_trgm_ops)
        WHERE hidden_from_history = FALSE;

      CREATE INDEX IF NOT EXISTS idx_tx_history_tags_search_trgm
        ON transaction_history USING gin (tags_search gin_trgm_ops)
        WHERE hidden_from_history = FALSE AND tags_search IS NOT NULL;
    END IF;

    -- Substitui os índices B-Tree não parciais da V23 por índices parciais (somente linhas visíveis)
    DROP INDEX IF EXISTS idx_tx_history_user_visible_created;
    CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_created
      ON transaction_history (user_id, created_at DESC, transaction_history_id DESC)
      WHERE hidden_from_history = FALSE;

    DROP INDEX IF EXISTS idx_tx_history_user_visible_type_created;
    CREATE INDEX IF NOT EXISTS idx_tx_history_user_visible_type_created
      ON transaction_history (user_id, transaction_type, created_at DESC, transaction_history_id DESC)
      WHERE hidden_from_history = FALSE;

    -- Índice parcial dedicado à listagem/restauração de registros ocultos
    CREATE INDEX IF NOT EXISTS idx_tx_history_user_hidden_created
      ON transaction_history (user_id, created_at DESC, transaction_history_id DESC)
      WHERE hidden_from_history = TRUE;

    -- Índices parciais para o cron noturno de purga/enxugamento e limpeza de reversal_snapshot obsoletos
    CREATE INDEX IF NOT EXISTS idx_tx_history_hidden_at
      ON transaction_history (hidden_at ASC, transaction_history_id ASC)
      WHERE hidden_from_history = TRUE AND hidden_at IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_tx_history_reversal_snapshot_candidates
      ON transaction_history (created_at ASC, transaction_history_id ASC)
      WHERE reversal_snapshot IS NOT NULL;
  END IF;
END $$;
