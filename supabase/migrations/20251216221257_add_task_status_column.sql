/*
  # Add Status Column to Tasks

  1. Changes
    - Add `status` column to `tasks` table with three possible values:
      - 'not_started' (default)
      - 'started'
      - 'completed'
    - Migrate existing tasks based on their current `completed` and `in_progress` values
    - Keep `completed` and `in_progress` columns for backward compatibility
    
  2. Migration Strategy
    - Add new status column with default value
    - Update existing records based on current boolean fields
    - Add check constraint to ensure valid status values
*/

-- Add status column to tasks table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'status'
  ) THEN
    ALTER TABLE tasks ADD COLUMN status text DEFAULT 'not_started';
  END IF;
END $$;

-- Add check constraint for status values
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage
    WHERE table_name = 'tasks' AND constraint_name = 'tasks_status_check'
  ) THEN
    ALTER TABLE tasks ADD CONSTRAINT tasks_status_check 
      CHECK (status IN ('not_started', 'started', 'completed'));
  END IF;
END $$;

-- Migrate existing data: set status based on completed and in_progress flags
UPDATE tasks
SET status = CASE
  WHEN completed = true THEN 'completed'
  WHEN in_progress = true THEN 'started'
  ELSE 'not_started'
END
WHERE status = 'not_started';

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(user_id, status);