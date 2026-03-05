/*
  # Add Deadline Column to Tasks Table

  ## Summary
  Adds deadline support for individual subtasks, enabling granular deadline tracking within goal decomposition.

  ## Changes
  1. New Column on `tasks` table
    - `deadline` (date, nullable) - Individual task/subtask deadline date
    - Allows each subtask to have its own deadline independent of or in line with the parent goal
  
  2. Indexes
    - Added index on (user_id, deadline) for efficient deadline-based queries

  ## Important Notes
    - For subtasks within a goal, this deadline can be set independently or aligned with goal_planning_state.target_date
    - Existing tasks will have NULL deadline values
    - Supports deadline-based sorting and filtering
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'deadline'
  ) THEN
    ALTER TABLE tasks ADD COLUMN deadline date;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(user_id, deadline DESC);
