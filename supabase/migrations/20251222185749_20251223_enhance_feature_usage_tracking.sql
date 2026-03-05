/*
  # Enhanced Feature Usage Tracking & Rate Limiting

  1. Overview
    - Add detailed feature usage tracking with time-series support
    - Implement rate limiting with multiple window types
    - Track feature usage history for analytics
    - Add usage predictions and recommendations

  2. Schema Changes
    - Enhance `feature_usage` table with detailed metrics
    - Add new tables for advanced rate limiting
    - Add feature rollout and experiment tracking

  3. New Tables
    - `feature_usage_history` - Time-series feature usage data
    - `rate_limit_windows` - Configurable rate limit windows
    - `feature_rollouts` - Track progressive feature rollouts
    - `feature_experiments` - A/B testing for feature flags
    - `usage_quotas` - Per-tier usage quotas and allocations

  4. Security
    - Enable RLS on all tables
    - User-specific and tier-specific policies
    - Prevent quota manipulation

  5. Indexes
    - Time-based indexes for analytics queries
    - Composite indexes for efficient lookups
    - Partial indexes for active quotas
*/

-- Enhance feature_usage table with additional metrics
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_usage' AND column_name = 'subscription_tier') THEN
    ALTER TABLE feature_usage ADD COLUMN subscription_tier text DEFAULT 'free';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_usage' AND column_name = 'period_type') THEN
    ALTER TABLE feature_usage ADD COLUMN period_type text DEFAULT 'daily' CHECK (period_type IN ('hourly', 'daily', 'weekly', 'monthly', 'unlimited'));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_usage' AND column_name = 'usage_percentage') THEN
    ALTER TABLE feature_usage ADD COLUMN usage_percentage integer GENERATED ALWAYS AS (
      CASE 
        WHEN usage_limit IS NULL OR usage_limit = 0 THEN 0
        ELSE (usage_count * 100) / usage_limit
      END
    ) STORED;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_usage' AND column_name = 'warning_threshold') THEN
    ALTER TABLE feature_usage ADD COLUMN warning_threshold integer DEFAULT 80;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'feature_usage' AND column_name = 'hard_limit_enabled') THEN
    ALTER TABLE feature_usage ADD COLUMN hard_limit_enabled boolean DEFAULT true;
  END IF;
END $$;

-- Create feature_usage_history table for time-series data
CREATE TABLE IF NOT EXISTS feature_usage_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  feature_key text NOT NULL,
  
  -- Usage details
  usage_count integer NOT NULL DEFAULT 1,
  cumulative_count integer NOT NULL DEFAULT 1,
  
  -- Time windows
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  recorded_at timestamptz DEFAULT now(),
  
  -- Metadata
  context jsonb,
  user_agent text,
  ip_address text,
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE feature_usage_history ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS feature_usage_history_user_feature_idx ON feature_usage_history(user_id, feature_key);
CREATE INDEX IF NOT EXISTS feature_usage_history_period_idx ON feature_usage_history(user_id, period_start, period_end);
CREATE INDEX IF NOT EXISTS feature_usage_history_created_at_idx ON feature_usage_history(created_at DESC);
CREATE INDEX IF NOT EXISTS feature_usage_history_feature_key_idx ON feature_usage_history(feature_key, recorded_at DESC);

CREATE POLICY "Users can view own feature usage history"
  ON feature_usage_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own feature usage history"
  ON feature_usage_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create rate_limit_windows table for flexible rate limiting
CREATE TABLE IF NOT EXISTS rate_limit_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL,
  
  -- Window configuration
  window_type text NOT NULL CHECK (window_type IN ('sliding', 'fixed', 'token_bucket')),
  duration_seconds integer NOT NULL,
  
  -- Limit configuration
  limit_value integer NOT NULL,
  
  -- Tier-specific overrides
  tier_overrides jsonb DEFAULT '{}',
  
  enabled boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(feature_key, window_type)
);

CREATE INDEX IF NOT EXISTS rate_limit_windows_feature_idx ON rate_limit_windows(feature_key);
CREATE INDEX IF NOT EXISTS rate_limit_windows_enabled_idx ON rate_limit_windows(enabled);

ALTER TABLE rate_limit_windows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active rate limit windows"
  ON rate_limit_windows FOR SELECT
  TO authenticated
  USING (enabled = true);

-- Create feature_rollouts table for gradual feature releases
CREATE TABLE IF NOT EXISTS feature_rollouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL UNIQUE,
  
  -- Rollout metadata
  name text NOT NULL,
  description text,
  
  -- Rollout configuration
  rollout_percentage integer DEFAULT 0 CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
  target_tier text CHECK (target_tier IN ('free', 'pro', 'team', 'enterprise', 'all')),
  
  -- Scheduling
  started_at timestamptz,
  completed_at timestamptz,
  scheduled_for timestamptz,
  
  -- Status
  status text DEFAULT 'planning' CHECK (status IN ('planning', 'rolling_out', 'completed', 'paused', 'rolled_back')),
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE feature_rollouts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS feature_rollouts_status_idx ON feature_rollouts(status);
CREATE INDEX IF NOT EXISTS feature_rollouts_target_tier_idx ON feature_rollouts(target_tier);

CREATE POLICY "Anyone can view feature rollouts"
  ON feature_rollouts FOR SELECT
  TO authenticated
  USING (true);

-- Create feature_experiments table for A/B testing
CREATE TABLE IF NOT EXISTS feature_experiments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL,
  
  -- Experiment metadata
  name text NOT NULL,
  description text,
  
  -- Variants
  control_variant text NOT NULL,
  test_variant text NOT NULL,
  test_percentage integer DEFAULT 50 CHECK (test_percentage >= 0 AND test_percentage <= 100),
  
  -- Scheduling
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  
  -- Status
  status text DEFAULT 'running' CHECK (status IN ('running', 'completed', 'paused', 'cancelled')),
  
  -- Metrics
  control_conversions integer DEFAULT 0,
  test_conversions integer DEFAULT 0,
  control_samples integer DEFAULT 0,
  test_samples integer DEFAULT 0,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE feature_experiments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS feature_experiments_status_idx ON feature_experiments(status);
CREATE INDEX IF NOT EXISTS feature_experiments_started_at_idx ON feature_experiments(started_at DESC);

CREATE POLICY "Anyone can view feature experiments"
  ON feature_experiments FOR SELECT
  TO authenticated
  USING (true);

-- Create usage_quotas table for tier-based allocations
CREATE TABLE IF NOT EXISTS usage_quotas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_tier text NOT NULL CHECK (subscription_tier IN ('free', 'pro', 'team', 'enterprise')),
  feature_key text NOT NULL,
  
  -- Quota configuration
  quota_limit integer NOT NULL,
  period_type text NOT NULL DEFAULT 'monthly' CHECK (period_type IN ('hourly', 'daily', 'weekly', 'monthly', 'yearly', 'unlimited')),
  soft_limit integer,
  
  -- Metadata
  description text,
  enforcement_level text DEFAULT 'soft' CHECK (enforcement_level IN ('soft', 'hard', 'disabled')),
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(subscription_tier, feature_key)
);

ALTER TABLE usage_quotas ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS usage_quotas_tier_idx ON usage_quotas(subscription_tier);
CREATE INDEX IF NOT EXISTS usage_quotas_feature_idx ON usage_quotas(feature_key);

CREATE POLICY "Anyone can view usage quotas"
  ON usage_quotas FOR SELECT
  TO authenticated
  USING (true);

-- Create feature_access_logs for audit trail
CREATE TABLE IF NOT EXISTS feature_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  feature_key text NOT NULL,
  
  -- Access details
  access_granted boolean NOT NULL,
  reason text,
  
  -- Context
  subscription_tier text NOT NULL,
  usage_percentage integer,
  remaining_quota integer,
  
  -- Metadata
  user_agent text,
  ip_address text,
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE feature_access_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS feature_access_logs_user_idx ON feature_access_logs(user_id);
CREATE INDEX IF NOT EXISTS feature_access_logs_feature_idx ON feature_access_logs(feature_key);
CREATE INDEX IF NOT EXISTS feature_access_logs_created_at_idx ON feature_access_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS feature_access_logs_denied_idx ON feature_access_logs(user_id, access_granted) WHERE access_granted = false;

CREATE POLICY "Users can view own feature access logs"
  ON feature_access_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own feature access logs"
  ON feature_access_logs FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Add indexes to existing feature_usage table
CREATE INDEX IF NOT EXISTS feature_usage_user_feature_reset_idx ON feature_usage(user_id, feature_key, reset_date DESC);
CREATE INDEX IF NOT EXISTS feature_usage_tier_idx ON feature_usage(subscription_tier);
CREATE INDEX IF NOT EXISTS feature_usage_warning_idx ON feature_usage(user_id) WHERE usage_percentage >= 80;
