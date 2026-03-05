/*
  # Add category field to goal_planning_state table

  1. New Columns
    - `category` (text, nullable) - Category/label for goal organization

  2. Changes
    - Add category column to goal_planning_state table with default NULL value
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'goal_planning_state' AND column_name = 'category'
  ) THEN
    ALTER TABLE goal_planning_state ADD COLUMN category text;
  END IF;
END $$;