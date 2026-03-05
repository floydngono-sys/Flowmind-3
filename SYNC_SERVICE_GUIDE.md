# Complete SyncService Implementation Guide

This guide explains how the comprehensive multi-device sync system works, including offline support, conflict resolution, delta sync, and real-time updates.

## Overview

The sync system provides:
- **Multi-Device Sync**: Seamlessly sync data across devices
- **Offline-First**: Works offline with automatic sync when online
- **Conflict Resolution**: Intelligent conflict detection and merging
- **Real-Time Updates**: Live updates from other devices via Supabase subscriptions
- **Delta Sync**: Only transfer changed data
- **Bandwidth Optimization**: Compression and efficient data transfer
- **Comprehensive Analytics**: Track sync performance and conflicts

## Architecture

### Core Services

1. **SyncService** (`services/SyncService.ts`)
   - Main orchestrator for all sync operations
   - Manages offline queue processing
   - Coordinates conflict resolution
   - Tracks sync statistics

2. **CloudSyncService** (`services/CloudSyncService.ts`)
   - Device management and registration
   - Sync queue management with retry logic
   - Sync metrics and performance tracking
   - Device status tracking

3. **ConflictResolutionService** (`services/ConflictResolutionService.ts`)
   - Detects conflicts between local and remote data
   - Applies smart merge strategies
   - Entity-specific conflict resolution (tasks, sessions, goals, settings)
   - Conflict history tracking

4. **DeltaSyncService** (`services/DeltaSyncService.ts`)
   - Tracks entity versions
   - Computes data deltas
   - Payload compression
   - Bandwidth optimization

5. **RealtimeSyncBridge** (`services/RealtimeSyncBridge.ts`)
   - Supabase real-time subscriptions
   - Change buffering and batching
   - Cross-device change notifications

## Data Flow

### Sync Cycle

```
1. User makes change (offline or online)
   ↓
2. Change queued to offline_queue table
   ↓
3. If online:
   - Apply to local DB
   - Log to sync_logs table
   - Real-time broadcast to other devices
   ↓
4. On periodic sync (or online event):
   - Process offline_queue items
   - Apply remote changes from sync_logs
   - Detect and resolve conflicts
   - Update sync_state table
   ↓
5. Track metrics in sync_logs and device metrics
```

## Usage Examples

### Basic Initialization

```tsx
import { syncService } from './services/SyncService';
import { useAuth } from './contexts/AuthContext';

function App() {
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      // Initialize sync service
      syncService.initialize(user.id);

      // Start periodic sync every 30 seconds
      syncService.startPeriodicSync(30000);

      return () => {
        syncService.stopPeriodicSync();
      };
    }
  }, [user]);

  return <YourApp />;
}
```

### Monitor Sync Status

```tsx
import { useSyncStatus } from './hooks/useSyncStatus';

function SyncIndicator() {
  const {
    isOnline,
    isSyncing,
    lastSyncedAt,
    pendingCount,
    stats,
    triggerSync,
  } = useSyncStatus();

  return (
    <div className="flex items-center gap-2">
      <div className={`h-2 w-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-red-500'}`} />
      <span className="text-sm">
        {isOnline ? 'Online' : 'Offline'}
        {isSyncing && ' (Syncing...)'}
        {pendingCount > 0 && ` (${pendingCount} pending)`}
      </span>
      <button
        onClick={triggerSync}
        disabled={isSyncing}
        className="text-xs px-2 py-1 bg-blue-600 text-white rounded"
      >
        Sync Now
      </button>
      {lastSyncedAt && (
        <span className="text-xs text-gray-600">
          Last sync: {lastSyncedAt.toLocaleTimeString()}
        </span>
      )}
    </div>
  );
}
```

### Queue Offline Changes

```tsx
import { syncService } from './services/SyncService';

async function updateTask(taskId: string, title: string) {
  // Queue the change for sync
  await syncService.queueOfflineChange({
    entity_type: 'task',
    entity_id: taskId,
    action: 'update',
    payload: { title, updated_at: new Date().toISOString() },
    device_id: syncService.getDeviceId(),
  });

  // Optimistically update local UI
  setLocalTask({ ...task, title });
}
```

### Listen to Entity Changes

```tsx
import { useEffect } from 'react';
import { syncService } from './services/SyncService';

function TaskList() {
  useEffect(() => {
    // Listen for task changes from other devices
    const unsubscribe = syncService.onEntityChange('task', (change) => {
      if (change.eventType === 'UPDATE') {
        updateLocalTask(change.record);
      } else if (change.eventType === 'DELETE') {
        removeLocalTask(change.record.id);
      }
    });

    return unsubscribe;
  }, []);

  // Component code...
}
```

### Manual Sync Trigger

```tsx
import { syncService } from './services/SyncService';

async function forceSyncNow() {
  const stats = await syncService.syncUpcoming();

  console.log('Sync completed:');
  console.log(`- Synced: ${stats.synced}`);
  console.log(`- Failed: ${stats.failed}`);
  console.log(`- Conflicts: ${stats.conflicts}`);
  console.log(`- Duration: ${stats.duration}ms`);
  console.log(`- Bytes: ${stats.bytesTransferred}`);
}
```

## Conflict Resolution Strategies

### Task Conflicts (field_merge)
- **Completed status**: Remote value wins if newer
- **Duration estimates**: Remote wins if larger
- **Content fields**: Remote wins if newer timestamp
- **Tags**: Merged (union of both sets)

### Session Conflicts (last_write_wins)
- Winner is determined by most recent timestamp
- All fields replaced by winner's version

### Settings Conflicts (field_merge)
- Arrays merged (union)
- Objects deep merged
- Primitive values merged by timestamp

### Goal State Conflicts (field_merge)
- Pipeline state progress respected (no backwards progression)
- Subtask counts: remote wins if higher
- Session counts: remote wins if higher
- Target date: earliest date wins

## Database Schema

### sync_logs
Tracks all sync operations:
```sql
- id: uuid (primary key)
- user_id: uuid (foreign key to users)
- entity_type: text ('task', 'session', etc.)
- entity_id: uuid
- action: text ('create', 'update', 'delete')
- device_id: text
- data_snapshot: jsonb (entity data at sync time)
- synced_at: timestamptz
- created_at: timestamptz
```

### offline_queue
Queues changes made offline:
```sql
- id: uuid (primary key)
- user_id: uuid
- entity_type: text
- entity_id: uuid
- action: text
- payload: jsonb (change data)
- device_id: text
- synced: boolean
- sync_error: text
- synced_at: timestamptz
- created_at: timestamptz
```

### sync_state (CloudSyncService)
Tracks per-device entity sync state:
```sql
- id: uuid
- user_id: uuid
- device_id: text
- entity_type: text
- entity_id: uuid
- state: text ('synced', 'pending', 'failed')
- version: integer
- conflict_detected: boolean
- conflict_resolution_strategy: text
- error_message: text
- last_sync_attempt: timestamptz
- last_successful_sync: timestamptz
```

### devices
Registered devices:
```sql
- id: uuid
- user_id: uuid
- device_id: text
- device_name: text
- device_type: text ('web', 'ios', 'android')
- platform: text
- last_seen_at: timestamptz
- is_primary: boolean
- sync_preferences: jsonb
```

### sync_history
Audit log of sync events:
```sql
- id: uuid
- user_id: uuid
- device_id: text
- action: text
- entity_type: text
- entity_id: uuid
- details: jsonb
- created_at: timestamptz
```

## Sync Statistics

Track sync performance with `getSyncStatus()`:

```typescript
interface SyncStatus {
  isOnline: boolean;
  lastSyncTime: Date | null;
  syncInProgress: boolean;
  stats: {
    total: number;           // Total items synced
    synced: number;          // Successfully synced
    failed: number;          // Failed items
    conflicts: number;       // Resolved conflicts
    pending: number;         // Pending in queue
    bytesTransferred: number;
    duration: number;        // Last sync duration ms
  }
}
```

## Best Practices

### 1. Initialize on App Load
```tsx
useEffect(() => {
  if (user) {
    syncService.initialize(user.id);
    syncService.startPeriodicSync(30000);
  }
}, [user]);
```

### 2. Handle Offline Gracefully
```tsx
const { isOnline, pendingCount } = useSyncStatus();

if (!isOnline && pendingCount > 0) {
  return <OfflineBanner pendingCount={pendingCount} />;
}
```

### 3. Optimistic Updates
Always update UI optimistically, then queue the change:
```tsx
// 1. Update UI immediately
setLocal State(newValue);

// 2. Queue for sync
await syncService.queueOfflineChange({...});

// 3. On sync error, rollback
.catch(() => setLocalState(oldValue));
```

### 4. Listen for Remote Changes
Update local state when other devices change data:
```tsx
useEffect(() => {
  const unsubscribe = syncService.onEntityChange('task', (change) => {
    if (change.eventType === 'UPDATE') {
      updateLocalData(change.record);
    }
  });
  return unsubscribe;
}, []);
```

### 5. Cleanup on Unmount
Always cleanup realtime subscriptions:
```tsx
useEffect(() => {
  return () => {
    syncService.cleanup();
  };
}, []);
```

## Troubleshooting

### Sync Not Working
1. Check `navigator.onLine` status
2. Verify user is authenticated
3. Check browser console for errors
4. Call `syncService.triggerSync()` manually
5. Check offline_queue for pending items

### Conflicts Not Resolving
1. Check entity type in sync_logs
2. Verify ConflictResolutionService has handler for entity type
3. Check sync_state for conflict_detected flag
4. Review conflict strategy for entity

### Data Not Syncing to Other Devices
1. Verify RealtimeSyncBridge subscription is active
2. Check browser DevTools network tab for real-time messages
3. Verify user_id matches across devices
4. Check RLS policies allow cross-device reads

### High Bandwidth Usage
1. Enable delta sync (already enabled by default)
2. Check if payload compression is working
3. Reduce sync frequency if not critical
4. Monitor `bytesTransferred` in stats

## Performance Tips

1. **Batch updates**: Queue multiple changes, sync together
2. **Use delta sync**: Only changed fields are transferred
3. **Compression**: Payloads > 1KB are compressed
4. **Selective sync**: Only subscribe to needed entities
5. **Adjust sync interval**: Less frequent = less bandwidth

## Real-Time Updates

Real-time changes are handled by RealtimeSyncBridge:

```tsx
// Automatically synced in real-time
- Tasks created/updated/deleted
- Sessions completed
- AI plans generated
- Settings updated
- Tags created/modified
```

Changes from other devices appear within 1-2 seconds on Realtime subscriptions, plus periodic sync.

## API Reference

### SyncService

```typescript
// Initialize sync
await syncService.initialize(userId);

// Queue offline change
await syncService.queueOfflineChange(change);

// Trigger sync
const stats = await syncService.syncUpcoming();

// Listen for changes
const unsubscribe = syncService.onEntityChange('task', callback);

// Periodic sync
syncService.startPeriodicSync(30000);
syncService.stopPeriodicSync();

// Status
const status = await syncService.getSyncStatus();
const isOnline = syncService.isConnected();
const deviceId = syncService.getDeviceId();

// Cleanup
await syncService.cleanup();
```

### useSyncStatus Hook

```typescript
const {
  isOnline,              // Is internet connected
  isSyncing,             // Sync in progress
  lastSyncedAt,          // Last successful sync time
  pendingCount,          // Items in offline queue
  devices,               // List of user's devices
  stats,                 // Sync statistics
  triggerSync,           // Manual sync function
} = useSyncStatus();
```
