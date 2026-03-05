/*
  # Add is_goal column to tasks table

  ## Summary
  Adds support for marking tasks as goals so they can be decomposed into subtasks.
  Goals are top-level tasks that can be decomposed into 3-8 steps.

  ## Changes
  1. New Column
    - `is_goal` (boolean) - Marks a task as a goal that can be decomposed
    - `goal_parent_id` (uuid) - References the goal task this subtask belongs to (for hierarchical grouping)

  ## Security
    - Enable RLS policies already exist
    - No new tables needed, using existing tasks table
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'is_goal'
  ) THEN
    ALTER TABLE tasks ADD COLUMN is_goal boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'goal_parent_id'
  ) THEN
    ALTER TABLE tasks ADD COLUMN goal_parent_id uuid REFERENCES tasks(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tasks_is_goal ON tasks(user_id, is_goal);
CREATE INDEX IF NOT EXISTS idx_tasks_goal_parent_id ON tasks(user_id, goal_parent_id);