/*
  # Add Strict Focus Mode with Violations Tracking

  ## Summary
  Adds comprehensive strict focus mode support with violation tracking, penalties, and per-user configuration.

  ## Changes

  1. New Tables
    - `strict_focus_violations` - Tracks all focus violations with audit trail
      - Records tab switches, blocked site visits, and window blur events
      - Stores penalty information and grace period status
      - Enables analytics and violation history retrieval

  2. Updated Tables
    - `user_settings` - Add strict focus configuration columns
      - `strict_focus_enabled` - Enable/disable strict mode
      - `strict_focus_grace_period_seconds` - Configurable grace period (0-30s)
      - `strict_focus_penalty_seconds` - Time deducted for violations
      - `strict_focus_blocked_domains` - JSON array of blocked websites
      - `strict_focus_allow_emergency_exit` - Allow leaving during focus
    - `sessions` - Track focus violations per session
      - `focus_violations_count` - Number of violations in session
      - `total_penalty_seconds` - Total penalty time applied

  ## Security
    - Enable RLS on `strict_focus_violations` table
    - Users can only read/insert their own violations
    - All policies follow principle of least privilege

  ## Important Notes
    - Default blocked domains include common distracting sites
    - Violations are append-only for audit trail integrity
    - Penalties are tracked separately from timer to maintain data accuracy
    - User can customize blocklist and grace period per preference
*/

-- Create strict_focus_violations table for immutable audit trail
CREATE TABLE IF NOT EXISTS strict_focus_violations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  session_id uuid REFERENCES sessions(id) ON DELETE CASCADE NOT NULL,
  violation_type text NOT NULL CHECK (violation_type IN ('tab_switch', 'blocked_site', 'window_blur')),
  blocked_domain text,
  violation_timestamp timestamptz DEFAULT now(),
  grace_period_exceeded boolean DEFAULT false,
  penalty_applied boolean DEFAULT false,
  penalty_seconds integer DEFAULT 0,
  duration_seconds integer NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE strict_focus_violations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own violations"
  ON strict_focus_violations FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own violations"
  ON strict_focus_violations FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_violations_user_id ON strict_focus_violations(user_id);
CREATE INDEX IF NOT EXISTS idx_violations_session_id ON strict_focus_violations(session_id);
CREATE INDEX IF NOT EXISTS idx_violations_created ON strict_focus_violations(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_violations_user_created ON strict_focus_violations(user_id, created_at DESC);

-- Update user_settings to add strict focus configuration
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'strict_focus_enabled'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN strict_focus_enabled boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'strict_focus_grace_period_seconds'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN strict_focus_grace_period_seconds integer DEFAULT 10;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'strict_focus_penalty_seconds'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN strict_focus_penalty_seconds integer DEFAULT 120;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'strict_focus_blocked_domains'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN strict_focus_blocked_domains jsonb DEFAULT '["youtube.com", "reddit.com", "twitter.com", "x.com", "tiktok.com", "facebook.com", "instagram.com", "netflix.com", "twitch.tv", "linkedin.com"]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'strict_focus_allow_emergency_exit'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN strict_focus_allow_emergency_exit boolean DEFAULT true;
  END IF;
END $$;

-- Update sessions table to track focus violations
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'focus_violations_count'
  ) THEN
    ALTER TABLE sessions ADD COLUMN focus_violations_count integer DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'total_penalty_seconds'
  ) THEN
    ALTER TABLE sessions ADD COLUMN total_penalty_seconds integer DEFAULT 0;
  END IF;
END $$;