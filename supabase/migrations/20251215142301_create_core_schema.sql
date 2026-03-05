/*
  # FlowMind Core Database Schema

  1. New Tables
    - `users` - Extended user profiles with subscription and settings
      - `id` (uuid, primary key, references auth.users)
      - `email` (text)
      - `subscription_tier` (text, default 'free')
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `user_settings` - User preferences and configuration
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `timer_focus_duration` (integer, default 25 minutes)
      - `timer_short_break_duration` (integer, default 5 minutes)
      - `timer_long_break_duration` (integer, default 15 minutes)
      - `grace_period_seconds` (integer, default 15)
      - `notifications_enabled` (boolean, default true)
      - `daily_goal_sessions` (integer, default 4)
      - `theme` (text, default 'light')
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `sessions` - Focus and break session records
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `type` (text: 'focus', 'short_break', 'long_break')
      - `start_time` (timestamptz)
      - `end_time` (timestamptz, nullable)
      - `planned_duration` (integer, seconds)
      - `actual_duration` (integer, seconds, nullable)
      - `tag` (text, nullable)
      - `notes` (text, nullable)
      - `completed` (boolean, default false)
      - `task_id` (uuid, foreign key, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `tasks` - Task management
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `title` (text)
      - `tag` (text, nullable)
      - `estimated_duration` (integer, minutes, nullable)
      - `actual_duration` (integer, minutes, default 0)
      - `completed` (boolean, default false)
      - `in_progress` (boolean, default false)
      - `order_index` (integer, default 0)
      - `plan_id` (uuid, foreign key, nullable)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
      - `completed_at` (timestamptz, nullable)
    
    - `ai_plans` - AI-generated goal plans
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `goal_text` (text)
      - `deadline` (timestamptz, nullable)
      - `subtasks_json` (jsonb)
      - `total_estimated_minutes` (integer)
      - `created_at` (timestamptz)
    
    - `streaks` - User streak tracking
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key, unique)
      - `current_streak` (integer, default 0)
      - `longest_streak` (integer, default 0)
      - `last_session_date` (date, nullable)
      - `skip_used_this_month` (boolean, default false)
      - `total_sessions` (integer, default 0)
      - `updated_at` (timestamptz)
    
    - `ai_usage_logs` - Track AI API usage and costs
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `prompt_tokens` (integer)
      - `completion_tokens` (integer)
      - `total_tokens` (integer)
      - `model` (text)
      - `cost_usd` (decimal)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to access only their own data
*/

-- Users table (extends auth.users)
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  subscription_tier text DEFAULT 'free' CHECK (subscription_tier IN ('free', 'pro')),
  onboarding_completed boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile"
  ON users FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON users FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- User settings table
CREATE TABLE IF NOT EXISTS user_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  timer_focus_duration integer DEFAULT 1500, -- 25 minutes in seconds
  timer_short_break_duration integer DEFAULT 300, -- 5 minutes
  timer_long_break_duration integer DEFAULT 900, -- 15 minutes
  grace_period_seconds integer DEFAULT 15,
  notifications_enabled boolean DEFAULT true,
  daily_goal_sessions integer DEFAULT 4,
  theme text DEFAULT 'light' CHECK (theme IN ('light', 'dark')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own settings"
  ON user_settings FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own settings"
  ON user_settings FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can insert own settings"
  ON user_settings FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Sessions table
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  type text NOT NULL CHECK (type IN ('focus', 'short_break', 'long_break')),
  start_time timestamptz DEFAULT now(),
  end_time timestamptz,
  planned_duration integer NOT NULL, -- in seconds
  actual_duration integer,
  tag text,
  notes text,
  completed boolean DEFAULT false,
  task_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own sessions"
  ON sessions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own sessions"
  ON sessions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sessions"
  ON sessions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_user_created ON sessions(user_id, created_at DESC);

-- Tasks table
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  tag text,
  estimated_duration integer, -- in minutes
  actual_duration integer DEFAULT 0,
  completed boolean DEFAULT false,
  in_progress boolean DEFAULT false,
  order_index integer DEFAULT 0,
  plan_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own tasks"
  ON tasks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own tasks"
  ON tasks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own tasks"
  ON tasks FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own tasks"
  ON tasks FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(user_id, completed);
CREATE INDEX IF NOT EXISTS idx_tasks_order ON tasks(user_id, order_index);

-- AI Plans table
CREATE TABLE IF NOT EXISTS ai_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  goal_text text NOT NULL,
  deadline timestamptz,
  subtasks_json jsonb NOT NULL,
  total_estimated_minutes integer,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own plans"
  ON ai_plans FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own plans"
  ON ai_plans FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_ai_plans_user_id ON ai_plans(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_plans_created ON ai_plans(created_at DESC);

-- Streaks table
CREATE TABLE IF NOT EXISTS streaks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  current_streak integer DEFAULT 0,
  longest_streak integer DEFAULT 0,
  last_session_date date,
  skip_used_this_month boolean DEFAULT false,
  total_sessions integer DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE streaks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own streaks"
  ON streaks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own streaks"
  ON streaks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own streaks"
  ON streaks FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- AI Usage Logs table
CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  prompt_tokens integer NOT NULL,
  completion_tokens integer NOT NULL,
  total_tokens integer NOT NULL,
  model text NOT NULL,
  cost_usd decimal(10, 6),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ai_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own AI usage"
  ON ai_usage_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_ai_usage_user_id ON ai_usage_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_created ON ai_usage_logs(created_at DESC);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_settings_updated_at BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sessions_updated_at BEFORE UPDATE ON sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_streaks_updated_at BEFORE UPDATE ON streaks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();