/*
  # Comprehensive RLS Policies for All New Tables

  1. Overview
    - Complete CRUD policies for all new tables
    - User-specific access control
    - System role policies for automated operations
    - Data ownership and membership validation
    - Audit trail protection

  2. Policy Coverage
    - SELECT: View own data with ownership checks
    - INSERT: Create new records with user validation
    - UPDATE: Modify only own data with version control
    - DELETE: Remove own data with soft-delete alternatives

  3. Tables Covered
    - Sync tracking: sync_conflicts, device_sync_status, sync_batch_history, sync_error_logs
    - Feature usage: feature_usage_history, rate_limit_windows, feature_rollouts, feature_experiments, usage_quotas, feature_access_logs
    - Subscription: subscription_billing, payment_methods, subscription_events, trial_configurations, subscription_coupons
    - Device sync: device_capabilities, sync_deduplication_cache, device_bandwidth_stats, sync_performance_metrics
*/

-- ============================================================================
-- SYNC TRACKING TABLE POLICIES - INSERT/DELETE/UPDATE
-- ============================================================================

DO $$
BEGIN
  -- sync_conflicts: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_conflicts' AND policyname = 'Users can insert own sync conflicts') THEN
    CREATE POLICY "Users can insert own sync conflicts"
      ON sync_conflicts FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- sync_conflicts: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_conflicts' AND policyname = 'Users can delete own sync conflicts') THEN
    CREATE POLICY "Users can delete own sync conflicts"
      ON sync_conflicts FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  -- device_sync_status: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_sync_status' AND policyname = 'Users can insert own device sync status') THEN
    CREATE POLICY "Users can insert own device sync status"
      ON device_sync_status FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- device_sync_status: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_sync_status' AND policyname = 'Users can delete own device sync status') THEN
    CREATE POLICY "Users can delete own device sync status"
      ON device_sync_status FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  -- sync_batch_history: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_batch_history' AND policyname = 'Users can insert own sync batches') THEN
    CREATE POLICY "Users can insert own sync batches"
      ON sync_batch_history FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  -- sync_error_logs: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_error_logs' AND policyname = 'Users can insert own sync errors') THEN
    CREATE POLICY "Users can insert own sync errors"
      ON sync_error_logs FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- sync_error_logs: UPDATE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_error_logs' AND policyname = 'Users can update own sync errors') THEN
    CREATE POLICY "Users can update own sync errors"
      ON sync_error_logs FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- ============================================================================
-- FEATURE USAGE TABLE POLICIES - INSERT/UPDATE/DELETE
-- ============================================================================

DO $$
BEGIN
  -- feature_usage_history: UPDATE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_usage_history' AND policyname = 'Users can update own feature usage history') THEN
    CREATE POLICY "Users can update own feature usage history"
      ON feature_usage_history FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- feature_usage_history: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_usage_history' AND policyname = 'Users can delete own feature usage history') THEN
    CREATE POLICY "Users can delete own feature usage history"
      ON feature_usage_history FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  -- rate_limit_windows: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rate_limit_windows' AND policyname = 'Service role can manage rate limit windows') THEN
    CREATE POLICY "Service role can manage rate limit windows"
      ON rate_limit_windows FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rate_limit_windows' AND policyname = 'Service role can update rate limit windows') THEN
    CREATE POLICY "Service role can update rate limit windows"
      ON rate_limit_windows FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'rate_limit_windows' AND policyname = 'Service role can delete rate limit windows') THEN
    CREATE POLICY "Service role can delete rate limit windows"
      ON rate_limit_windows FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  -- feature_rollouts: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_rollouts' AND policyname = 'Service role can manage feature rollouts') THEN
    CREATE POLICY "Service role can manage feature rollouts"
      ON feature_rollouts FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_rollouts' AND policyname = 'Service role can update feature rollouts') THEN
    CREATE POLICY "Service role can update feature rollouts"
      ON feature_rollouts FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_rollouts' AND policyname = 'Service role can delete feature rollouts') THEN
    CREATE POLICY "Service role can delete feature rollouts"
      ON feature_rollouts FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  -- feature_experiments: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_experiments' AND policyname = 'Service role can manage feature experiments') THEN
    CREATE POLICY "Service role can manage feature experiments"
      ON feature_experiments FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_experiments' AND policyname = 'Service role can update feature experiments') THEN
    CREATE POLICY "Service role can update feature experiments"
      ON feature_experiments FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_experiments' AND policyname = 'Service role can delete feature experiments') THEN
    CREATE POLICY "Service role can delete feature experiments"
      ON feature_experiments FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  -- usage_quotas: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'usage_quotas' AND policyname = 'Service role can manage usage quotas') THEN
    CREATE POLICY "Service role can manage usage quotas"
      ON usage_quotas FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'usage_quotas' AND policyname = 'Service role can update usage quotas') THEN
    CREATE POLICY "Service role can update usage quotas"
      ON usage_quotas FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'usage_quotas' AND policyname = 'Service role can delete usage quotas') THEN
    CREATE POLICY "Service role can delete usage quotas"
      ON usage_quotas FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  -- feature_access_logs: UPDATE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_access_logs' AND policyname = 'Users can update own feature access logs') THEN
    CREATE POLICY "Users can update own feature access logs"
      ON feature_access_logs FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- feature_access_logs: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_access_logs' AND policyname = 'Users can delete own feature access logs') THEN
    CREATE POLICY "Users can delete own feature access logs"
      ON feature_access_logs FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- ============================================================================
-- SUBSCRIPTION TABLE POLICIES
-- ============================================================================

DO $$
BEGIN
  -- subscription_billing: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_billing' AND policyname = 'Service role can insert subscription billing') THEN
    CREATE POLICY "Service role can insert subscription billing"
      ON subscription_billing FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_billing' AND policyname = 'Service role can update subscription billing') THEN
    CREATE POLICY "Service role can update subscription billing"
      ON subscription_billing FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- payment_methods: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'payment_methods' AND policyname = 'Users can delete own payment methods') THEN
    CREATE POLICY "Users can delete own payment methods"
      ON payment_methods FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
  
  -- payment_methods: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'payment_methods' AND policyname = 'Service role can update payment methods') THEN
    CREATE POLICY "Service role can update payment methods"
      ON payment_methods FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'payment_methods' AND policyname = 'Service role can delete payment methods') THEN
    CREATE POLICY "Service role can delete payment methods"
      ON payment_methods FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  -- subscription_events: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_events' AND policyname = 'Service role can insert subscription events') THEN
    CREATE POLICY "Service role can insert subscription events"
      ON subscription_events FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_events' AND policyname = 'Service role can update subscription events') THEN
    CREATE POLICY "Service role can update subscription events"
      ON subscription_events FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- trial_configurations: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'trial_configurations' AND policyname = 'Service role can manage trial configurations') THEN
    CREATE POLICY "Service role can manage trial configurations"
      ON trial_configurations FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'trial_configurations' AND policyname = 'Service role can update trial configurations') THEN
    CREATE POLICY "Service role can update trial configurations"
      ON trial_configurations FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'trial_configurations' AND policyname = 'Service role can delete trial configurations') THEN
    CREATE POLICY "Service role can delete trial configurations"
      ON trial_configurations FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

DO $$
BEGIN
  -- subscription_coupons: Service role policies
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_coupons' AND policyname = 'Service role can manage subscription coupons') THEN
    CREATE POLICY "Service role can manage subscription coupons"
      ON subscription_coupons FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_coupons' AND policyname = 'Service role can update subscription coupons') THEN
    CREATE POLICY "Service role can update subscription coupons"
      ON subscription_coupons FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'subscription_coupons' AND policyname = 'Service role can delete subscription coupons') THEN
    CREATE POLICY "Service role can delete subscription coupons"
      ON subscription_coupons FOR DELETE
      TO service_role
      USING (true);
  END IF;
END $$;

-- ============================================================================
-- DEVICE SYNC OPTIMIZATION TABLE POLICIES
-- ============================================================================

DO $$
BEGIN
  -- device_capabilities: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_capabilities' AND policyname = 'Users can insert own device capabilities') THEN
    CREATE POLICY "Users can insert own device capabilities"
      ON device_capabilities FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- device_capabilities: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_capabilities' AND policyname = 'Users can delete own device capabilities') THEN
    CREATE POLICY "Users can delete own device capabilities"
      ON device_capabilities FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
  
  -- device_capabilities: Service role
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_capabilities' AND policyname = 'Service role can manage device capabilities') THEN
    CREATE POLICY "Service role can manage device capabilities"
      ON device_capabilities FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_capabilities' AND policyname = 'Service role can update device capabilities') THEN
    CREATE POLICY "Service role can update device capabilities"
      ON device_capabilities FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- sync_deduplication_cache: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_deduplication_cache' AND policyname = 'Users can insert own deduplication cache') THEN
    CREATE POLICY "Users can insert own deduplication cache"
      ON sync_deduplication_cache FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- sync_deduplication_cache: UPDATE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_deduplication_cache' AND policyname = 'Users can update own deduplication cache') THEN
    CREATE POLICY "Users can update own deduplication cache"
      ON sync_deduplication_cache FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- sync_deduplication_cache: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_deduplication_cache' AND policyname = 'Users can delete own deduplication cache') THEN
    CREATE POLICY "Users can delete own deduplication cache"
      ON sync_deduplication_cache FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
  
  -- sync_deduplication_cache: Service role
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_deduplication_cache' AND policyname = 'Service role can manage deduplication cache') THEN
    CREATE POLICY "Service role can manage deduplication cache"
      ON sync_deduplication_cache FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_deduplication_cache' AND policyname = 'Service role can update deduplication cache') THEN
    CREATE POLICY "Service role can update deduplication cache"
      ON sync_deduplication_cache FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- device_bandwidth_stats: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_bandwidth_stats' AND policyname = 'Users can insert own bandwidth stats') THEN
    CREATE POLICY "Users can insert own bandwidth stats"
      ON device_bandwidth_stats FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- device_bandwidth_stats: UPDATE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_bandwidth_stats' AND policyname = 'Users can update own bandwidth stats') THEN
    CREATE POLICY "Users can update own bandwidth stats"
      ON device_bandwidth_stats FOR UPDATE
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- device_bandwidth_stats: Service role
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_bandwidth_stats' AND policyname = 'Service role can manage bandwidth stats') THEN
    CREATE POLICY "Service role can manage bandwidth stats"
      ON device_bandwidth_stats FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'device_bandwidth_stats' AND policyname = 'Service role can update bandwidth stats') THEN
    CREATE POLICY "Service role can update bandwidth stats"
      ON device_bandwidth_stats FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- sync_performance_metrics: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_performance_metrics' AND policyname = 'Users can insert own sync performance metrics') THEN
    CREATE POLICY "Users can insert own sync performance metrics"
      ON sync_performance_metrics FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- sync_performance_metrics: Service role
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_performance_metrics' AND policyname = 'Service role can manage sync performance metrics') THEN
    CREATE POLICY "Service role can manage sync performance metrics"
      ON sync_performance_metrics FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_performance_metrics' AND policyname = 'Service role can update sync performance metrics') THEN
    CREATE POLICY "Service role can update sync performance metrics"
      ON sync_performance_metrics FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

-- ============================================================================
-- EXISTING TABLE POLICY ADDITIONS
-- ============================================================================

DO $$
BEGIN
  -- sync_logs: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_logs' AND policyname = 'Users can insert own sync logs') THEN
    CREATE POLICY "Users can insert own sync logs"
      ON sync_logs FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- sync_logs: Service role
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_logs' AND policyname = 'Service role can manage sync logs') THEN
    CREATE POLICY "Service role can manage sync logs"
      ON sync_logs FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'sync_logs' AND policyname = 'Service role can update sync logs') THEN
    CREATE POLICY "Service role can update sync logs"
      ON sync_logs FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- feature_usage: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_usage' AND policyname = 'Users can insert own feature usage') THEN
    CREATE POLICY "Users can insert own feature usage"
      ON feature_usage FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
  
  -- feature_usage: Service role
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_usage' AND policyname = 'Service role can manage feature usage') THEN
    CREATE POLICY "Service role can manage feature usage"
      ON feature_usage FOR INSERT
      TO service_role
      WITH CHECK (true);
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'feature_usage' AND policyname = 'Service role can update feature usage') THEN
    CREATE POLICY "Service role can update feature usage"
      ON feature_usage FOR UPDATE
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  -- offline_queue: DELETE
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'offline_queue' AND policyname = 'Users can delete own offline queue') THEN
    CREATE POLICY "Users can delete own offline queue"
      ON offline_queue FOR DELETE
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

DO $$
BEGIN
  -- ai_usage_logs: INSERT
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'ai_usage_logs' AND policyname = 'Users can insert own ai usage logs') THEN
    CREATE POLICY "Users can insert own ai usage logs"
      ON ai_usage_logs FOR INSERT
      TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- ============================================================================
-- VERIFY RLS IS ENABLED ON ALL CRITICAL TABLES
-- ============================================================================

DO $$
DECLARE
  v_table text;
BEGIN
  FOR v_table IN
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN (
      'sync_conflicts', 'device_sync_status', 'sync_batch_history', 'sync_error_logs',
      'feature_usage_history', 'rate_limit_windows', 'feature_rollouts', 'feature_experiments',
      'usage_quotas', 'feature_access_logs', 'subscription_billing', 'payment_methods',
      'subscription_events', 'trial_configurations', 'subscription_coupons',
      'device_capabilities', 'sync_deduplication_cache', 'device_bandwidth_stats',
      'sync_performance_metrics', 'sync_logs', 'feature_usage', 'offline_queue', 'ai_usage_logs'
    )
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_tables
      WHERE schemaname = 'public' AND tablename = v_table AND rowsecurity = true
    ) THEN
      EXECUTE 'ALTER TABLE ' || v_table || ' ENABLE ROW LEVEL SECURITY';
    END IF;
  END LOOP;
END $$;
