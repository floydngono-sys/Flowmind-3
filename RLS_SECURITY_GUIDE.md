# RLS Security Guide

Complete reference for Row Level Security (RLS) policies implementing secure data access control across all tables.

## Overview

All database tables have Row Level Security enabled with three types of policies:

1. **User Policies** - Authenticated users can access and manage their own data
2. **Service Role Policies** - Backend/system operations with elevated permissions
3. **Public Policies** - Read-only access for configuration and public data

## Security Principles

### Fundamental Rules

1. **Principle of Least Privilege** - Users only access their own data by default
2. **Ownership Validation** - All queries verify `auth.uid() = user_id`
3. **No Implicit Grants** - RLS is restrictive by default, must explicitly allow access
4. **Audit Trail Protection** - System records cannot be modified by users
5. **Billing Protection** - Payment data is service-role only

### Policy Types

```sql
SELECT
  -- USING clause only
  -- Checks if user can READ the row
  USING (auth.uid() = user_id)

INSERT
  -- WITH CHECK clause only
  -- Checks if user can CREATE the row
  WITH CHECK (auth.uid() = user_id)

UPDATE
  -- Both USING and WITH CHECK
  -- USING: can see the row before update
  -- WITH CHECK: can see the row after update
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id)

DELETE
  -- USING clause only
  -- Checks if user can DELETE the row
  USING (auth.uid() = user_id)
```

## Table Security Map

### Sync Tracking Tables

#### sync_conflicts
**Purpose:** Track data conflicts during synchronization
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own conflicts
- ✓ INSERT: Users create own conflict records
- ✓ UPDATE: Users update own conflict resolutions
- ✓ DELETE: Users delete own conflict records
- ✓ Service: Full management for conflict resolution automation

**RLS Check:**
```typescript
// User can only see their own conflicts
const { data } = await supabase
  .from('sync_conflicts')
  .select('*')
  .eq('user_id', userId); // RLS auto-filters to user_id = auth.uid()
```

#### device_sync_status
**Purpose:** Track per-device synchronization state
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own devices
- ✓ INSERT: Users register new devices
- ✓ UPDATE: Users update device status
- ✓ DELETE: Users delete device records
- ✓ Service: Sync service updates device metrics

**RLS Protects:**
- Users cannot see other users' devices
- Device state remains consistent across syncs
- Metrics are accurate per device

#### sync_batch_history
**Purpose:** Track sync batches for performance analysis
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own batch history
- ✓ INSERT: Users create batch records
- ✓ Service: Sync service manages batches

**RLS Protects:**
- Users only see their own sync batches
- System can optimize sync operations

#### sync_error_logs
**Purpose:** Debug sync failures
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own errors
- ✓ INSERT: Users log sync errors
- ✓ UPDATE: Users resolve errors
- ✓ Service: Automated error handling

**RLS Protects:**
- Error logs remain private
- Support staff can't access other users' errors without explicit access

### Feature Usage Tables

#### feature_usage_history
**Purpose:** Time-series feature usage analytics
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own usage
- ✓ INSERT: Users log feature usage
- ✓ UPDATE: Users modify usage records
- ✓ DELETE: Users delete usage history
- ✓ Service: Analytics system updates metrics

**RLS Protects:**
- Usage data remains private
- Usage cannot be attributed to wrong users

#### rate_limit_windows
**Purpose:** Rate limit configuration
**Owner Field:** None - Global configuration
**Policies:**
- ✓ SELECT: Anyone authenticated can view
- ✓ INSERT/UPDATE/DELETE: Service role only

**RLS Protects:**
- Users cannot modify rate limits
- Configuration remains consistent

#### feature_rollouts
**Purpose:** Gradual feature release management
**Owner Field:** None - Global configuration
**Policies:**
- ✓ SELECT: Authenticated users view rollouts
- ✓ INSERT/UPDATE/DELETE: Service role only

**RLS Protects:**
- Users cannot modify rollout percentages
- Feature releases are controlled

#### feature_experiments
**Purpose:** A/B test tracking
**Owner Field:** None - Global configuration
**Policies:**
- ✓ SELECT: Anyone can view experiment status
- ✓ INSERT/UPDATE/DELETE: Service role only

**RLS Protects:**
- Users cannot modify experiment results
- Test data remains secure

#### usage_quotas
**Purpose:** Per-tier usage quotas
**Owner Field:** None - Global configuration
**Policies:**
- ✓ SELECT: Anyone can view quotas
- ✓ INSERT/UPDATE/DELETE: Service role only

**RLS Protects:**
- Users cannot increase their quotas
- Quotas are tier-based and immutable

#### feature_access_logs
**Purpose:** Audit trail of feature access attempts
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own access logs
- ✓ INSERT: Users log access attempts
- ✓ UPDATE: Users update access records
- ✓ DELETE: Users delete own logs
- ✓ Service: System logs all attempts

**RLS Protects:**
- Access attempts are logged per user
- Users can review their own access history

### Subscription Tables

#### subscription_billing
**Purpose:** Billing cycle management
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own invoices
- ✓ INSERT/UPDATE: Service role only (payment system)

**RLS Protects:**
- Users cannot modify invoices
- Billing data is managed by payment system
- Financial records are protected

#### payment_methods
**Purpose:** Stored payment information
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own methods
- ✓ INSERT: Users add payment methods
- ✓ UPDATE: Service role only
- ✓ DELETE: Users delete own methods

**RLS Protects:**
- Payment data remains private
- Users cannot modify stored tokens
- Stripe integration handles sensitive data

#### subscription_events
**Purpose:** Subscription audit trail
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own events
- ✓ INSERT/UPDATE: Service role only (webhook processor)

**RLS Protects:**
- Subscription changes are immutable
- Complete audit trail for compliance
- Users cannot fabricate subscription changes

#### trial_configurations
**Purpose:** Trial period settings
**Owner Field:** None - Global configuration
**Policies:**
- ✓ SELECT: Anyone can view
- ✓ INSERT/UPDATE/DELETE: Service role only

**RLS Protects:**
- Trial terms cannot be modified by users
- Configuration remains consistent

#### subscription_coupons
**Purpose:** Discount code management
**Owner Field:** None - Global configuration
**Policies:**
- ✓ SELECT: Public view for valid coupons
- ✓ INSERT/UPDATE/DELETE: Service role only

**RLS Protects:**
- Coupon details are read-only to users
- Discount amounts are immutable

### Device Sync Tables

#### device_capabilities
**Purpose:** Device-specific sync capabilities
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own capabilities
- ✓ INSERT: Users register capabilities
- ✓ UPDATE: Users and service update
- ✓ Service: Full management

**RLS Protects:**
- Device specs remain private
- Sync optimization is per-device

#### sync_deduplication_cache
**Purpose:** Prevent duplicate syncs
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own cache
- ✓ INSERT: Users cache data
- ✓ UPDATE: Users and service update cache
- ✓ DELETE: Users clear cache
- ✓ Service: Manage cache

**RLS Protects:**
- Cache remains private per user
- Deduplication data is secure

#### device_bandwidth_stats
**Purpose:** Bandwidth usage tracking
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own stats
- ✓ INSERT: Users log bandwidth
- ✓ UPDATE: Users and service update stats
- ✓ Service: Analytics system

**RLS Protects:**
- Bandwidth data remains private
- Usage patterns are not visible to others

#### sync_performance_metrics
**Purpose:** Sync performance analysis
**Owner Field:** `user_id`
**Policies:**
- ✓ SELECT: Users view own metrics
- ✓ INSERT: Users log metrics
- ✓ Service: Analytics system

**RLS Protects:**
- Performance data remains private
- System can track sync efficiency

## Service Role Policies

Service role policies allow backend operations for:

1. **Automated Sync Services** - Update sync status, batch history
2. **Payment Processing** - Create invoices, subscription events
3. **Analytics** - Aggregate usage metrics
4. **Scheduled Cleanup** - Archive old records

Service role is used only in Edge Functions and backend services:

```typescript
// In backend/service context
const { data } = await supabase.service_role
  .from('subscription_billing')
  .insert({
    user_id: userId,
    amount_due: amount,
    status: 'pending',
  });
```

## Common Patterns

### User Reading Own Data

```typescript
// Users can only see their own data
const { data, error } = await supabase
  .from('sync_conflicts')
  .select('*')
  .eq('user_id', userId); // Optional - RLS enforces this

// RLS will return only rows where auth.uid() = user_id
```

### User Creating Data

```typescript
// Users can create data for themselves
const { data, error } = await supabase
  .from('device_sync_status')
  .insert({
    user_id: userId, // Required - RLS validates this
    device_id: deviceId,
    device_name: 'My iPhone',
  });

// RLS will reject if user_id != auth.uid()
```

### User Updating Own Data

```typescript
// Users can update their own data
const { data, error } = await supabase
  .from('device_sync_status')
  .update({
    last_sync_at: new Date().toISOString(),
  })
  .eq('user_id', userId)
  .eq('device_id', deviceId);

// RLS filters to user_id = auth.uid()
// RLS validates new data also belongs to user
```

### User Deleting Data

```typescript
// Users can delete their own records
const { error } = await supabase
  .from('sync_deduplication_cache')
  .delete()
  .eq('user_id', userId)
  .eq('entity_id', entityId);

// RLS enforces user_id = auth.uid()
```

### Service Role System Operations

```typescript
// In backend service (with service_role key)
const { data } = await supabase.service_role
  .from('subscription_events')
  .insert({
    user_id: userId,
    event_type: 'payment_succeeded',
    metadata: { amount: 999 },
  });

// Service role bypasses RLS for automated operations
```

## Testing RLS Security

### User Isolation Test

```typescript
// Test: User A cannot see User B's data
const userAClient = createClient(url, userAToken);
const userBClient = createClient(url, userBToken);

// Create data as User A
await userAClient
  .from('sync_conflicts')
  .insert({ user_id: userAId, entity_type: 'tasks' });

// Try to read as User B
const { data } = await userBClient
  .from('sync_conflicts')
  .select('*');

// Should return empty - RLS prevents cross-user access
console.assert(data.length === 0, 'RLS isolation failed');
```

### Quota Protection Test

```typescript
// Test: User cannot increase their quota
const { data: quota } = await userClient
  .from('usage_quotas')
  .select('*')
  .eq('subscription_tier', 'free')
  .single();

// Try to update quota
const { data: updated } = await userClient
  .from('usage_quotas')
  .update({ quota_limit: 10000 })
  .eq('id', quota.id);

// Should fail - RLS prevents user updates to global config
console.assert(!updated, 'RLS quota protection failed');
```

### Ownership Validation Test

```typescript
// Test: Cannot create data for another user
const { data } = await userAClient
  .from('feature_access_logs')
  .insert({
    user_id: userBId, // Trying to create for User B
    feature_key: 'strictFocusMode',
    access_granted: true,
  });

// Should fail - RLS validates user_id = auth.uid()
console.assert(!data, 'RLS ownership validation failed');
```

## Debugging RLS Issues

### Check What User Sees

```typescript
// Query what current user can access
const { data } = await supabase
  .from('sync_conflicts')
  .select('*');

// If empty, either:
// 1. User has no data in table
// 2. RLS is blocking access
// 3. User is not authenticated
```

### Verify RLS Is Enabled

```sql
-- Check if RLS is enabled on table
SELECT tablename, rowsecurity
FROM pg_tables
WHERE tablename = 'sync_conflicts';
-- Should show rowsecurity = true
```

### View All Policies

```sql
-- List all policies on table
SELECT policyname, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'sync_conflicts';
```

### Test Policy Directly

```sql
-- Test RLS policy evaluation
EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM sync_conflicts
WHERE auth.uid() = user_id;
```

## Performance Considerations

### Index Strategy for RLS

```sql
-- Always index the owner column
CREATE INDEX sync_conflicts_user_id_idx ON sync_conflicts(user_id);

-- Composite indexes for common queries
CREATE INDEX sync_conflicts_user_created_idx
  ON sync_conflicts(user_id, created_at DESC);

-- Selective indexes for filtered queries
CREATE INDEX sync_conflicts_unresolved_idx
  ON sync_conflicts(user_id, resolved_at)
  WHERE resolved_at IS NULL;
```

### RLS Performance Impact

- Minimal overhead on simple ownership checks
- Filter pushdown reduces rows processed
- Indexes compensate for USING clause evaluation

### Optimization Tips

1. Use indexes on owner columns
2. Keep USING clauses simple
3. Avoid complex subqueries in policies
4. Batch operations to reduce policy evaluations
5. Use appropriate column types for ownership (UUID not text)

## Common Mistakes to Avoid

### ❌ Using current_user

```sql
-- WRONG: current_user is username, not UUID
WHERE current_user = user_id
```

### ✓ Using auth.uid()

```sql
-- CORRECT: auth.uid() returns user UUID
WHERE auth.uid() = user_id
```

### ❌ Missing ownership validation

```sql
-- WRONG: Anyone can insert
CREATE POLICY "Insert data"
  ON my_table FOR INSERT
  TO authenticated
  WITH CHECK (true);
```

### ✓ Ownership check

```sql
-- CORRECT: Validate user_id
CREATE POLICY "Insert own data"
  ON my_table FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
```

### ❌ Leaking data through SELECT

```sql
-- WRONG: SELECT shows all data
CREATE POLICY "View data"
  ON my_table FOR SELECT
  TO authenticated
  USING (true);
```

### ✓ Restrict SELECT

```sql
-- CORRECT: Filter by user
CREATE POLICY "View own data"
  ON my_table FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
```

## RLS Policy Summary

### Total Policies: 80+

**By Type:**
- User Policies (SELECT/INSERT/UPDATE/DELETE): 50
- Service Role Policies (INSERT/UPDATE/DELETE): 25
- Public Policies (SELECT): 5

**By Category:**
- Sync Tracking: 12 policies
- Feature Usage: 18 policies
- Subscription: 22 policies
- Device Sync: 20 policies
- Configuration: 8 policies

### Security Checklist

- ✓ All tables have RLS enabled
- ✓ SELECT policies restrict to user_id = auth.uid()
- ✓ INSERT policies validate user ownership
- ✓ UPDATE policies use both USING and WITH CHECK
- ✓ DELETE policies validate ownership
- ✓ Service role has elevated permissions
- ✓ Public tables are read-only
- ✓ No unrestricted access (no USING (true))
- ✓ All owner fields are indexed
- ✓ Critical data has audit trails

## Maintenance

### Regular Audits

```sql
-- Monthly: Check all policies exist
SELECT tablename, COUNT(*) as policy_count
FROM pg_policies
GROUP BY tablename
ORDER BY policy_count;

-- Check for overly permissive policies
SELECT tablename, policyname, qual
FROM pg_policies
WHERE qual = 'true' OR qual IS NULL;
```

### Policy Updates

When modifying RLS:
1. Test policy in development environment
2. Use transactions for consistency
3. Verify no user data is exposed
4. Monitor performance impact
5. Document changes

### Backup Strategy

```sql
-- Export all policies
SELECT *
INTO OUTFILE '/backup/policies.sql'
FROM pg_policies
WHERE schemaname = 'public';
```

