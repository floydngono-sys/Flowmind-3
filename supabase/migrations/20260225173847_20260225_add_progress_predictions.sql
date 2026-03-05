/*
  # Progress Predictions and Risk Analysis

  1. New Tables
    - `progress_predictions`
      - Stores AI-generated predictions for task completion
      - Tracks completion likelihood, risk factors, and deadline suggestions
      - Links to tasks and goal planning states
    
    - `risk_factors`
      - Stores identified risk factors for tasks
      - Includes severity, category, and mitigation suggestions
      - Links to progress predictions
    
    - `historical_task_patterns`
      - Stores aggregated data from completed tasks for pattern analysis
      - Used by AI to identify similar tasks and predict outcomes
      - Includes completion rates, average durations, common blockers

  2. Security
    - Enable RLS on all new tables
    - Add policies for authenticated users to access their own data only
    - Restrict access based on user_id ownership

  3. Indexes
    - Add indexes for frequently queried columns
    - Optimize for task_id and user_id lookups
*/

-- Progress predictions table
CREATE TABLE IF NOT EXISTS progress_predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  goal_planning_state_id uuid REFERENCES goal_planning_state(id) ON DELETE SET NULL,
  
  -- Prediction metrics
  completion_likelihood numeric(5,2) NOT NULL CHECK (completion_likelihood >= 0 AND completion_likelihood <= 100),
  confidence_score numeric(5,2) NOT NULL DEFAULT 0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  predicted_completion_date timestamptz,
  suggested_deadline_adjustment interval,
  
  -- Analysis metadata
  similar_tasks_analyzed int DEFAULT 0,
  analysis_factors jsonb DEFAULT '[]'::jsonb,
  prediction_reasoning text,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(task_id, created_at)
);

-- Risk factors table
CREATE TABLE IF NOT EXISTS risk_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  prediction_id uuid NOT NULL REFERENCES progress_predictions(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  
  -- Risk details
  factor_type text NOT NULL CHECK (factor_type IN ('scope_creep', 'time_estimation', 'dependency', 'complexity', 'resource', 'historical_pattern', 'workload', 'other')),
  severity text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  title text NOT NULL,
  description text NOT NULL,
  impact_score numeric(5,2) DEFAULT 0 CHECK (impact_score >= 0 AND impact_score <= 100),
  
  -- Mitigation
  mitigation_suggestion text,
  is_actionable boolean DEFAULT true,
  
  -- Timestamps
  created_at timestamptz DEFAULT now(),
  
  CONSTRAINT valid_risk_data CHECK (char_length(title) > 0 AND char_length(description) > 0)
);

-- Historical task patterns table
CREATE TABLE IF NOT EXISTS historical_task_patterns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  -- Pattern identification
  pattern_key text NOT NULL,
  category text,
  task_title_pattern text,
  
  -- Statistical data
  total_tasks int DEFAULT 0,
  completed_tasks int DEFAULT 0,
  completion_rate numeric(5,2) DEFAULT 0,
  avg_estimated_duration int DEFAULT 0,
  avg_actual_duration int DEFAULT 0,
  duration_accuracy numeric(5,2) DEFAULT 0,
  
  -- Common characteristics
  common_blockers jsonb DEFAULT '[]'::jsonb,
  success_factors jsonb DEFAULT '[]'::jsonb,
  typical_deadline_miss_days int DEFAULT 0,
  
  -- Timestamps
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  
  UNIQUE(user_id, pattern_key)
);

-- Enable RLS
ALTER TABLE progress_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE risk_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE historical_task_patterns ENABLE ROW LEVEL SECURITY;

-- Policies for progress_predictions
CREATE POLICY "Users can view own progress predictions"
  ON progress_predictions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own progress predictions"
  ON progress_predictions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own progress predictions"
  ON progress_predictions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own progress predictions"
  ON progress_predictions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policies for risk_factors
CREATE POLICY "Users can view own risk factors"
  ON risk_factors FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own risk factors"
  ON risk_factors FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own risk factors"
  ON risk_factors FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own risk factors"
  ON risk_factors FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Policies for historical_task_patterns
CREATE POLICY "Users can view own historical patterns"
  ON historical_task_patterns FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own historical patterns"
  ON historical_task_patterns FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own historical patterns"
  ON historical_task_patterns FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own historical patterns"
  ON historical_task_patterns FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_progress_predictions_user_id ON progress_predictions(user_id);
CREATE INDEX IF NOT EXISTS idx_progress_predictions_task_id ON progress_predictions(task_id);
CREATE INDEX IF NOT EXISTS idx_progress_predictions_created_at ON progress_predictions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_risk_factors_user_id ON risk_factors(user_id);
CREATE INDEX IF NOT EXISTS idx_risk_factors_prediction_id ON risk_factors(prediction_id);
CREATE INDEX IF NOT EXISTS idx_risk_factors_task_id ON risk_factors(task_id);
CREATE INDEX IF NOT EXISTS idx_risk_factors_severity ON risk_factors(severity);

CREATE INDEX IF NOT EXISTS idx_historical_patterns_user_id ON historical_task_patterns(user_id);
CREATE INDEX IF NOT EXISTS idx_historical_patterns_pattern_key ON historical_task_patterns(pattern_key);
CREATE INDEX IF NOT EXISTS idx_historical_patterns_category ON historical_task_patterns(category);

-- Function to update historical patterns when tasks complete
CREATE OR REPLACE FUNCTION update_historical_patterns()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    INSERT INTO historical_task_patterns (
      user_id,
      pattern_key,
      category,
      task_title_pattern,
      total_tasks,
      completed_tasks,
      avg_estimated_duration,
      avg_actual_duration,
      last_updated
    )
    VALUES (
      NEW.user_id,
      LOWER(COALESCE(NEW.category, 'uncategorized')),
      NEW.category,
      NEW.title,
      1,
      1,
      NEW.duration,
      COALESCE(NEW.duration - COALESCE(NEW.remaining_time, 0), NEW.duration),
      now()
    )
    ON CONFLICT (user_id, pattern_key)
    DO UPDATE SET
      total_tasks = historical_task_patterns.total_tasks + 1,
      completed_tasks = historical_task_patterns.completed_tasks + 1,
      avg_estimated_duration = (historical_task_patterns.avg_estimated_duration * historical_task_patterns.total_tasks + NEW.duration) / (historical_task_patterns.total_tasks + 1),
      avg_actual_duration = (historical_task_patterns.avg_actual_duration * historical_task_patterns.completed_tasks + COALESCE(NEW.duration - COALESCE(NEW.remaining_time, 0), NEW.duration)) / (historical_task_patterns.completed_tasks + 1),
      completion_rate = ((historical_task_patterns.completed_tasks + 1)::numeric / (historical_task_patterns.total_tasks + 1)::numeric) * 100,
      last_updated = now();
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to update patterns
DROP TRIGGER IF EXISTS trigger_update_historical_patterns ON tasks;
CREATE TRIGGER trigger_update_historical_patterns
  AFTER UPDATE ON tasks
  FOR EACH ROW
  EXECUTE FUNCTION update_historical_patterns();
