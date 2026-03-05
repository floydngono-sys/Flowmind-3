/*
  # Scheduling Intelligence Tables

  1. New Tables
    - `schedule_conflicts` - Stores detected conflicts with severity and resolution suggestions
    - `schedule_blocks` - User's scheduled time blocks for tasks (when/how long)
    - `rescheduling_history` - Tracks when and why tasks were rescheduled
    - `time_suggestions` - AI-generated optimal time block suggestions
    - `productivity_patterns` - User's productivity patterns by hour/day of week
    - `daily_optimization_plans` - AI-generated daily/weekly execution order plans

  2. Security
    - RLS enabled on all tables
    - Authenticated users can only access their own data

  3. Notes
    - schedule_blocks enable conflict detection (overlapping time allocations)
    - productivity_patterns learned from completed sessions
    - daily_optimization_plans regenerated on demand
*/

-- Schedule Blocks: when a task is scheduled
CREATE TABLE IF NOT EXISTS schedule_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE CASCADE,
  title text NOT NULL,
  scheduled_start timestamptz NOT NULL,
  scheduled_end timestamptz NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','in_progress','completed','skipped','rescheduled')),
  is_fixed boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE schedule_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own schedule_blocks"
  ON schedule_blocks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own schedule_blocks"
  ON schedule_blocks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own schedule_blocks"
  ON schedule_blocks FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own schedule_blocks"
  ON schedule_blocks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_schedule_blocks_user_id ON schedule_blocks(user_id);
CREATE INDEX IF NOT EXISTS idx_schedule_blocks_scheduled_start ON schedule_blocks(scheduled_start);


-- Schedule Conflicts: detected conflicts
CREATE TABLE IF NOT EXISTS schedule_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  conflict_type text NOT NULL CHECK (conflict_type IN ('overlap','overload','unrealistic_duration','back_to_back','insufficient_break','deadline_risk')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  title text NOT NULL,
  description text NOT NULL,
  affected_block_ids uuid[] NOT NULL DEFAULT '{}',
  affected_task_ids uuid[] NOT NULL DEFAULT '{}',
  suggestion text,
  better_time_suggestions jsonb DEFAULT '[]',
  auto_resolvable boolean NOT NULL DEFAULT false,
  resolved boolean NOT NULL DEFAULT false,
  resolved_at timestamptz,
  resolution_notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE schedule_conflicts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own schedule_conflicts"
  ON schedule_conflicts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own schedule_conflicts"
  ON schedule_conflicts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own schedule_conflicts"
  ON schedule_conflicts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own schedule_conflicts"
  ON schedule_conflicts FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_schedule_conflicts_user_id ON schedule_conflicts(user_id);
CREATE INDEX IF NOT EXISTS idx_schedule_conflicts_resolved ON schedule_conflicts(resolved);


-- Rescheduling History: tracks when/why tasks were rescheduled
CREATE TABLE IF NOT EXISTS rescheduling_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE SET NULL,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE SET NULL,
  task_title text NOT NULL,
  reschedule_reason text NOT NULL CHECK (reschedule_reason IN ('missed_deadline','overdue','new_priority','conflict','manual','ai_suggestion')),
  original_date timestamptz,
  new_date timestamptz NOT NULL,
  ai_reasoning text,
  suggested_by text NOT NULL DEFAULT 'user' CHECK (suggested_by IN ('user','ai')),
  accepted boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE rescheduling_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own rescheduling_history"
  ON rescheduling_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own rescheduling_history"
  ON rescheduling_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own rescheduling_history"
  ON rescheduling_history FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_rescheduling_history_user_id ON rescheduling_history(user_id);
CREATE INDEX IF NOT EXISTS idx_rescheduling_history_task_id ON rescheduling_history(task_id);


-- Productivity Patterns: learned from session history
CREATE TABLE IF NOT EXISTS productivity_patterns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hour_of_day integer NOT NULL CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
  day_of_week integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  avg_focus_score numeric(5,2) NOT NULL DEFAULT 50,
  avg_session_duration_minutes numeric(8,2) NOT NULL DEFAULT 25,
  total_sessions integer NOT NULL DEFAULT 0,
  completion_rate numeric(5,2) NOT NULL DEFAULT 50,
  energy_level text NOT NULL DEFAULT 'medium' CHECK (energy_level IN ('low','medium','high','peak')),
  last_updated timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, hour_of_day, day_of_week)
);

ALTER TABLE productivity_patterns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own productivity_patterns"
  ON productivity_patterns FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own productivity_patterns"
  ON productivity_patterns FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own productivity_patterns"
  ON productivity_patterns FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own productivity_patterns"
  ON productivity_patterns FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_productivity_patterns_user_id ON productivity_patterns(user_id);


-- Time Suggestions: AI-generated optimal time blocks
CREATE TABLE IF NOT EXISTS time_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE CASCADE,
  task_title text NOT NULL,
  suggested_start timestamptz NOT NULL,
  suggested_end timestamptz NOT NULL,
  duration_minutes integer NOT NULL,
  confidence_score numeric(5,2) NOT NULL DEFAULT 50,
  reasoning text,
  energy_match text NOT NULL DEFAULT 'medium' CHECK (energy_match IN ('low','medium','high','peak')),
  productivity_score numeric(5,2) NOT NULL DEFAULT 50,
  conflict_free boolean NOT NULL DEFAULT true,
  alternatives jsonb DEFAULT '[]',
  accepted boolean,
  accepted_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE time_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own time_suggestions"
  ON time_suggestions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own time_suggestions"
  ON time_suggestions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own time_suggestions"
  ON time_suggestions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own time_suggestions"
  ON time_suggestions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_time_suggestions_user_id ON time_suggestions(user_id);
CREATE INDEX IF NOT EXISTS idx_time_suggestions_task_id ON time_suggestions(task_id);


-- Daily Optimization Plans: AI-generated execution order
CREATE TABLE IF NOT EXISTS daily_optimization_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_date date NOT NULL,
  plan_type text NOT NULL DEFAULT 'daily' CHECK (plan_type IN ('daily','weekly')),
  ordered_task_ids uuid[] NOT NULL DEFAULT '{}',
  ordered_task_titles text[] NOT NULL DEFAULT '{}',
  total_estimated_minutes integer NOT NULL DEFAULT 0,
  recommended_start_time time,
  recommended_end_time time,
  focus_blocks jsonb DEFAULT '[]',
  break_blocks jsonb DEFAULT '[]',
  load_balance_score numeric(5,2) NOT NULL DEFAULT 50,
  optimization_reasoning text,
  daily_tips text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, plan_date, plan_type)
);

ALTER TABLE daily_optimization_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can select own daily_optimization_plans"
  ON daily_optimization_plans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own daily_optimization_plans"
  ON daily_optimization_plans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own daily_optimization_plans"
  ON daily_optimization_plans FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own daily_optimization_plans"
  ON daily_optimization_plans FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_daily_optimization_plans_user_id ON daily_optimization_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_optimization_plans_plan_date ON daily_optimization_plans(plan_date);
