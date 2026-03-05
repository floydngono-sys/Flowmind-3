# Database Migrations Guide

Complete reference for all database migrations implementing sync tracking, feature usage, and subscription management.

## Overview

Four comprehensive migrations enhance the database schema:

1. **Enhanced Sync Tracking System** - Conflict detection and device synchronization
2. **Feature Usage Tracking** - Rate limiting and quota management
3. **Subscription Management** - Billing and trial period tracking
4. **Device Sync Optimization** - Performance metrics and bandwidth tracking

## Migration 1: Enhanced Sync Tracking System

### Purpose
Track data conflicts during synchronization, monitor per-device sync state, and aggregate sync operations into batches for performance analytics.

### New Tables

#### `sync_conflicts`
Tracks data conflicts when multiple devices modify the same entity simultaneously.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid) - References users table
entity_type (text) - Type of conflicting entity
entity_id (uuid) - ID of conflicting entity
local_version (integer) - Version on local device
remote_version (integer) - Version on remote device
local_device_id (text) - Device ID of local change
remote_device_id (text) - Device ID of remote change
local_data (jsonb) - Full data snapshot of local version
remote_data (jsonb) - Full data snapshot of remote version
resolved_at (timestamptz) - When conflict was resolved
resolution_strategy (text) - How resolved: 'local', 'remote', 'merged', 'manual'
resolved_data (jsonb) - Final merged data
created_at (timestamptz)
updated_at (timestamptz)
```

**Indexes:**
- `sync_conflicts_user_id_idx` - For user queries
- `sync_conflicts_entity_idx` - For entity lookups
- `sync_conflicts_unresolved_idx` - For pending conflicts
- `sync_conflicts_created_at_idx` - For timeline queries

**RLS Policies:**
- Users can only view their own conflicts
- Users can update their own conflicts

#### `device_sync_status`
Per-device synchronization state and metrics.

```sql
-- Key Fields
id (uuid, primary key)
user_id (uuid) - Device owner
device_id (text) - Unique device identifier
device_name (text) - User-friendly name
device_type (text) - web, mobile, desktop, unknown
last_sync_at (timestamptz) - Most recent sync
last_successful_sync_at (timestamptz) - Last successful sync
sync_in_progress (boolean) - Currently syncing
total_syncs (integer) - Lifetime sync count
successful_syncs (integer) - Successful sync count
failed_syncs (integer) - Failed sync count
pending_changes (integer) - Waiting to sync
avg_sync_duration_ms (integer) - Average duration
last_sync_duration_ms (integer) - Last duration
is_online (boolean) - Connection status
is_primary_device (boolean) - Primary device flag
last_seen_at (timestamptz) - Last activity
total_data_synced_bytes (bigint) - Total data synced
compression_enabled (boolean) - Compression support
delta_sync_enabled (boolean) - Delta sync support
last_full_sync_at (timestamptz) - Last full sync
last_delta_sync_at (timestamptz) - Last delta sync
```

**Unique Constraint:**
- One status entry per (user_id, device_id)

**Usage Example:**
```typescript
// Get all devices for user
const { data } = await supabase
  .from('device_sync_status')
  .select('*')
  .eq('user_id', userId);

// Update device metrics after sync
const { data } = await supabase
  .from('device_sync_status')
  .update({
    last_sync_at: new Date().toISOString(),
    successful_syncs: successCount + 1,
    pending_changes: Math.max(0, pendingCount - syncedCount),
  })
  .eq('user_id', userId)
  .eq('device_id', deviceId);
```

#### `sync_batch_history`
Aggregates multiple sync operations into batches for performance analysis.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid) - User performing sync
device_id (text) - Syncing device
batch_size (integer) - Number of changes in batch
entities_synced (integer) - Successfully synced
entities_failed (integer) - Failed entities
started_at (timestamptz) - Batch start time
completed_at (timestamptz) - Batch completion
duration_ms (integer) - Total duration
status (text) - in_progress, completed, failed, partial
error_message (text) - Failure details
entity_types (text[]) - Types in batch (tasks, sessions, etc.)
created_at (timestamptz)
```

**Usage Example:**
```typescript
// Create batch record
const { data: batch } = await supabase
  .from('sync_batch_history')
  .insert({
    user_id: userId,
    device_id: deviceId,
    batch_size: changes.length,
    entity_types: ['tasks', 'sessions'],
    status: 'in_progress',
    started_at: new Date().toISOString(),
  })
  .select()
  .single();

// Update batch on completion
const { data } = await supabase
  .from('sync_batch_history')
  .update({
    status: 'completed',
    completed_at: new Date().toISOString(),
    duration_ms: endTime - startTime,
    entities_synced: successCount,
    entities_failed: failureCount,
  })
  .eq('id', batch.id);
```

#### `sync_error_logs`
Detailed error logging for debugging sync failures.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid) - User with error
device_id (text) - Device with error
entity_type (text) - Entity type with error
entity_id (uuid) - Specific entity
error_code (text) - Error classification
error_message (text) - Error description
error_details (jsonb) - Full error context
action (text) - create, update, or delete
attempted_at (timestamptz) - When error occurred
retry_count (integer) - Retry attempts
resolved_at (timestamptz) - When resolved
created_at (timestamptz)
```

**Usage Example:**
```typescript
// Log sync error
const { data } = await supabase
  .from('sync_error_logs')
  .insert({
    user_id: userId,
    device_id: deviceId,
    entity_type: 'tasks',
    entity_id: taskId,
    error_code: 'CONFLICT_DETECTED',
    error_message: 'Data version mismatch',
    error_details: {
      local_version: 5,
      remote_version: 6,
    },
    action: 'update',
    attempted_at: new Date().toISOString(),
  });
```

### Enhanced Columns

**sync_logs table additions:**
- `duration_ms` (integer) - Sync operation duration
- `conflict_detected` (boolean) - Whether conflict occurred
- `data_size_bytes` (integer) - Payload size
- `batch_id` (uuid) - References sync_batch_history

## Migration 2: Feature Usage Tracking & Rate Limiting

### Purpose
Track feature usage, implement rate limiting, and manage feature rollouts.

### New Tables

#### `feature_usage_history`
Time-series data for feature usage analytics.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid) - User
feature_key (text) - Feature name
usage_count (integer) - Usage in period
cumulative_count (integer) - Cumulative total
period_start (timestamptz) - Window start
period_end (timestamptz) - Window end
recorded_at (timestamptz) - Recording time
context (jsonb) - Additional context
user_agent (text) - Browser/app
ip_address (text) - Source IP
created_at (timestamptz)
```

**Usage Example:**
```typescript
// Log feature usage
const { data } = await supabase
  .from('feature_usage_history')
  .insert({
    user_id: userId,
    feature_key: 'aiPlansPerDay',
    usage_count: 1,
    cumulative_count: usageCount + 1,
    period_start: startOfDay,
    period_end: endOfDay,
    context: { goal_title: 'Complete project' },
  });

// Get usage history for analytics
const { data: history } = await supabase
  .from('feature_usage_history')
  .select('*')
  .eq('user_id', userId)
  .eq('feature_key', 'strictFocusMode')
  .gte('recorded_at', sevenDaysAgo)
  .order('recorded_at', { ascending: false });
```

#### `rate_limit_windows`
Configurable rate limit windows by feature and tier.

```sql
-- Fields
id (uuid, primary key)
feature_key (text) - Feature identifier
window_type (text) - sliding, fixed, token_bucket
duration_seconds (integer) - Window duration
limit_value (integer) - Limit per window
tier_overrides (jsonb) - Tier-specific limits
enabled (boolean) - Active status
created_at (timestamptz)
updated_at (timestamptz)
```

**Unique Constraint:**
- One window per (feature_key, window_type)

**Usage Example:**
```typescript
// Get rate limit for feature
const { data: window } = await supabase
  .from('rate_limit_windows')
  .select('*')
  .eq('feature_key', 'aiPlansPerDay')
  .eq('window_type', 'daily')
  .eq('enabled', true)
  .single();

// Check tier override
const tierLimit = window.tier_overrides?.[userTier] || window.limit_value;
```

#### `feature_rollouts`
Gradual feature release management.

```sql
-- Fields
id (uuid, primary key)
feature_key (text) - Feature identifier
name (text) - Display name
description (text)
rollout_percentage (integer) - 0-100% rollout
target_tier (text) - free, pro, team, enterprise, all
started_at (timestamptz)
completed_at (timestamptz)
scheduled_for (timestamptz)
status (text) - planning, rolling_out, completed, paused, rolled_back
created_at (timestamptz)
updated_at (timestamptz)
```

**Usage Example:**
```typescript
// Check if feature is enabled for user
const { data: rollout } = await supabase
  .from('feature_rollouts')
  .select('*')
  .eq('feature_key', 'advancedAnalytics')
  .eq('status', 'rolling_out')
  .single();

// Determine if user is in rollout
const userInRollout = Math.random() * 100 < rollout.rollout_percentage;
const tierMatches = rollout.target_tier === 'all' || rollout.target_tier === userTier;
const hasAccess = userInRollout && tierMatches;
```

#### `feature_experiments`
A/B testing configuration and results.

```sql
-- Fields
id (uuid, primary key)
feature_key (text) - Feature being tested
name (text) - Experiment name
description (text)
control_variant (text) - Control group
test_variant (text) - Test group
test_percentage (integer) - Test group size
started_at (timestamptz)
ended_at (timestamptz)
status (text) - running, completed, paused, cancelled
control_conversions (integer) - Control successes
test_conversions (integer) - Test successes
control_samples (integer) - Control sample size
test_samples (integer) - Test sample size
created_at (timestamptz)
updated_at (timestamptz)
```

#### `usage_quotas`
Per-tier feature quotas and allocations.

```sql
-- Fields
id (uuid, primary key)
subscription_tier (text) - free, pro, team, enterprise
feature_key (text) - Feature name
quota_limit (integer) - Maximum usage
period_type (text) - hourly, daily, weekly, monthly, yearly, unlimited
soft_limit (integer) - Warning threshold
description (text)
enforcement_level (text) - soft, hard, disabled
created_at (timestamptz)
updated_at (timestamptz)
```

**Unique Constraint:**
- One quota per (subscription_tier, feature_key)

**Usage Example:**
```typescript
// Get quota for user tier
const { data: quota } = await supabase
  .from('usage_quotas')
  .select('*')
  .eq('subscription_tier', userTier)
  .eq('feature_key', 'aiPlansPerDay')
  .single();

// Check usage against quota
const { count } = await supabase
  .from('feature_usage_history')
  .select('*', { count: 'exact' })
  .eq('user_id', userId)
  .eq('feature_key', 'aiPlansPerDay')
  .gte('period_start', todayStart);

const remaining = quota.quota_limit - count;
const canUse = remaining > 0;
```

#### `feature_access_logs`
Audit trail of feature access attempts.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
feature_key (text)
access_granted (boolean)
reason (text)
subscription_tier (text)
usage_percentage (integer)
remaining_quota (integer)
user_agent (text)
ip_address (text)
created_at (timestamptz)
```

### Enhanced Columns

**feature_usage table additions:**
- `subscription_tier` (text) - User's tier
- `period_type` (text) - Window type (daily, weekly, etc.)
- `usage_percentage` (integer) - Calculated percentage
- `warning_threshold` (integer) - Alert at percentage
- `hard_limit_enabled` (boolean) - Enforce limits

## Migration 3: Subscription Management & Billing

### Purpose
Comprehensive subscription lifecycle management, billing cycles, and trial tracking.

### Enhanced User Columns

```sql
-- Subscription Status
subscription_status (text) - active, trialing, past_due, cancelled, expired, suspended

-- Subscription Period
current_period_start (timestamptz)
current_period_end (timestamptz)
next_renewal_at (timestamptz)

-- Trial Period
trial_started_at (timestamptz)
trial_ends_at (timestamptz)

-- Billing
billing_cycle_anchor (integer) - Day of month (1-31)
auto_renew_enabled (boolean)
subscription_currency (text) - usd, eur, etc.
last_payment_at (timestamptz)

-- Cancellation
cancelled_at (timestamptz)
cancellation_reason (text)
```

### New Tables

#### `subscription_billing`
Detailed billing cycle information.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
billing_cycle_number (integer) - Sequential number
period_start (timestamptz)
period_end (timestamptz)
amount_due (integer) - In cents
amount_paid (integer)
amount_refunded (integer)
currency (text)
status (text) - pending, paid, partial, overdue, failed, cancelled
stripe_invoice_id (text)
stripe_payment_intent_id (text)
description (text)
notes (text)
due_at (timestamptz)
paid_at (timestamptz)
created_at (timestamptz)
updated_at (timestamptz)
```

**Usage Example:**
```typescript
// Get current billing cycle
const { data: billing } = await supabase
  .from('subscription_billing')
  .select('*')
  .eq('user_id', userId)
  .eq('status', 'pending')
  .order('period_start', { ascending: false })
  .limit(1)
  .single();

// Check overdue bills
const { data: overdue } = await supabase
  .from('subscription_billing')
  .select('*')
  .eq('user_id', userId)
  .eq('status', 'overdue')
  .lt('due_at', new Date().toISOString());
```

#### `payment_methods`
Stored payment methods for recurring billing.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
method_type (text) - card, bank_account, wallet, other
last_four (text) - Last 4 digits
brand (text) - Visa, Mastercard, etc.
expiry_month (integer)
expiry_year (integer)
is_default (boolean)
is_valid (boolean)
stripe_payment_method_id (text)
added_at (timestamptz)
last_used_at (timestamptz)
expires_at (timestamptz)
created_at (timestamptz)
updated_at (timestamptz)
```

**Usage Example:**
```typescript
// Get default payment method
const { data: paymentMethod } = await supabase
  .from('payment_methods')
  .select('*')
  .eq('user_id', userId)
  .eq('is_default', true)
  .single();

// Add payment method
const { data: newMethod } = await supabase
  .from('payment_methods')
  .insert({
    user_id: userId,
    method_type: 'card',
    stripe_payment_method_id: stripeMethodId,
    is_default: true,
  })
  .select()
  .single();
```

#### `subscription_events`
Complete audit trail of subscription changes.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
event_type (text) - subscription_created, trial_started, payment_succeeded, etc.
old_value (text) - Previous value
new_value (text) - New value
description (text)
metadata (jsonb) - Additional context
stripe_event_id (text)
created_at (timestamptz)
```

**Event Types:**
- `subscription_created` - New subscription
- `trial_started` - Trial began
- `trial_ending` - Trial ending soon
- `trial_expired` - Trial ended
- `payment_succeeded` - Payment processed
- `payment_failed` - Payment failed
- `invoice_created` - Invoice generated
- `invoice_paid` - Invoice paid
- `invoice_overdue` - Payment overdue
- `subscription_cancelled` - Subscription cancelled
- `subscription_renewed` - Auto-renewal
- `subscription_reactivated` - Reactivated
- `plan_changed` - Plan upgraded/downgraded
- `currency_changed` - Currency changed

**Usage Example:**
```typescript
// Get subscription history
const { data: events } = await supabase
  .from('subscription_events')
  .select('*')
  .eq('user_id', userId)
  .order('created_at', { ascending: false })
  .limit(20);

// Track specific event
const { data } = await supabase
  .from('subscription_events')
  .insert({
    user_id: userId,
    event_type: 'payment_succeeded',
    old_value: null,
    new_value: 'active',
    description: 'Payment processed successfully',
    metadata: {
      amount: 999,
      currency: 'usd',
      stripeChargeId: chargeId,
    },
    stripe_event_id: stripeEventId,
  });
```

#### `trial_configurations`
Configurable trial periods by tier.

```sql
-- Fields
id (uuid, primary key)
subscription_tier (text) - free, pro, team, enterprise
trial_duration_days (integer)
trial_name (text)
description (text)
auto_convert_to_paid (boolean)
require_payment_method (boolean)
reminder_days_before_end (integer[]) - [3, 1]
enabled (boolean)
created_at (timestamptz)
updated_at (timestamptz)
```

**Usage Example:**
```typescript
// Get trial configuration
const { data: config } = await supabase
  .from('trial_configurations')
  .select('*')
  .eq('subscription_tier', 'pro')
  .eq('enabled', true)
  .single();

// Calculate trial end date
const trialEnd = new Date(trialStart);
trialEnd.setDate(trialEnd.getDate() + config.trial_duration_days);

// Check if reminder needed
const daysUntilEnd = Math.ceil(
  (trialEnd - new Date()) / (1000 * 60 * 60 * 24)
);
const shouldRemind = config.reminder_days_before_end.includes(daysUntilEnd);
```

#### `subscription_coupons`
Discount code management.

```sql
-- Fields
id (uuid, primary key)
code (text) - Coupon code
description (text)
discount_type (text) - percentage, fixed, free_trial
discount_value (numeric) - Amount or percentage
applicable_tiers (text[]) - Applicable tiers
max_uses (integer)
current_uses (integer)
valid_from (timestamptz)
valid_until (timestamptz)
active (boolean)
created_at (timestamptz)
updated_at (timestamptz)
```

**Usage Example:**
```typescript
// Validate coupon
const { data: coupon } = await supabase
  .from('subscription_coupons')
  .select('*')
  .eq('code', couponCode)
  .eq('active', true)
  .gte('valid_from', new Date().toISOString())
  .or(
    `valid_until.is.null,valid_until.gt.${new Date().toISOString()}`
  )
  .single();

if (coupon && coupon.current_uses < coupon.max_uses) {
  // Coupon is valid and has uses remaining
  return {
    valid: true,
    discount: coupon.discount_value,
    type: coupon.discount_type,
  };
}
```

## Migration 4: Device Sync Optimization

### Purpose
Track device capabilities, optimize sync performance, and monitor bandwidth usage.

### Enhanced device_sync_status Columns

```sql
-- Sync optimization
last_full_sync_at (timestamptz)
last_delta_sync_at (timestamptz)
total_data_synced_bytes (bigint)
compression_enabled (boolean)
delta_sync_enabled (boolean)
is_primary_device (boolean)
last_seen_at (timestamptz)
```

### New Tables

#### `device_capabilities`
Device-specific sync capabilities and preferences.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
device_id (text)

-- Identification
device_name (text)
device_model (text)
os_name (text)
os_version (text)
app_version (text)

-- Capabilities
supports_compression (boolean)
supports_delta_sync (boolean)
supports_deduplication (boolean)
supports_batch_operations (boolean)

-- Performance
max_concurrent_syncs (integer) - Default: 3
preferred_batch_size_kb (integer) - Default: 512
network_type (text) - wifi, cellular, 4g, 5g, unknown
available_storage_mb (integer)
cache_enabled (boolean)

created_at (timestamptz)
updated_at (timestamptz)

UNIQUE(user_id, device_id)
```

**Usage Example:**
```typescript
// Get device capabilities
const { data: caps } = await supabase
  .from('device_capabilities')
  .select('*')
  .eq('user_id', userId)
  .eq('device_id', deviceId)
  .single();

// Configure sync based on capabilities
const syncConfig = {
  compression: caps.supports_compression,
  deltaSync: caps.supports_delta_sync,
  batchSize: caps.preferred_batch_size_kb * 1024,
  concurrent: caps.max_concurrent_syncs,
};

// Update device info
const { data } = await supabase
  .from('device_capabilities')
  .upsert({
    user_id: userId,
    device_id: deviceId,
    os_name: 'iOS',
    os_version: '17.0',
    network_type: 'wifi',
    available_storage_mb: 8192,
  }, {
    onConflict: 'user_id,device_id'
  });
```

#### `sync_deduplication_cache`
Cache for preventing duplicate data syncs.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
entity_type (text)
entity_id (uuid)
data_hash (text) - SHA256 of entity data
data_snapshot (jsonb)
last_synced_at (timestamptz)
sync_count (integer)
bytes_saved (integer)
created_at (timestamptz)
updated_at (timestamptz)

UNIQUE(user_id, entity_type, entity_id)
```

**Usage Example:**
```typescript
// Check if data changed before syncing
const dataHash = sha256(JSON.stringify(taskData));
const { data: cached } = await supabase
  .from('sync_deduplication_cache')
  .select('data_hash')
  .eq('user_id', userId)
  .eq('entity_type', 'tasks')
  .eq('entity_id', taskId)
  .single();

if (cached?.data_hash === dataHash) {
  // Data unchanged, skip sync
  return { synced: false, bytes_saved: currentSize };
}

// Update cache
const { data } = await supabase
  .from('sync_deduplication_cache')
  .upsert({
    user_id: userId,
    entity_type: 'tasks',
    entity_id: taskId,
    data_hash: dataHash,
    data_snapshot: taskData,
  }, {
    onConflict: 'user_id,entity_type,entity_id'
  });
```

#### `device_bandwidth_stats`
Bandwidth usage tracking per device.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
device_id (text)
period_start (timestamptz)
period_end (timestamptz)
period_type (text) - hourly, daily, weekly, monthly
data_uploaded_bytes (bigint)
data_downloaded_bytes (bigint)
total_bytes (bigint) - Generated
uncompressed_bytes (bigint)
compression_ratio (numeric)
sync_operations (integer)
failed_operations (integer)
created_at (timestamptz)

UNIQUE(user_id, device_id, period_start, period_type)
```

**Usage Example:**
```typescript
// Track bandwidth after sync
const { data } = await supabase
  .from('device_bandwidth_stats')
  .insert({
    user_id: userId,
    device_id: deviceId,
    period_start: new Date(new Date().setHours(0, 0, 0, 0)),
    period_end: new Date(new Date().setHours(23, 59, 59, 999)),
    period_type: 'daily',
    data_uploaded_bytes: uploadedSize,
    data_downloaded_bytes: downloadedSize,
    uncompressed_bytes: uncompressedSize,
    compression_ratio: uncompressedSize / compressedSize,
    sync_operations: 1,
  });

// Check if approaching data limits
const { data: dailyStats } = await supabase
  .from('device_bandwidth_stats')
  .select('total_bytes')
  .eq('user_id', userId)
  .eq('device_id', deviceId)
  .eq('period_type', 'daily')
  .gte('period_start', todayStart)
  .lte('period_end', todayEnd);

const totalDaily = dailyStats.reduce((sum, s) => sum + s.total_bytes, 0);
const nearLimit = totalDaily > 100 * 1024 * 1024; // 100 MB limit
```

#### `sync_performance_metrics`
Detailed sync operation performance data.

```sql
-- Fields
id (uuid, primary key)
user_id (uuid)
device_id (text)
batch_id (uuid)

-- Timing
sync_started_at (timestamptz)
sync_completed_at (timestamptz)
duration_ms (integer)

-- Data metrics
entities_processed (integer)
entities_succeeded (integer)
entities_failed (integer)
avg_entity_size_bytes (integer)
total_payload_bytes (bigint)
compressed_payload_bytes (bigint)

-- Network metrics
network_latency_ms (integer)
throughput_mbps (numeric)

-- Quality
retry_count (integer)
conflict_count (integer)
deduplication_ratio (numeric)

created_at (timestamptz)
```

**Usage Example:**
```typescript
// Record sync performance
const { data: metrics } = await supabase
  .from('sync_performance_metrics')
  .insert({
    user_id: userId,
    device_id: deviceId,
    batch_id: batchId,
    sync_started_at: startTime.toISOString(),
    sync_completed_at: endTime.toISOString(),
    duration_ms: endTime - startTime,
    entities_processed: changes.length,
    entities_succeeded: successCount,
    entities_failed: failCount,
    total_payload_bytes: payloadSize,
    compressed_payload_bytes: compressedSize,
    network_latency_ms: latency,
    retry_count: retries,
    conflict_count: conflicts.length,
  });

// Get sync efficiency report
const { data: efficiency } = await supabase
  .rpc('get_sync_efficiency', {
    p_user_id: userId,
    p_days: 7,
  });
```

### Utility Functions

#### `get_sync_efficiency(user_id, days)`
Calculate sync efficiency score for a user across devices.

**Returns:**
```typescript
{
  device_id: string,
  efficiency_score: number,     // 0-100
  avg_duration_ms: number,
  total_bytes_synced: bigint,
  success_rate: number,          // Percentage
}[]
```

**Usage:**
```typescript
// Get efficiency metrics
const { data: efficiency } = await supabase
  .rpc('get_sync_efficiency', {
    p_user_id: userId,
    p_days: 7,
  });

// Get best performing device
const best = efficiency.reduce((max, curr) =>
  curr.efficiency_score > max.efficiency_score ? curr : max
);
```

#### `check_device_sync_health(user_id, device_id)`
Comprehensive device sync health check.

**Returns:**
```typescript
{
  status: 'healthy' | 'warning' | 'critical',
  days_since_last_sync: number,
  pending_changes: number,
  sync_health_percentage: number, // 0-100
  recommendations: string[],
}
```

**Usage:**
```typescript
// Check device health
const { data } = await supabase
  .rpc('check_device_sync_health', {
    p_user_id: userId,
    p_device_id: deviceId,
  })
  .single();

if (data.status === 'critical') {
  showUrgentSyncPrompt(data.recommendations);
}
```

## Index Strategy

### Performance Indexes

**High-Volume Queries:**
- `sync_logs (user_id, created_at DESC)` - User sync history
- `feature_usage_history (user_id, feature_key, period_start)` - Usage analytics
- `device_sync_status (user_id)` - All devices for user
- `subscription_billing (user_id, status)` - Billing queries
- `sync_performance_metrics (user_id, device_id)` - Device analytics

**Selective/Filtered Queries:**
- `sync_conflicts (user_id, resolved_at) WHERE resolved_at IS NULL` - Pending conflicts
- `feature_usage (usage_percentage >= 80)` - Warning threshold
- `subscription_billing (due_at) WHERE status IN (pending, overdue)` - Upcoming bills
- `payment_methods (is_default = true)` - Default payment method

**Lookups:**
- `device_capabilities (user_id, device_id)` - Device discovery
- `sync_deduplication_cache (data_hash)` - Deduplication checks
- `subscription_coupons (code)` - Coupon validation

## Data Retention & Cleanup

### Archive Strategy

```sql
-- Archive old sync logs (keep 90 days)
DELETE FROM sync_logs
WHERE created_at < now() - interval '90 days'
AND conflict_detected = false;

-- Archive old performance metrics (keep 30 days)
DELETE FROM sync_performance_metrics
WHERE created_at < now() - interval '30 days';

-- Archive resolved conflicts (keep 180 days)
DELETE FROM sync_conflicts
WHERE resolved_at < now() - interval '180 days';
```

### Backup Critical Data

```sql
-- Backup billing records
CREATE TABLE IF NOT EXISTS subscription_billing_archive AS
SELECT * FROM subscription_billing
WHERE created_at < now() - interval '1 year'
AND status = 'paid';

-- Backup subscription events
CREATE TABLE IF NOT EXISTS subscription_events_archive AS
SELECT * FROM subscription_events
WHERE created_at < now() - interval '2 years';
```

## Monitoring & Alerts

### Key Metrics to Monitor

1. **Sync Health**
   - Conflict rate per user/device
   - Success rate per device
   - Average sync duration

2. **Feature Usage**
   - Usage % by feature
   - Rate limit violations
   - Feature rollout acceptance

3. **Billing**
   - Failed payment rate
   - Overdue invoice count
   - Churn rate by cohort

4. **Device Performance**
   - Bandwidth per device
   - Sync efficiency by network type
   - Cache hit rate

### Example Monitoring Query

```sql
-- Daily sync health report
SELECT
  dss.user_id,
  COUNT(DISTINCT dss.device_id) as device_count,
  AVG(dss.total_syncs) as avg_syncs_per_device,
  AVG(dss.successful_syncs::numeric / NULLIF(dss.total_syncs, 0)) * 100 as avg_success_rate,
  SUM(sc.id IS NOT NULL) as conflict_count,
  date(dss.updated_at) as report_date
FROM device_sync_status dss
LEFT JOIN sync_conflicts sc ON dss.user_id = sc.user_id
  AND dss.updated_at >= now() - interval '24 hours'
WHERE dss.updated_at >= now() - interval '24 hours'
GROUP BY dss.user_id, report_date
ORDER BY avg_success_rate ASC
LIMIT 20;
```

## Best Practices

### 1. Sync Operations

```typescript
// Always use batch IDs for tracking
const batchId = await createSyncBatch({
  user_id: userId,
  device_id: deviceId,
  changes: changesArray,
});

// Log each change in sync_logs
for (const change of changesArray) {
  await logSyncChange({
    user_id: userId,
    entity_type: change.type,
    entity_id: change.id,
    action: change.action,
    batch_id: batchId,
  });
}
```

### 2. Feature Usage

```typescript
// Always check quota before allowing feature use
const canUse = await checkFeatureQuota(userId, 'strictFocusMode');
if (!canUse) {
  // Log denial for analytics
  await logFeatureAccess({
    user_id: userId,
    feature_key: 'strictFocusMode',
    access_granted: false,
    reason: 'quota_exceeded',
  });
  throw new Error('Feature limit reached');
}

// Log successful usage
await logFeatureUsage(userId, 'strictFocusMode');
```

### 3. Subscription Events

```typescript
// Log every subscription change
const { data: user } = await supabase
  .from('users')
  .select('subscription_tier, subscription_status')
  .eq('id', userId)
  .single();

await logSubscriptionEvent({
  user_id: userId,
  event_type: 'plan_changed',
  old_value: user.subscription_tier,
  new_value: newTier,
  description: `Upgraded from ${user.subscription_tier} to ${newTier}`,
});
```

### 4. Device Tracking

```typescript
// Update device status after sync
await updateDeviceStatus({
  user_id: userId,
  device_id: deviceId,
  last_sync_at: new Date(),
  successful_syncs: successCount,
  failed_syncs: failCount,
  pending_changes: Math.max(0, remainingCount),
  total_data_synced_bytes: syncedBytes,
});

// Mark as primary if first sync
if (!lastSync) {
  await setAsPrimaryDevice(userId, deviceId);
}
```

## Troubleshooting

### High Conflict Rate

```sql
-- Identify problematic entities
SELECT entity_type, entity_id, COUNT(*) as conflict_count
FROM sync_conflicts
WHERE user_id = ?
AND created_at > now() - interval '24 hours'
GROUP BY entity_type, entity_id
ORDER BY conflict_count DESC
LIMIT 10;
```

### Slow Sync Operations

```sql
-- Find slow syncs
SELECT device_id, duration_ms, entities_processed
FROM sync_performance_metrics
WHERE user_id = ?
AND duration_ms > 5000
ORDER BY duration_ms DESC
LIMIT 10;
```

### Feature Quota Issues

```sql
-- Check usage vs quota
SELECT fu.feature_key, fu.usage_count, uq.quota_limit,
  ROUND((fu.usage_count::numeric / uq.quota_limit) * 100) as usage_pct
FROM feature_usage fu
JOIN usage_quotas uq ON fu.subscription_tier = uq.subscription_tier
  AND fu.feature_key = uq.feature_key
WHERE fu.user_id = ?
ORDER BY usage_pct DESC;
```

## Performance Optimization Tips

1. **Use batch operations** - Sync multiple entities at once
2. **Enable compression** - Reduce bandwidth by 60-80%
3. **Implement deduplication** - Skip unchanged data
4. **Delta sync** - Only sync changes, not full entities
5. **Device profiling** - Tailor sync to device capabilities
6. **Connection awareness** - Adjust sync frequency by network type
7. **Scheduled maintenance** - Clean old records nightly
8. **Caching strategy** - Cache feature gates and quotas locally

