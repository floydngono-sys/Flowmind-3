/*
  # Add priority field to tasks

  1. New Columns
    - `priority` (text) - Task priority level (high, medium, low)
      - Default: 'medium'
      - Values: 'high', 'medium', 'low'

  2. Changes
    - Add priority column to tasks table
    - Set default value to 'medium' for all existing tasks
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'priority'
  ) THEN
    ALTER TABLE tasks ADD COLUMN priority text DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low'));
  END IF;
END $$;