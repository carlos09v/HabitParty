-- V32: Tabela dedicada user_preferences (1:1 PK compartilhada com users) para centralizar
-- preferências visuais, de experiência, onboarding, foco/áudio, estado do guia inicial
-- ("Primeiros Passos") e cards de boas-vindas ocultos entre dispositivos (PC/celular).

DO $$
DECLARE
  has_theme BOOLEAN;
  has_experience_mode BOOLEAN;
  has_usage_mode BOOLEAN;
  has_primary_goals BOOLEAN;
  has_main_obstacle BOOLEAN;
  has_daily_focus_goal BOOLEAN;
  has_peak_period BOOLEAN;
  has_discipline_style BOOLEAN;
  has_focus_preferences BOOLEAN;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'users'
  ) THEN
    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id                  UUID PRIMARY KEY REFERENCES users(user_id) ON DELETE CASCADE,
      theme                    VARCHAR(40) NOT NULL DEFAULT 'dark',
      experience_mode          VARCHAR(30) NOT NULL DEFAULT 'PRODUCTIVITY',
      usage_mode               VARCHAR(20) NULL,
      primary_goals            JSONB NULL,
      main_obstacle            VARCHAR(30) NULL,
      daily_focus_goal_minutes INTEGER NULL,
      peak_period              VARCHAR(20) NULL,
      discipline_style         VARCHAR(20) NULL,
      focus_preferences        JSONB NULL,
      onboarding_guide         JSONB NOT NULL DEFAULT '{"dismissed":false,"collapsed":false,"completedSteps":[],"completedAt":null}'::jsonb,
      hidden_welcome_cards     JSONB NOT NULL DEFAULT '[]'::jsonb,
      version                  BIGINT NOT NULL DEFAULT 0,
      updated_at               TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'theme') INTO has_theme;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'experience_mode') INTO has_experience_mode;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'usage_mode') INTO has_usage_mode;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'primary_goals') INTO has_primary_goals;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'main_obstacle') INTO has_main_obstacle;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'daily_focus_goal_minutes') INTO has_daily_focus_goal;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'peak_period') INTO has_peak_period;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'discipline_style') INTO has_discipline_style;
    SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'focus_preferences') INTO has_focus_preferences;

    -- Backfill seguro dos usuários já existentes: preserva todas as preferências já configuradas
    -- e marca o guia inicial apenas como dispensado (sem completedAt falso) para contas pré-V32.
    EXECUTE format(
      'INSERT INTO user_preferences (
         user_id,
         theme,
         experience_mode,
         usage_mode,
         primary_goals,
         main_obstacle,
         daily_focus_goal_minutes,
         peak_period,
         discipline_style,
         focus_preferences,
         onboarding_guide,
         hidden_welcome_cards,
         version,
         updated_at
       )
       SELECT
         u.user_id,
         %s,
         %s,
         %s,
         %s,
         %s,
         %s,
         %s,
         %s,
         %s,
         ''{"dismissed":true,"collapsed":false,"completedSteps":[],"completedAt":null}''::jsonb,
         ''[]''::jsonb,
         0,
         CURRENT_TIMESTAMP
       FROM users u
       ON CONFLICT (user_id) DO NOTHING',
      CASE WHEN has_theme THEN 'COALESCE(u.theme, ''dark'')' ELSE '''dark''' END,
      CASE WHEN has_experience_mode THEN 'COALESCE(u.experience_mode, ''PRODUCTIVITY'')' ELSE '''PRODUCTIVITY''' END,
      CASE WHEN has_usage_mode THEN 'u.usage_mode' ELSE 'NULL' END,
      CASE WHEN has_primary_goals THEN 'u.primary_goals' ELSE 'NULL' END,
      CASE WHEN has_main_obstacle THEN 'u.main_obstacle' ELSE 'NULL' END,
      CASE WHEN has_daily_focus_goal THEN 'u.daily_focus_goal_minutes' ELSE 'NULL' END,
      CASE WHEN has_peak_period THEN 'u.peak_period' ELSE 'NULL' END,
      CASE WHEN has_discipline_style THEN 'u.discipline_style' ELSE 'NULL' END,
      CASE WHEN has_focus_preferences THEN 'u.focus_preferences' ELSE 'NULL' END
    );

    -- Remove da tabela users as 9 colunas migradas para user_preferences
    ALTER TABLE users
      DROP COLUMN IF EXISTS theme,
      DROP COLUMN IF EXISTS experience_mode,
      DROP COLUMN IF EXISTS usage_mode,
      DROP COLUMN IF EXISTS primary_goals,
      DROP COLUMN IF EXISTS main_obstacle,
      DROP COLUMN IF EXISTS daily_focus_goal_minutes,
      DROP COLUMN IF EXISTS peak_period,
      DROP COLUMN IF EXISTS discipline_style,
      DROP COLUMN IF EXISTS focus_preferences;
  END IF;
END $$;
