-- V38: Adiciona preferência global auto_upgrade_effort_on_complete (padrão TRUE) em user_preferences
-- para elevar automaticamente o esforço/recompensa de Diárias e Afazeres com tempo focado acima da
-- dificuldade configurada no momento da conclusão.

DO $$
BEGIN
  IF to_regclass('public.user_preferences') IS NOT NULL THEN
    ALTER TABLE user_preferences
      ADD COLUMN IF NOT EXISTS auto_upgrade_effort_on_complete BOOLEAN NOT NULL DEFAULT TRUE;
  END IF;
END $$;
