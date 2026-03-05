/*
  # Add Cloud Sync & Subscription Infrastructure

  1. New Tables
    - `sync_logs` - Track data changes for cross-device synchronization
    - `feature_usage` - Track feature usage per user for rate limiting
    - `offline_queue` - Queue for offline-first changes

  2. Schema Changes
    - Extend `users` table with Stripe fields and offline metadata
    - Add sync metadata to all data tables
    - Update RLS policies for new tables

  3. Security
    - Enable RLS on all new tables
    - Add user-specific access policies

  4. Indexes
    - Add indexes for efficient sync queries
    - Add indexes for feature usage tracking
*/

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'stripe_customer_id') THEN
    ALTER TABLE users ADD COLUMN stripe_customer_id text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'stripe_subscription_id') THEN
    ALTER TABLE users ADD COLUMN stripe_subscription_id text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'pro_started_at') THEN
    ALTER TABLE users ADD COLUMN pro_started_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'pro_expires_at') THEN
    ALTER TABLE users ADD COLUMN pro_expires_at timestamptz;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'last_device_sync') THEN
    ALTER TABLE users ADD COLUMN last_device_sync timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'device_id') THEN
    ALTER TABLE users ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'last_synced_at') THEN
    ALTER TABLE tasks ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'sync_version') THEN
    ALTER TABLE tasks ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tasks' AND column_name = 'device_id') THEN
    ALTER TABLE tasks ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'last_synced_at') THEN
    ALTER TABLE sessions ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'sync_version') THEN
    ALTER TABLE sessions ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sessions' AND column_name = 'device_id') THEN
    ALTER TABLE sessions ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_plans' AND column_name = 'last_synced_at') THEN
    ALTER TABLE ai_plans ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_plans' AND column_name = 'sync_version') THEN
    ALTER TABLE ai_plans ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_plans' AND column_name = 'device_id') THEN
    ALTER TABLE ai_plans ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'timer_presets' AND column_name = 'last_synced_at') THEN
    ALTER TABLE timer_presets ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'timer_presets' AND column_name = 'sync_version') THEN
    ALTER TABLE timer_presets ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'timer_presets' AND column_name = 'device_id') THEN
    ALTER TABLE timer_presets ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'last_synced_at') THEN
    ALTER TABLE user_settings ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'sync_version') THEN
    ALTER TABLE user_settings ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_settings' AND column_name = 'device_id') THEN
    ALTER TABLE user_settings ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tags' AND column_name = 'last_synced_at') THEN
    ALTER TABLE tags ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tags' AND column_name = 'sync_version') THEN
    ALTER TABLE tags ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tags' AND column_name = 'device_id') THEN
    ALTER TABLE tags ADD COLUMN device_id text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'streaks' AND column_name = 'last_synced_at') THEN
    ALTER TABLE streaks ADD COLUMN last_synced_at timestamptz DEFAULT now();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'streaks' AND column_name = 'sync_version') THEN
    ALTER TABLE streaks ADD COLUMN sync_version integer DEFAULT 0;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'streaks' AND column_name = 'device_id') THEN
    ALTER TABLE streaks ADD COLUMN device_id text;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  device_id text NOT NULL,
  data_snapshot jsonb,
  synced_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sync_logs_user_id_created_at_idx ON sync_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS sync_logs_entity_idx ON sync_logs(entity_type, entity_id);

ALTER TABLE sync_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sync logs"
  ON sync_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS feature_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  feature_key text NOT NULL,
  usage_count integer DEFAULT 0,
  usage_limit integer,
  reset_date date DEFAULT CURRENT_DATE,
  last_used_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS feature_usage_user_feature_date_idx
  ON feature_usage(user_id, feature_key, reset_date);

ALTER TABLE feature_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own feature usage"
  ON feature_usage FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own feature usage"
  ON feature_usage FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS offline_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  action text NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  payload jsonb NOT NULL,
  device_id text NOT NULL,
  synced boolean DEFAULT false,
  sync_error text,
  created_at timestamptz DEFAULT now(),
  synced_at timestamptz
);

CREATE INDEX IF NOT EXISTS offline_queue_user_synced_idx ON offline_queue(user_id, synced);
CREATE INDEX IF NOT EXISTS offline_queue_created_at_idx ON offline_queue(created_at DESC);

ALTER TABLE offline_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own offline queue"
  ON offline_queue FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own offline queue"
  ON offline_queue FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own offline queue"
  ON offline_queue FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  operation_type text NOT NULL,
  prompt_tokens integer NOT NULL,
  completion_tokens integer NOT NULL,
  total_tokens integer NOT NULL,
  model text NOT NULL,
  cost_usd decimal(10,6),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ai_usage_logs_user_id_idx ON ai_usage_logs(user_id);
CREATE INDEX IF NOT EXISTS ai_usage_logs_created_at_idx ON ai_usage_logs(created_at DESC);

ALTER TABLE ai_usage_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own ai usage logs"
  ON ai_usage_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
