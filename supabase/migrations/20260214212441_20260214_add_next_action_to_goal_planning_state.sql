/*
  # Add next_action field to goal_planning_state

  1. New Columns
    - `next_action` (text) - Stores the next action for a goal
  
  2. Changes
    - Add next_action column to goal_planning_state table
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'goal_planning_state' AND column_name = 'next_action'
  ) THEN
    ALTER TABLE goal_planning_state ADD COLUMN next_action text;
  END IF;
END $$;