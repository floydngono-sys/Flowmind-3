/*
  # Add Task Dependencies Support

  1. New Tables
    - `task_dependencies`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to users)
      - `dependent_task_id` (uuid, foreign key to tasks - the task that depends on another)
      - `prerequisite_task_id` (uuid, foreign key to tasks - the task that must be completed first)
      - `created_at` (timestamptz)
      - Constraints: no self-dependencies, unique pairs
      
  2. Indexes
    - Indexes on user_id, dependent_task_id, and prerequisite_task_id for efficient queries
    
  3. Security
    - Enable RLS on `task_dependencies` table
    - Add policies for users to manage their own task dependencies
    
  4. Notes
    - Stores dependency relationships between tasks
    - Prerequisite task must be completed before dependent task can be completed
    - Cycle detection must be enforced at application layer
    - Cascade delete when tasks are deleted
*/

CREATE TABLE IF NOT EXISTS task_dependencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  dependent_task_id uuid REFERENCES tasks(id) ON DELETE CASCADE NOT NULL,
  prerequisite_task_id uuid REFERENCES tasks(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  
  CONSTRAINT no_self_dependency CHECK (dependent_task_id != prerequisite_task_id),
  CONSTRAINT unique_dependency UNIQUE(dependent_task_id, prerequisite_task_id)
);

CREATE INDEX IF NOT EXISTS idx_task_dependencies_user_id ON task_dependencies(user_id);
CREATE INDEX IF NOT EXISTS idx_task_dependencies_dependent ON task_dependencies(dependent_task_id);
CREATE INDEX IF NOT EXISTS idx_task_dependencies_prerequisite ON task_dependencies(prerequisite_task_id);

ALTER TABLE task_dependencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own task dependencies"
  ON task_dependencies FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create task dependencies"
  ON task_dependencies FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own task dependencies"
  ON task_dependencies FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
