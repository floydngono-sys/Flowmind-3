/*
  # Add AI Enhancement Columns to Tasks Table

  1. New Columns
    - `description` (text) - Task description for detailed context
    - `ai_next_steps` (json) - AI-generated next steps array
    - `ai_micro_steps` (json) - AI-generated micro steps for execution
    - `ai_decision_tree` (json) - AI-generated decision tree for task planning
    - `ai_risk_score` (number) - Numeric risk score (0-100)
    - `ai_risk_level` (text) - Risk level category (low, medium, high, critical)
    - `ai_prediction` (json) - AI prediction data including completion likelihood and duration
    - `last_ai_run_at` (datetime) - Timestamp of last AI analysis run

  2. Changes
    - All columns are nullable to maintain backward compatibility
    - No RLS changes required - existing policies apply to all columns

  3. Notes
    - These columns support advanced AI-driven task planning features
    - JSON columns allow flexible storage of various AI-generated data structures
*/

DO $$
BEGIN
  -- Add description column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'description'
  ) THEN
    ALTER TABLE tasks ADD COLUMN description text;
  END IF;

  -- Add ai_next_steps column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_next_steps'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_next_steps json;
  END IF;

  -- Add ai_micro_steps column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_micro_steps'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_micro_steps json;
  END IF;

  -- Add ai_decision_tree column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_decision_tree'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_decision_tree json;
  END IF;

  -- Add ai_risk_score column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_risk_score'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_risk_score numeric;
  END IF;

  -- Add ai_risk_level column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_risk_level'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_risk_level text;
  END IF;

  -- Add ai_prediction column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'ai_prediction'
  ) THEN
    ALTER TABLE tasks ADD COLUMN ai_prediction json;
  END IF;

  -- Add last_ai_run_at column
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'last_ai_run_at'
  ) THEN
    ALTER TABLE tasks ADD COLUMN last_ai_run_at timestamptz;
  END IF;
END $$;