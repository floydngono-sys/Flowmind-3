/*
  # Add foreign key constraint from tasks to ai_plans

  1. Changes
    - Add foreign key constraint from `tasks.plan_id` to `ai_plans.id`
    - This allows Supabase PostgREST to resolve relationships between tasks and plans
    - Enables filtering and joining tasks through their associated plans
  
  2. Notes
    - The plan_id column already exists in tasks table
    - This constraint allows tasks to be optionally linked to an AI plan
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'tasks' AND constraint_name = 'tasks_plan_id_fkey'
  ) THEN
    ALTER TABLE tasks ADD CONSTRAINT tasks_plan_id_fkey
      FOREIGN KEY (plan_id) REFERENCES ai_plans(id) ON DELETE SET NULL;
  END IF;
END $$;