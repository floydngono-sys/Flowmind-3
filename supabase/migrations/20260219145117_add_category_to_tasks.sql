/*
  # Add category field to tasks table

  1. New Columns
    - `category` (text, nullable) - Category/label for task organization

  2. Changes
    - Add category column to tasks table with default NULL value
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'category'
  ) THEN
    ALTER TABLE tasks ADD COLUMN category text;
  END IF;
END $$;