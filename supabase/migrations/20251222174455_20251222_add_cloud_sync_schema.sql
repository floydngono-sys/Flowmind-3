/*
  # Add Cloud Sync Schema for Cross-Device Synchronization

  ## Summary
  Implements comprehensive cross-device synchronization with device management,
  conflict resolution, and offline queue capabilities.

  ## Changes

  1. New Tables
    - `devices` - Device registration and management
      - Track user devices, last seen, device type, sync preferences
      - Primary device indicator for default sync target
      - Push notification token storage
    
    - `sync_state` - Track sync progress for entities
      - Monitor pending/syncing/synced/failed states per device
      - Version tracking for conflict detection
      - Conflict flag and resolution strategy
    
    - `sync_history` - Immutable audit trail of sync events
      - Records sync started/completed/conflicts/errors
      - Device-specific sync history
      - Queryable by user and time range
    
    - `device_sync_queue` - Priority-based offline queue
      - Stores changes while offline
      - Priority-based ordering (critical > high > normal)
      - Retry tracking with exponential backoff

  2. Enhanced Tables
    - `sync_logs` - Add sync duration, data size, conflict info
      - `sync_duration_ms` - Performance tracking
      - `data_size_bytes` - Bandwidth tracking
      - `conflict_resolved` - Conflict resolution indicator
      - `version_info` - Versioning metadata

  ## Security
    - Enable RLS on all sync tables
    - Strict device isolation - users only see their own data
    - Prevent cross-device access via policies
    - All operations authenticated

  ## Important Notes
    - Conflict resolution uses version numbers and timestamps
    - Delta sync reduces bandwidth by tracking versions
    - Offline queue persists across app restarts
    - Device registration on first login, unregistration on logout
    - Sync history retained for 30 days for debugging
*/

-- Create devices table for device management
CREATE TABLE IF NOT EXISTS devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  device_name text NOT NULL,
  device_type text NOT NULL CHECK (device_type IN ('web', 'ios', 'android')),
  platform text CHECK (platform IN ('browser', 'expo', 'native', 'desktop')),
  
  last_seen_at timestamptz DEFAULT now(),
  is_primary boolean DEFAULT false,
  push_notification_token text,
  
  -- Sync preferences as JSON
  sync_preferences jsonb DEFAULT '{"auto_sync": true, "sync_interval": 15000, "compress_payloads": true, "delta_sync_enabled": true}'::jsonb,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT unique_device_per_user UNIQUE(user_id, device_id)
);

ALTER TABLE devices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own devices"
  ON devices FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can register devices"
  ON devices FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own devices"
  ON devices FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own devices"
  ON devices FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_devices_user_id ON devices(user_id);
CREATE INDEX IF NOT EXISTS idx_devices_last_seen ON devices(user_id, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_devices_primary ON devices(user_id, is_primary);

-- Create sync_state table to track entity sync status per device
CREATE TABLE IF NOT EXISTS sync_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  entity_type text NOT NULL CHECK (entity_type IN (
    'task', 'session', 'ai_plan', 'user_settings', 'tag', 'streak',
    'goal_planning_state', 'preset', 'ai_chat_message', 'template'
  )),
  entity_id uuid NOT NULL,
  
  -- Sync state tracking
  state text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'syncing', 'synced', 'failed')),
  version integer NOT NULL DEFAULT 1,
  
  -- Conflict tracking
  conflict_detected boolean DEFAULT false,
  conflict_resolution_strategy text CHECK (conflict_resolution_strategy IN (
    'last_write_wins', 'field_merge', 'custom', 'manual'
  )),
  
  -- Timing
  last_sync_attempt timestamptz,
  last_successful_sync timestamptz,
  error_message text,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT unique_entity_per_device UNIQUE(user_id, entity_type, entity_id, device_id)
);

ALTER TABLE sync_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sync state"
  ON sync_state FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own sync state"
  ON sync_state FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update sync state"
  ON sync_state FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_sync_state_user ON sync_state(user_id, state);
CREATE INDEX IF NOT EXISTS idx_sync_state_entity ON sync_state(user_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_sync_state_device ON sync_state(device_id, state);
CREATE INDEX IF NOT EXISTS idx_sync_state_last_attempt ON sync_state(user_id, last_sync_attempt DESC);

-- Create sync_history table for immutable audit trail
CREATE TABLE IF NOT EXISTS sync_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  action text NOT NULL CHECK (action IN (
    'sync_started', 'sync_completed', 'sync_failed', 'conflict_detected',
    'conflict_resolved', 'error_occurred', 'device_registered', 'device_removed'
  )),
  
  entity_type text,
  entity_id uuid,
  
  details jsonb,
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sync_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own sync history"
  ON sync_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create sync history"
  ON sync_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_sync_history_user ON sync_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_history_device ON sync_history(device_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_history_action ON sync_history(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_history_entity ON sync_history(entity_type, entity_id);

-- Create device_sync_queue table for offline queue
CREATE TABLE IF NOT EXISTS device_sync_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  -- Priority queue support (1-10, higher is more urgent)
  priority integer NOT NULL DEFAULT 5 CHECK (priority >= 1 AND priority <= 10),
  
  -- Retry management
  retry_count integer NOT NULL DEFAULT 0,
  max_retries integer NOT NULL DEFAULT 5,
  last_retry_at timestamptz,
  
  -- Queue payload
  payload jsonb NOT NULL,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE device_sync_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own queue"
  ON device_sync_queue FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own queue"
  ON device_sync_queue FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own queue"
  ON device_sync_queue FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own queue"
  ON device_sync_queue FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_sync_queue_user_device ON device_sync_queue(user_id, device_id);
CREATE INDEX IF NOT EXISTS idx_sync_queue_priority ON device_sync_queue(device_id, priority DESC, created_at);
CREATE INDEX IF NOT EXISTS idx_sync_queue_retry ON device_sync_queue(user_id, retry_count);

-- Enhance sync_logs table with additional columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sync_logs' AND column_name = 'sync_duration_ms'
  ) THEN
    ALTER TABLE sync_logs ADD COLUMN sync_duration_ms integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sync_logs' AND column_name = 'data_size_bytes'
  ) THEN
    ALTER TABLE sync_logs ADD COLUMN data_size_bytes integer;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sync_logs' AND column_name = 'conflict_resolved'
  ) THEN
    ALTER TABLE sync_logs ADD COLUMN conflict_resolved boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sync_logs' AND column_name = 'version_info'
  ) THEN
    ALTER TABLE sync_logs ADD COLUMN version_info jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sync_logs' AND column_name = 'device_id'
  ) THEN
    ALTER TABLE sync_logs ADD COLUMN device_id text;
  END IF;
END $$;

-- Create indexes for enhanced sync_logs
CREATE INDEX IF NOT EXISTS idx_sync_logs_entity_time ON sync_logs(user_id, entity_type, synced_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_logs_device ON sync_logs(device_id, synced_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_logs_conflict ON sync_logs(user_id, conflict_resolved);

-- Add version fields to entities for sync tracking
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'sync_version'
  ) THEN
    ALTER TABLE tasks ADD COLUMN sync_version integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'last_synced_at'
  ) THEN
    ALTER TABLE tasks ADD COLUMN last_synced_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'tasks' AND column_name = 'last_synced_by_device'
  ) THEN
    ALTER TABLE tasks ADD COLUMN last_synced_by_device text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'sync_version'
  ) THEN
    ALTER TABLE sessions ADD COLUMN sync_version integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'last_synced_at'
  ) THEN
    ALTER TABLE sessions ADD COLUMN last_synced_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sessions' AND column_name = 'last_synced_by_device'
  ) THEN
    ALTER TABLE sessions ADD COLUMN last_synced_by_device text;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'sync_version'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN sync_version integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'user_settings' AND column_name = 'last_synced_at'
  ) THEN
    ALTER TABLE user_settings ADD COLUMN last_synced_at timestamptz;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'goal_planning_state' AND column_name = 'sync_version'
  ) THEN
    ALTER TABLE goal_planning_state ADD COLUMN sync_version integer DEFAULT 1;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'goal_planning_state' AND column_name = 'last_synced_at'
  ) THEN
    ALTER TABLE goal_planning_state ADD COLUMN last_synced_at timestamptz;
  END IF;
END $$;