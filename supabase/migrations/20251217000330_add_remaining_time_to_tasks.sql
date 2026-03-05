/*
  # Add remaining time tracking to tasks

  1. Changes
    - Add `remaining_seconds` column to tasks table to store the remaining time when a task is paused
    - This allows tasks to be resumed from where they left off

  2. Details
    - `remaining_seconds` (integer, nullable) - Stores the remaining time in seconds when task is paused
    - Defaults to null for new tasks
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'remaining_seconds'
  ) THEN
    ALTER TABLE tasks ADD COLUMN remaining_seconds integer;
  END IF;
END $$;