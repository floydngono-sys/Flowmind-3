/*
  # Add ai_risk_notes column to tasks

  1. Modified Tables
    - `tasks`
      - `ai_risk_notes` (text) - Short concatenation of key risk factors from AI prediction

  2. Notes
    - Safe additive migration using IF NOT EXISTS check
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_risk_notes'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_risk_notes text;
  END IF;
END $$;
