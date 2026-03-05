/*
  # Add Paused Status to Tasks

  1. Changes
    - Update the status check constraint to include 'paused' as a valid value
    - Valid statuses are now: 'not_started', 'started', 'paused', 'completed'
    
  2. Notes
    - 'paused' status is used when a task session is paused on the focus page
    - 'started' status is used when a task is actively running
*/

-- Drop the existing check constraint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage
    WHERE table_name = 'tasks' AND constraint_name = 'tasks_status_check'
  ) THEN
    ALTER TABLE tasks DROP CONSTRAINT tasks_status_check;
  END IF;
END $$;

-- Add updated check constraint with paused status
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check 
  CHECK (status IN ('not_started', 'started', 'paused', 'completed'));