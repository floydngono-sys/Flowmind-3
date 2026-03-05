/*
  # Device Sync Optimization & Performance

  1. Overview
    - Add advanced device synchronization capabilities
    - Implement sync state caching and optimization
    - Add data deduplication and compression
    - Track sync performance metrics

  2. New Tables
    - `device_capabilities` - Device-specific sync capabilities
    - `sync_deduplication_cache` - Cache for deduplication
    - `device_bandwidth_stats` - Track bandwidth usage per device
    - `sync_performance_metrics` - Track sync performance over time

  3. Schema Changes
    - Extend device_sync_status with optimization columns
    - Add compression flags to sync data
    - Add bandwidth tracking columns

  4. Security
    - Enable RLS on all tables
    - Device ownership validation
    - User-specific access policies

  5. Indexes
    - Indexes for device capability lookups
    - Bandwidth stats for rate limiting
    - Performance metrics for analytics
*/

-- Enhance device_sync_status with optimization columns
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'last_full_sync_at') THEN
    ALTER TABLE device_sync_status ADD COLUMN last_full_sync_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'last_delta_sync_at') THEN
    ALTER TABLE device_sync_status ADD COLUMN last_delta_sync_at timestamptz;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'total_data_synced_bytes') THEN
    ALTER TABLE device_sync_status ADD COLUMN total_data_synced_bytes bigint DEFAULT 0;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'compression_enabled') THEN
    ALTER TABLE device_sync_status ADD COLUMN compression_enabled boolean DEFAULT true;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'delta_sync_enabled') THEN
    ALTER TABLE device_sync_status ADD COLUMN delta_sync_enabled boolean DEFAULT true;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'is_primary_device') THEN
    ALTER TABLE device_sync_status ADD COLUMN is_primary_device boolean DEFAULT false;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'device_sync_status' AND column_name = 'last_seen_at') THEN
    ALTER TABLE device_sync_status ADD COLUMN last_seen_at timestamptz;
  END IF;
END $$;

-- Create device_capabilities table
CREATE TABLE IF NOT EXISTS device_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  -- Device identification
  device_name text,
  device_model text,
  os_name text,
  os_version text,
  app_version text,
  
  -- Capabilities
  supports_compression boolean DEFAULT true,
  supports_delta_sync boolean DEFAULT true,
  supports_deduplication boolean DEFAULT true,
  supports_batch_operations boolean DEFAULT true,
  
  -- Performance characteristics
  max_concurrent_syncs integer DEFAULT 3,
  preferred_batch_size_kb integer DEFAULT 512,
  network_type text CHECK (network_type IN ('wifi', 'cellular', '4g', '5g', 'unknown')),
  
  -- Storage
  available_storage_mb integer,
  cache_enabled boolean DEFAULT true,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(user_id, device_id)
);

ALTER TABLE device_capabilities ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS device_capabilities_user_idx ON device_capabilities(user_id);
CREATE INDEX IF NOT EXISTS device_capabilities_device_idx ON device_capabilities(user_id, device_id);

CREATE POLICY "Users can view own device capabilities"
  ON device_capabilities FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can manage own device capabilities"
  ON device_capabilities FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create sync_deduplication_cache table
CREATE TABLE IF NOT EXISTS sync_deduplication_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  
  -- Entity reference
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  
  -- Data hash for deduplication
  data_hash text NOT NULL,
  data_snapshot jsonb,
  
  -- Deduplication tracking
  last_synced_at timestamptz DEFAULT now(),
  sync_count integer DEFAULT 0,
  bytes_saved integer DEFAULT 0,
  
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(user_id, entity_type, entity_id)
);

ALTER TABLE sync_deduplication_cache ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS sync_deduplication_cache_user_entity_idx ON sync_deduplication_cache(user_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS sync_deduplication_cache_hash_idx ON sync_deduplication_cache(data_hash);
CREATE INDEX IF NOT EXISTS sync_deduplication_cache_last_synced_idx ON sync_deduplication_cache(last_synced_at DESC);

CREATE POLICY "Users can view own deduplication cache"
  ON sync_deduplication_cache FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Create device_bandwidth_stats table
CREATE TABLE IF NOT EXISTS device_bandwidth_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  
  -- Time window
  period_start timestamptz NOT NULL,
  period_end timestamptz NOT NULL,
  period_type text NOT NULL DEFAULT 'daily' CHECK (period_type IN ('hourly', 'daily', 'weekly', 'monthly')),
  
  -- Bandwidth usage
  data_uploaded_bytes bigint DEFAULT 0,
  data_downloaded_bytes bigint DEFAULT 0,
  total_bytes bigint GENERATED ALWAYS AS (data_uploaded_bytes + data_downloaded_bytes) STORED,
  
  -- Compression stats
  uncompressed_bytes bigint DEFAULT 0,
  compression_ratio numeric(5,2),
  
  -- Operation stats
  sync_operations integer DEFAULT 0,
  failed_operations integer DEFAULT 0,
  
  created_at timestamptz DEFAULT now(),
  
  UNIQUE(user_id, device_id, period_start, period_type)
);

ALTER TABLE device_bandwidth_stats ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS device_bandwidth_stats_user_device_idx ON device_bandwidth_stats(user_id, device_id);
CREATE INDEX IF NOT EXISTS device_bandwidth_stats_period_idx ON device_bandwidth_stats(period_start, period_end);
CREATE INDEX IF NOT EXISTS device_bandwidth_stats_total_bytes_idx ON device_bandwidth_stats(user_id, total_bytes DESC);

CREATE POLICY "Users can view own bandwidth stats"
  ON device_bandwidth_stats FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Create sync_performance_metrics table
CREATE TABLE IF NOT EXISTS sync_performance_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  device_id text NOT NULL,
  batch_id uuid,
  
  -- Time metrics
  sync_started_at timestamptz NOT NULL,
  sync_completed_at timestamptz,
  duration_ms integer,
  
  -- Data metrics
  entities_processed integer NOT NULL,
  entities_succeeded integer DEFAULT 0,
  entities_failed integer DEFAULT 0,
  
  -- Performance metrics
  avg_entity_size_bytes integer,
  total_payload_bytes bigint,
  compressed_payload_bytes bigint,
  
  -- Network metrics
  network_latency_ms integer,
  throughput_mbps numeric(10,2),
  
  -- Quality metrics
  retry_count integer DEFAULT 0,
  conflict_count integer DEFAULT 0,
  deduplication_ratio numeric(5,2),
  
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sync_performance_metrics ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS sync_performance_metrics_user_idx ON sync_performance_metrics(user_id);
CREATE INDEX IF NOT EXISTS sync_performance_metrics_device_idx ON sync_performance_metrics(user_id, device_id);
CREATE INDEX IF NOT EXISTS sync_performance_metrics_duration_idx ON sync_performance_metrics(duration_ms DESC);
CREATE INDEX IF NOT EXISTS sync_performance_metrics_created_at_idx ON sync_performance_metrics(created_at DESC);

CREATE POLICY "Users can view own sync performance metrics"
  ON sync_performance_metrics FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Add enhanced indexes to device_sync_status
CREATE INDEX IF NOT EXISTS device_sync_status_primary_idx ON device_sync_status(user_id, is_primary_device);
CREATE INDEX IF NOT EXISTS device_sync_status_full_sync_idx ON device_sync_status(last_full_sync_at DESC);
CREATE INDEX IF NOT EXISTS device_sync_status_delta_sync_idx ON device_sync_status(last_delta_sync_at DESC);
CREATE INDEX IF NOT EXISTS device_sync_status_bytes_idx ON device_sync_status(user_id, total_data_synced_bytes DESC);

-- Create function for calculating sync efficiency
CREATE OR REPLACE FUNCTION get_sync_efficiency(p_user_id uuid, p_days integer DEFAULT 7)
RETURNS TABLE (
  device_id text,
  efficiency_score numeric,
  avg_duration_ms integer,
  total_bytes_synced bigint,
  success_rate numeric
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    dss.device_id,
    ROUND(
      ((dss.successful_syncs::numeric / NULLIF(dss.total_syncs, 0)) * 100) * 
      (1.0 - (dss.failed_syncs::numeric / NULLIF(dss.total_syncs, 1)))
    , 2)::numeric AS efficiency_score,
    COALESCE(dss.avg_sync_duration_ms, 0) AS avg_duration_ms,
    COALESCE(dss.total_data_synced_bytes, 0) AS total_bytes_synced,
    ROUND(
      ((dss.successful_syncs::numeric / NULLIF(dss.total_syncs, 1)) * 100)
    , 2)::numeric AS success_rate
  FROM device_sync_status dss
  WHERE dss.user_id = p_user_id
  AND dss.updated_at >= now() - (p_days || ' days')::interval
  ORDER BY efficiency_score DESC;
END;
$$ LANGUAGE plpgsql;

-- Create function for sync health check
CREATE OR REPLACE FUNCTION check_device_sync_health(p_user_id uuid, p_device_id text)
RETURNS TABLE (
  status text,
  days_since_last_sync integer,
  pending_changes integer,
  sync_health_percentage integer,
  recommendations text[]
) AS $$
DECLARE
  v_last_sync timestamp;
  v_pending_changes integer;
  v_health_score integer;
  v_recommendations text[];
BEGIN
  SELECT last_sync_at, pending_changes INTO v_last_sync, v_pending_changes
  FROM device_sync_status
  WHERE user_id = p_user_id AND device_id = p_device_id;
  
  -- Calculate health score
  v_health_score := 100;
  v_recommendations := ARRAY[]::text[];
  
  IF v_last_sync IS NULL THEN
    v_health_score := 0;
    v_recommendations := array_append(v_recommendations, 'Device has never synced');
  ELSIF EXTRACT(DAY FROM now() - v_last_sync) > 7 THEN
    v_health_score := v_health_score - 50;
    v_recommendations := array_append(v_recommendations, 'Last sync was more than 7 days ago');
  ELSIF EXTRACT(DAY FROM now() - v_last_sync) > 1 THEN
    v_health_score := v_health_score - 20;
    v_recommendations := array_append(v_recommendations, 'Consider syncing more frequently');
  END IF;
  
  IF v_pending_changes > 100 THEN
    v_health_score := v_health_score - 30;
    v_recommendations := array_append(v_recommendations, 'Large number of pending changes, sync soon');
  END IF;
  
  RETURN QUERY
  SELECT
    CASE 
      WHEN v_health_score >= 80 THEN 'healthy'
      WHEN v_health_score >= 50 THEN 'warning'
      ELSE 'critical'
    END,
    COALESCE(EXTRACT(DAY FROM now() - v_last_sync)::integer, -1),
    COALESCE(v_pending_changes, 0),
    GREATEST(0, v_health_score),
    v_recommendations;
END;
$$ LANGUAGE plpgsql;
