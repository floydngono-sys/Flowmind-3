/*
  # Add goal_name to AI Plans

  1. Changes
    - Add `goal_name` column to `ai_plans` table to store the short name of the goal
    - This allows grouping tasks by goal in the UI
  
  2. Notes
    - Column is optional (nullable) to maintain compatibility with existing records
    - Existing plans will have NULL goal_name
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_plans' AND column_name = 'goal_name'
  ) THEN
    ALTER TABLE ai_plans ADD COLUMN goal_name text;
  END IF;
END $$;