/*
  # Add Goal-Based Planning Pipeline Tables

  ## Summary
  Adds comprehensive goal planning support with Daily goal → Subtasks → Pomodoros pipeline.
  Tracks goal decomposition, subtask progress, and pomodoro session mapping.

  ## Changes

  1. New Tables
    - `goal_planning_state` - Tracks pipeline progression through 5 stages
      - Stores goal metadata, progress metrics, and pipeline state
      - Links AI plan to pomodoro sessions
      - Records timestamps for each pipeline stage
    
    - `session_pomodoros` - Maps sessions to specific goals and subtasks
      - Tracks which pomodoro in a sequence (e.g., "2 of 3")
      - Stores estimated vs actual minutes
      - Enables detailed session-to-goal analytics
    
    - `goal_pipeline_events` - Immutable audit trail of goal progression
      - Records state transitions and major events
      - Stores event-specific metadata
      - Enables analytics and replay capabilities

  2. Updated Tables
    - `ai_plans` - Add goal-specific columns
      - `is_daily_goal` - Mark as daily goal
      - `target_date` - Goal deadline
      - `priority` - High/medium/low
      - `decomposition_status` - Track AI decomposition state
      - `total_pomodoros_planned` - Total sessions for goal
    
    - `tasks` - Link subtasks to goals
      - `goal_planning_state_id` - Parent goal reference
      - `pomodoro_count` - Sessions needed for subtask
      - `is_subtask_of_goal` - Flag subtasks created from goals
      - `subtask_order_in_goal` - Ordering within goal

  ## Security
    - Enable RLS on all goal-related tables
    - Users can only access their own goals and progress
    - All policies follow principle of least privilege

  ## Important Notes
    - Pipeline states: goal_set → decomposing → decomposed → sessions_created → in_progress → completed
    - Subtasks are stored as regular tasks with goal linkage
    - Progress calculated by comparing completed vs total sessions
    - Supports goal abandonment and rescheduling
    - Offline-friendly with local queue support
*/

-- Create goal_planning_state table for pipeline tracking
CREATE TABLE IF NOT EXISTS goal_planning_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  plan_id uuid REFERENCES ai_plans(id) ON DELETE CASCADE NOT NULL,
  
  -- Pipeline state tracking
  pipeline_state text NOT NULL CHECK (pipeline_state IN ('goal_set', 'decomposing', 'decomposed', 'sessions_created', 'in_progress', 'completed', 'abandoned')),
  
  -- Timestamps for each pipeline stage
  goal_set_at timestamptz DEFAULT now(),
  decomposition_started_at timestamptz,
  decomposition_completed_at timestamptz,
  sessions_created_at timestamptz,
  in_progress_at timestamptz,
  completed_at timestamptz,
  
  -- Progress metrics
  total_subtasks integer DEFAULT 0,
  completed_subtasks integer DEFAULT 0,
  total_sessions_planned integer DEFAULT 0,
  completed_sessions integer DEFAULT 0,
  
  -- Goal metadata
  goal_title text NOT NULL,
  goal_description text,
  target_date date,
  priority text DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low')),
  
  -- Pomodoro configuration
  sessions_per_subtask integer DEFAULT 1,
  flexible_session_count boolean DEFAULT false,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE goal_planning_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own goal planning states"
  ON goal_planning_state FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create goal planning states"
  ON goal_planning_state FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own goal planning states"
  ON goal_planning_state FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_goal_planning_state_user_id ON goal_planning_state(user_id);
CREATE INDEX IF NOT EXISTS idx_goal_planning_state_plan_id ON goal_planning_state(plan_id);
CREATE INDEX IF NOT EXISTS idx_goal_planning_state_pipeline ON goal_planning_state(user_id, pipeline_state);
CREATE INDEX IF NOT EXISTS idx_goal_planning_state_target_date ON goal_planning_state(user_id, target_date DESC);
CREATE INDEX IF NOT EXISTS idx_goal_planning_state_updated ON goal_planning_state(user_id, updated_at DESC);

-- Create session_pomodoros table for session-to-goal mapping
CREATE TABLE IF NOT EXISTS session_pomodoros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  session_id uuid REFERENCES sessions(id) ON DELETE CASCADE NOT NULL,
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE NOT NULL,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE CASCADE NOT NULL,
  
  -- Pomodoro sequence tracking
  pomodoro_number integer NOT NULL,
  total_pomodoros_for_task integer NOT NULL,
  
  -- Task metadata at time of session
  subtask_title text NOT NULL,
  estimated_minutes integer,
  actual_minutes integer,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE session_pomodoros ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own session pomodoros"
  ON session_pomodoros FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create session pomodoros"
  ON session_pomodoros FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own session pomodoros"
  ON session_pomodoros FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_session_pomodoros_user_goal ON session_pomodoros(user_id, goal_planning_state_id);
CREATE INDEX IF NOT EXISTS idx_session_pomodoros_session ON session_pomodoros(session_id);
CREATE INDEX IF NOT EXISTS idx_session_pomodoros_task ON session_pomodoros(task_id);

-- Create goal_pipeline_events table for audit trail
CREATE TABLE IF NOT EXISTS goal_pipeline_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE CASCADE NOT NULL,
  
  event_type text NOT NULL CHECK (event_type IN ('goal_created', 'decomposition_started', 'decomposition_completed', 'session_created', 'session_completed', 'goal_completed', 'goal_abandoned', 'goal_rescheduled')),
  event_data jsonb,
  metadata jsonb,
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE goal_pipeline_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own pipeline events"
  ON goal_pipeline_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create pipeline events"
  ON goal_pipeline_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_goal_pipeline_events_user ON goal_pipeline_events(user_id);
CREATE INDEX IF NOT EXISTS idx_goal_pipeline_events_goal ON goal_pipeline_events(goal_planning_state_id);
CREATE INDEX IF NOT EXISTS idx_goal_pipeline_events_event_type ON goal_pipeline_events(event_type);
CREATE INDEX IF NOT EXISTS idx_goal_pipeline_events_created ON goal_pipeline_events(created_at DESC);

-- Enhance ai_plans table with goal-specific columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_plans' AND column_name = 'is_daily_goal'
  ) THEN
    ALTER TABLE ai_plans ADD COLUMN is_daily_goal boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_plans' AND column_name = 'target_date'
  ) THEN
    ALTER TABLE ai_plans ADD COLUMN target_date date;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_plans' AND column_name = 'priority'
  ) THEN
    ALTER TABLE ai_plans ADD COLUMN priority text DEFAULT 'medium' CHECK (priority IN ('high', 'medium', 'low'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_plans' AND column_name = 'decomposition_status'
  ) THEN
    ALTER TABLE ai_plans ADD COLUMN decomposition_status text DEFAULT 'pending' CHECK (decomposition_status IN ('pending', 'completed', 'failed'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'ai_plans' AND column_name = 'total_pomodoros_planned'
  ) THEN
    ALTER TABLE ai_plans ADD COLUMN total_pomodoros_planned integer;
  END IF;
END $$;

-- Enhance tasks table with goal linkage columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'goal_planning_state_id'
  ) THEN
    ALTER TABLE tasks ADD COLUMN goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'pomodoro_count'
  ) THEN
    ALTER TABLE tasks ADD COLUMN pomodoro_count integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'is_subtask_of_goal'
  ) THEN
    ALTER TABLE tasks ADD COLUMN is_subtask_of_goal boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'subtask_order_in_goal'
  ) THEN
    ALTER TABLE tasks ADD COLUMN subtask_order_in_goal integer;
  END IF;
END $$;

-- Create indexes for goal-linked tasks
CREATE INDEX IF NOT EXISTS idx_tasks_goal_planning_state ON tasks(goal_planning_state_id);
CREATE INDEX IF NOT EXISTS idx_tasks_is_subtask_of_goal ON tasks(user_id, is_subtask_of_goal);
CREATE INDEX IF NOT EXISTS idx_tasks_subtask_order ON tasks(goal_planning_state_id, subtask_order_in_goal);