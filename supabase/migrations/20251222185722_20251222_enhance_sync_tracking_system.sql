/*
  # Enhanced Sync Tracking System

  1. Overview
    - Add comprehensive sync conflict detection
    - Track device synchronization state
    - Monitor sync performance metrics
    - Add sync status aggregation

  2. New Tables
    - `sync_conflicts` - Track data conflicts during synchronization
    - `device_sync_status` - Track per-device sync state and statistics
    - `sync_batch_history` - Aggregate sync operations into batches
    - `sync_error_logs` - Detailed error tracking for debugging

  3. Schema Modifications
    - Add conflict detection columns to sync_logs
    - Add performance metrics to device tracking
    - Add batching support for sync operations

  4. Security
    - Enable RLS on all new tables
    - User-specific access policies
    - Device ownership validation

  5. Indexes
    - Composite indexes for efficient conflict detection
    - Device-user indexes for quick lookups
    - Time-based indexes for historical queries
*/

-- Create sync_conflicts table for conflict tracking
CREATE TABLE IF NOT EXISTS sync_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  
  -- Conflict details
  local_version integer NOT NULL,
  remote_version integer NOT NULL,
  local_device_id text NOT NULL,
  remote_device_id text NOT NULL,
  
  -- Data snapshots for resolution
  local_data jsonb NOT NULL,
  remote_data jsonb NOT NULL,
  
  -- Resolution tracking
  resolved_at timestamptz,
  resolution_strategy text CHECK (resolution_strategy IN ('local', 'remote', 'merged', 'manual')),
  resolved_data jsonb,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE sync_conflicts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS sync_conflicts_user_id_idx ON sync_conflicts(user_id);
CREATE INDEX IF NOT EXISTS sync_conflicts_entity_idx ON sync_conflicts(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS sync_conflicts_unresolved_idx ON sync_conflicts(user_id, resolved_at) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS sync_conflicts_created_at_idx ON sync_conflicts(created_at DESC);

CREATE POLICY "Users can view own sync conflicts"
  ON sync_conflicts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own sync conflicts"
  ON sync_conflicts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create device_sync_status table for per-device tracking
CREATE TABLE IF NOT EXISTS device_sync_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  -- Device metadata
  device_name text,
  device_type text CHECK (device_type IN ('web', 'mobile', 'desktop', 'unknown')),
  
  -- Sync state
  last_sync_at timestamptz,
  last_successful_sync_at timestamptz,
  sync_in_progress boolean DEFAULT false,
  
  -- Metrics
  total_syncs integer DEFAULT 0,
  successful_syncs integer DEFAULT 0,
  failed_syncs integer DEFAULT 0,
  pending_changes integer DEFAULT 0,
  
  -- Performance
  avg_sync_duration_ms integer,
  last_sync_duration_ms integer,
  
  -- Connection state
  is_online boolean DEFAULT true,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  CONSTRAINT valid_syncs CHECK (successful_syncs + failed_syncs <= total_syncs),
  UNIQUE(user_id, device_id)
);

ALTER TABLE device_sync_status ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS device_sync_status_user_idx ON device_sync_status(user_id);
CREATE INDEX IF NOT EXISTS device_sync_status_last_sync_idx ON device_sync_status(user_id, last_sync_at DESC);
CREATE INDEX IF NOT EXISTS device_sync_status_online_idx ON device_sync_status(user_id, is_online);

CREATE POLICY "Users can view own device sync status"
  ON device_sync_status FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own device sync status"
  ON device_sync_status FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create sync_batch_history for batch sync operations
CREATE TABLE IF NOT EXISTS sync_batch_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  -- Batch details
  batch_size integer NOT NULL,
  entities_synced integer DEFAULT 0,
  entities_failed integer DEFAULT 0,
  
  -- Operation details
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  duration_ms integer,
  
  -- Status
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'failed', 'partial')),
  error_message text,
  
  -- Entities in batch
  entity_types text[] DEFAULT '{}',
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sync_batch_history ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS sync_batch_history_user_idx ON sync_batch_history(user_id);
CREATE INDEX IF NOT EXISTS sync_batch_history_device_idx ON sync_batch_history(user_id, device_id);
CREATE INDEX IF NOT EXISTS sync_batch_history_status_idx ON sync_batch_history(status);
CREATE INDEX IF NOT EXISTS sync_batch_history_created_at_idx ON sync_batch_history(created_at DESC);

CREATE POLICY "Users can view own sync batch history"
  ON sync_batch_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Create sync_error_logs for detailed error tracking
CREATE TABLE IF NOT EXISTS sync_error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  -- Error details
  entity_type text NOT NULL,
  entity_id uuid,
  error_code text NOT NULL,
  error_message text NOT NULL,
  error_details jsonb,
  
  -- Context
  action text CHECK (action IN ('create', 'update', 'delete')),
  attempted_at timestamptz DEFAULT now(),
  
  -- Recovery
  retry_count integer DEFAULT 0,
  resolved_at timestamptz,
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sync_error_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS sync_error_logs_user_idx ON sync_error_logs(user_id);
CREATE INDEX IF NOT EXISTS sync_error_logs_entity_idx ON sync_error_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS sync_error_logs_unresolved_idx ON sync_error_logs(user_id, resolved_at) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS sync_error_logs_created_at_idx ON sync_error_logs(created_at DESC);

CREATE POLICY "Users can view own sync error logs"
  ON sync_error_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Add performance columns to existing sync_logs table if missing
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sync_logs' AND column_name = 'duration_ms') THEN
    ALTER TABLE sync_logs ADD COLUMN duration_ms integer;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sync_logs' AND column_name = 'conflict_detected') THEN
    ALTER TABLE sync_logs ADD COLUMN conflict_detected boolean DEFAULT false;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sync_logs' AND column_name = 'data_size_bytes') THEN
    ALTER TABLE sync_logs ADD COLUMN data_size_bytes integer;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sync_logs' AND column_name = 'batch_id') THEN
    ALTER TABLE sync_logs ADD COLUMN batch_id uuid REFERENCES sync_batch_history(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS sync_logs_batch_id_idx ON sync_logs(batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS sync_logs_conflict_idx ON sync_logs(user_id, conflict_detected) WHERE conflict_detected = true;
