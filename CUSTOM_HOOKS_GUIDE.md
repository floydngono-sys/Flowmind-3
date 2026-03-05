# Custom React Hooks Guide: useSyncedState, useFeatureGate, useSubscriptionTier

Comprehensive guide for implementing synced state, feature access control, and subscription management across the application.

## Overview

Three powerful hooks manage critical app functionality:
- **useSyncedState**: Cross-device/tab state synchronization with offline support
- **useFeatureGate**: Feature access control based on subscription tier with caching
- **useSubscriptionTier**: Subscription information and tier management

## useSyncedState Hook

Manages state synchronization across devices and tabs with automatic offline queuing.

### Basic Usage

```typescript
const { state, setState, isSyncing, syncError, isOnline } = useSyncedState(
  initialValue,
  'tasks',           // entity_type
  taskId,            // entity_id
  {
    autoSync: true,
    syncInterval: 30000,
    enableOptimisticUpdate: true,
    cacheKey: 'task_123',
  }
);

// Update state (syncs automatically)
setState(newValue);
setState(prev => ({ ...prev, title: 'Updated' }));

// Check sync status
if (isSyncing) <p>Syncing...</p>
if (syncError) <p>Error: {syncError.message}</p>
if (!isOnline) <p>Offline - changes queued</p>
```

### Options

```typescript
interface UseSyncedStateOptions {
  autoSync?: boolean;              // Enable periodic sync (default: true)
  syncInterval?: number;           // Sync interval in ms (default: 30000)
  onSyncError?: (error) => void;   // Error callback
  onSyncSuccess?: () => void;      // Success callback
  enableOptimisticUpdate?: boolean; // Update UI before sync (default: true)
  cacheKey?: string;               // Cache state to localStorage
  cacheDuration?: number;          // Cache TTL in ms (default: 5min)
}
```

### Return Object

```typescript
{
  state: T;                        // Current state value
  setState: (value) => void;       // Update function (syncs automatically)
  isSyncing: boolean;              // Currently syncing
  syncError: Error | null;         // Last sync error
  lastSyncedAt: Date | null;       // Last successful sync timestamp
  isOnline: boolean;               // Online/offline status
  metadata: {                      // Sync metadata
    pendingChanges: number;
    conflictCount: number;
    lastAttemptedSync: Date | null;
    syncStrategy: 'optimistic' | 'pessimistic';
  };
  manualSync: () => Promise<void>; // Trigger manual sync
  clearCache: () => void;          // Clear localStorage cache
  getTimeUntilNextSync: () => number; // ms until next auto-sync
}
```

### Advanced Examples

#### Synced Task State

```typescript
function TaskEditor({ taskId }) {
  const { state: task, setState, isSyncing, syncError } = useSyncedState(
    { title: '', description: '', status: 'pending' },
    'tasks',
    taskId,
    {
      cacheKey: `task_${taskId}`,
      onSyncError: (error) => {
        toast.error(`Failed to save: ${error.message}`);
      },
      onSyncSuccess: () => {
        toast.success('Task saved');
      },
    }
  );

  return (
    <form>
      <input
        value={task.title}
        onChange={(e) => setState({ ...task, title: e.target.value })}
        disabled={isSyncing}
      />
      {syncError && <p className="error">{syncError.message}</p>}
    </form>
  );
}
```

#### Offline-First with Conflict Detection

```typescript
function OnlineIndicator() {
  const { isOnline, metadata, manualSync } = useSyncedState(
    {},
    'sync',
    'status',
    { autoSync: true }
  );

  return (
    <div className={isOnline ? 'online' : 'offline'}>
      <span>{isOnline ? 'Online' : 'Offline'}</span>
      {metadata.pendingChanges > 0 && (
        <p>{metadata.pendingChanges} pending changes</p>
      )}
      {metadata.conflictCount > 0 && (
        <button onClick={() => manualSync()}>
          Resolve {metadata.conflictCount} conflict(s)
        </button>
      )}
    </div>
  );
}
```

### Additional Sync Hooks

#### useSyncServiceStatus()

Monitor overall sync service status:

```typescript
const { isOnline, deviceId, lastSyncTime, isSyncing, manualSync } = useSyncServiceStatus();

// Show sync queue status
<p>Queue: {syncQueueLength} items</p>
<button onClick={manualSync}>Force Sync Now</button>
```

#### useOptimisticUpdate<T>()

Optimistic updates with rollback:

```typescript
const { value, setValue, isSaving, error, rollback } = useOptimisticUpdate(
  initialTask,
  async (task) => {
    await updateTaskAPI(task);
  }
);

// Update immediately shows in UI
setValue({ ...value, status: 'completed' });

// Automatically rolls back on error
if (error) <button onClick={rollback}>Undo</button>
```

#### useSyncConflictHandler<T>()

Handle sync conflicts:

```typescript
const { conflicts, unresolvedCount, resolveConflict } = useSyncConflictHandler(
  (local, remote) => {
    // Merge strategy: prefer remote with local description
    return { ...remote, description: local.description };
  }
);

// UI for conflict resolution
{conflicts.map((conflict, i) => (
  <div key={i}>
    <p>Local: {conflict.local.title}</p>
    <p>Remote: {conflict.remote.title}</p>
    <button onClick={() => resolveConflict(i, conflict.remote)}>
      Accept Remote
    </button>
  </div>
))}
```

#### useSyncProgress()

Track sync progress:

```typescript
const { progress, total, completed, failed, isComplete } = useSyncProgress();

return (
  <div>
    <ProgressBar value={progress} max={100} />
    <p>{completed}/{total} synced</p>
    {failed > 0 && <p className="error">{failed} failed</p>}
  </div>
);
```

## useFeatureGate Hook

Control feature access based on subscription tier with intelligent caching.

### Basic Usage

```typescript
const { hasAccess, loading, tier, reason } = useFeatureGate('strictFocusMode');

if (!hasAccess) {
  return <UpgradePrompt reason={reason} requiredTier={requiredTier} />;
}

return <StrictFocusMode />;
```

### Options

```typescript
interface UseFeatureGateOptions {
  cacheDuration?: number;                    // Cache TTL in ms (default: 5min)
  onAccessDenied?: (details) => void;       // Callback when access denied
  enableCaching?: boolean;                   // Enable caching (default: true)
}

const { hasAccess } = useFeatureGate('feature', {
  cacheDuration: 60000,  // 1 minute
  onAccessDenied: (details) => {
    analytics.track('feature_denied', details);
  },
  enableCaching: true,
});
```

### Return Object

```typescript
{
  hasAccess: boolean;              // User has access to feature
  loading: boolean;                // Still checking access
  tier: SubscriptionTier;          // User's subscription tier
  reason: string;                  // Why access was denied/allowed
  requiredTier?: SubscriptionTier; // Tier needed for access
  remaining?: number;              // Remaining uses (rate-limited features)
  resetAt?: Date;                  // When limit resets
  refresh: () => Promise<void>;    // Refetch access status
  clearCache: () => void;          // Clear cached access check
}
```

### Advanced Examples

#### Feature Gating with Lock Screen

```typescript
function StrictFocusFeature() {
  const { hasAccess, loading, reason, requiredTier } = useFeatureGate(
    'strictFocusMode'
  );

  if (loading) return <Skeleton />;

  if (!hasAccess) {
    return (
      <FeatureLocked
        feature="Strict Focus Mode"
        reason={reason}
        requiredTier={requiredTier}
      />
    );
  }

  return <StrictFocusModeUI />;
}
```

#### Rate-Limited Features

```typescript
function AIAssistant() {
  const { canUse, remaining, resetAt, percentage } = useRateLimitedFeature(
    'aiPlansPerDay',
    5  // User gets 5 plans per day
  );

  if (!canUse) {
    return (
      <div>
        <p>Daily limit reached</p>
        <p>Resets {resetAt?.toLocaleString()}</p>
      </div>
    );
  }

  return (
    <>
      <PlanGenerator />
      <p>Plans remaining: {remaining}/5</p>
      <ProgressBar value={percentage} />
    </>
  );
}
```

#### Feature Comparison Table

```typescript
function PricingComparison() {
  const { features, loading } = useUserFeatures();

  return (
    <table>
      {features.map(feature => (
        <tr key={feature.name}>
          <td>{feature.name}</td>
          <td>{feature.hasAccess ? '✓' : '✗'}</td>
          <td>{feature.requiredTier}</td>
        </tr>
      ))}
    </table>
  );
}
```

### Additional Feature Gate Hooks

#### useRequiredFeature()

Simple feature requirement check:

```typescript
const { hasAccess, shouldShow, fallback } = useRequiredFeature(
  'teamFeatures',
  <TeamUpgradePrompt />
);

return shouldShow ? <TeamPanel /> : fallback;
```

#### useFeatureLocked()

Lock UI elements:

```typescript
function AnalyticsTab() {
  const { isLocked, reason } = useFeatureLocked('advancedAnalytics');

  return (
    <div className={isLocked ? 'locked' : ''}>
      <Analytics />
      {isLocked && <LockedOverlay reason={reason} />}
    </div>
  );
}
```

#### useFeatureWarning()

Warn when approaching rate limits:

```typescript
function GenerateButton() {
  const { shouldWarn, remaining, usage } = useFeatureWarning(
    'aiPlansPerDay',
    0.8  // Warn at 80% usage
  );

  return (
    <>
      <button>Generate Plan</button>
      {shouldWarn && (
        <Alert>
          You're approaching your daily limit ({remaining} remaining)
        </Alert>
      )}
      <UsageBar value={usage * 100} />
    </>
  );
}
```

## useSubscriptionTier Hook

Access comprehensive subscription information.

### Basic Usage

```typescript
const { tier, isPro, status, daysUntilExpiry, loading } = useSubscriptionTier();

if (loading) return <Skeleton />;

return (
  <div>
    <p>Current Tier: {tier}</p>
    <p>Status: {status}</p>
    {daysUntilExpiry && <p>Expires in {daysUntilExpiry} days</p>}
  </div>
);
```

### Return Object

```typescript
{
  tier: SubscriptionTier;          // 'free' | 'pro' | 'team' | 'enterprise'
  isPro: boolean;                  // Shorthand for pro+ tiers
  status: SubscriptionStatus;      // 'active' | 'trialing' | 'cancelled' | 'expired'
  trialEndsAt: Date | null;        // When trial ends
  currentPeriodEnd: Date | null;   // Billing cycle end date
  daysUntilExpiry: number | null;  // Days until period ends
  loading: boolean;                // Still loading
  error: Error | null;             // Load error
}
```

### Advanced Examples

#### Trial Countdown

```typescript
function TrialBanner() {
  const { isTrialing, daysRemaining, urgentWarning } = useTrialStatus();

  if (!isTrialing) return null;

  return (
    <Banner className={urgentWarning ? 'urgent' : ''}>
      <p>
        Trial {urgentWarning ? 'ending' : 'active'}: {daysRemaining} days left
      </p>
      {urgentWarning && <button>Upgrade Now</button>}
    </Banner>
  );
}
```

#### Subscription Status Display

```typescript
function SubscriptionStatus() {
  const { isActive, isCancelled, isPastDue, daysUntilExpiry } = useSubscriptionStatus();

  return (
    <Card>
      <p className={isActive ? 'success' : 'warning'}>
        {isActive ? '✓ Active Subscription' : '⚠ Action Required'}
      </p>
      {isPastDue && <p>Payment processing...</p>}
      {isCancelled && <button>Reactivate</button>}
      {isActive && <p>Renews in {daysUntilExpiry} days</p>}
    </Card>
  );
}
```

#### Upgrade UI

```typescript
function UpgradeSection() {
  const { canUpgrade, nextTier, availableUpgrades } = useCanUpgradeTier();

  if (!canUpgrade) {
    return <p>You're on the highest tier</p>;
  }

  return (
    <div>
      <p>Upgrade to {nextTier} for more features</p>
      <Select>
        {availableUpgrades.map(tier => (
          <option key={tier} value={tier}>
            Upgrade to {tier}
          </option>
        ))}
      </Select>
    </div>
  );
}
```

#### Feature Limits Comparison

```typescript
function FeatureLimits() {
  const { limits, loading } = useFeatureLimits('pro');

  if (loading) return <Skeleton />;

  return (
    <table>
      {limits.map(({ feature, limit }) => (
        <tr key={feature}>
          <td>{feature}</td>
          <td>{limit}</td>
        </tr>
      ))}
    </table>
  );
}
```

### Additional Subscription Hooks

#### useTrialStatus()

Track trial period:

```typescript
const { isTrialing, daysRemaining, urgentWarning } = useTrialStatus();

// isTrialing: boolean
// daysRemaining: number | null
// urgentWarning: boolean (true if <= 3 days)
```

#### useSubscriptionStatus()

Monitor subscription state:

```typescript
const { isActive, isPastDue, isCancelled, isExpired } = useSubscriptionStatus();

// Check specific statuses and show appropriate UI
```

#### useCanUpgradeTier()

Plan upgrade path:

```typescript
const { canUpgrade, nextTier, availableUpgrades } = useCanUpgradeTier();

// Show upgrade options
```

#### useFeatureLimits()

Get feature limits for tier:

```typescript
const { limits } = useFeatureLimits('pro');
// limits: { feature: string; limit: number }[]
```

#### useSubscriptionComparison()

Compare subscription plans:

```typescript
const { plans } = useSubscriptionComparison(['free', 'pro', 'team']);

// Render comparison table
```

## Integration Patterns

### Complete Feature Implementation

```typescript
function TaskAnalytics() {
  // Check feature access
  const { hasAccess, requiredTier } = useFeatureGate('advancedAnalytics');

  // Check trial status
  const { isTrialing, daysRemaining } = useTrialStatus();

  // Sync analytics data
  const { state: analytics, isSyncing } = useSyncedState(
    defaultAnalytics,
    'analytics',
    'user-summary'
  );

  if (!hasAccess) {
    return (
      <UpgradePrompt
        feature="Advanced Analytics"
        requiredTier={requiredTier}
        trialEnding={isTrialing && daysRemaining! <= 3}
      />
    );
  }

  return (
    <>
      {isTrialing && <TrialBanner days={daysRemaining} />}
      <AnalyticsBoard data={analytics} loading={isSyncing} />
    </>
  );
}
```

### Multi-Device Sync with Feature Gates

```typescript
function SyncedTaskList() {
  // Sync tasks across devices
  const { state: tasks, setState, isOnline, metadata } = useSyncedState(
    [],
    'tasks',
    'all',
    {
      cacheKey: 'tasks',
      onSyncSuccess: () => toast.success('Tasks synced'),
    }
  );

  // Check if priority ranking available
  const { hasAccess: canRank } = useFeatureGate('priorityRanking');

  return (
    <div>
      {!isOnline && <OfflineBanner pendingChanges={metadata.pendingChanges} />}
      <TaskList
        tasks={canRank ? rankTasks(tasks) : tasks}
        onUpdate={setState}
        syncing={isSyncing}
      />
    </div>
  );
}
```

### Subscription Upsell Flow

```typescript
function UpgradeFlow() {
  const { tier, daysUntilExpiry } = useSubscriptionTier();
  const { nextTier, canUpgrade } = useCanUpgradeTier();
  const { plans } = useSubscriptionComparison();

  if (!canUpgrade) return null;

  const nextPlan = plans.find(p => p.tier === nextTier);

  return (
    <UpgradeCard>
      <h2>Ready to upgrade?</h2>
      <p>Get {nextTier} features for ${nextPlan?.priceMonthly}/month</p>
      <FeatureComparison from={tier} to={nextTier} />
      <button>Upgrade to {nextTier}</button>
    </UpgradeCard>
  );
}
```

## Performance Optimization

### Caching Strategy

```typescript
// Feature access is cached for 5 minutes by default
const { hasAccess, refresh } = useFeatureGate('feature', {
  cacheDuration: 5 * 60 * 1000,
});

// Manually refresh after subscription change
useEffect(() => {
  refresh();
}, [userUpgraded]);
```

### Avoid Redundant Checks

```typescript
// ❌ BAD: Multiple checks in same component
const { hasAccess: hasA } = useFeatureGate('featureA');
const { hasAccess: hasB } = useFeatureGate('featureB');
const { hasAccess: hasC } = useFeatureGate('featureC');

// ✅ GOOD: Combined check
const { features } = useUserFeatures();
const hasA = features.find(f => f.name === 'featureA')?.hasAccess;
const hasB = features.find(f => f.name === 'featureB')?.hasAccess;
const hasC = features.find(f => f.name === 'featureC')?.hasAccess;
```

### Sync Optimization

```typescript
// ❌ BAD: Too frequent syncs
const { state, setState } = useSyncedState(data, 'type', id, {
  syncInterval: 1000,  // Every second
});

// ✅ GOOD: Reasonable interval with manual sync
const { state, setState, manualSync } = useSyncedState(data, 'type', id, {
  syncInterval: 30000,  // Every 30 seconds
});

// Manual sync for critical updates
const handleCriticalUpdate = async () => {
  setState(newValue);
  await manualSync();
};
```

## Testing

### Mock Feature Gates

```typescript
vi.mock('../services/FeatureGateService', () => ({
  featureGateService: {
    hasAccess: vi.fn().mockResolvedValue({ allowed: true }),
  },
}));

test('shows feature when user has access', async () => {
  const { getByText } = render(<FeatureComponent />);
  await waitFor(() => {
    expect(getByText('Feature content')).toBeInTheDocument();
  });
});
```

### Mock Sync Service

```typescript
vi.mock('../services/SyncService', () => ({
  syncService: {
    isConnected: vi.fn().mockReturnValue(true),
    getDeviceId: vi.fn().mockReturnValue('test-device'),
    queueOfflineChange: vi.fn().mockResolvedValue(undefined),
    syncUpcoming: vi.fn().mockResolvedValue({ succeeded: 1, failed: 0 }),
  },
}));
```

## Best Practices

1. **Cache Aggressively**: Default 5-minute cache is appropriate for most features
2. **Handle Offline**: Always provide offline fallback for synced state
3. **Optimize Re-renders**: Use callbacks to prevent unnecessary hook calls
4. **Clear on Auth Changes**: Clear caches when user logs out/switches accounts
5. **Retry Logic**: Manual sync button for failed operations
6. **User Feedback**: Always show sync status to users with poor connections
7. **Error Boundaries**: Wrap feature-gated components with error boundaries
8. **Trial Warnings**: Show urgency when trial days < 3
9. **Conflict Resolution**: Implement clear UI for sync conflicts
10. **Batch Operations**: Use sync progress hook for bulk operations

## Troubleshooting

### Stale Feature Access

```typescript
// After user upgrades, refresh access check
const { refresh } = useFeatureGate('feature');

useEffect(() => {
  const handleUpgrade = () => refresh();
  window.addEventListener('upgrade', handleUpgrade);
  return () => window.removeEventListener('upgrade', handleUpgrade);
}, [refresh]);
```

### Sync Not Working

```typescript
// Check sync status
const { isOnline, manualSync } = useSyncedState(...);

if (!isOnline) {
  // Will be queued offline
  setState(newValue);
} else {
  // Trigger manual sync if auto-sync fails
  setState(newValue);
  await manualSync();
}
```

### Feature Cache Not Updating

```typescript
// Clear cache and refresh
const { clearCache, refresh } = useFeatureGate('feature');

const handleForceRefresh = async () => {
  clearCache();
  await refresh();
};
```
