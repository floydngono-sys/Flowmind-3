import { useCallback, useEffect, useState, useRef } from 'react';
import { syncService } from '../services/SyncService';
import type { SyncEntity, SyncChangeType } from '../services/SyncService';

interface UseSyncedStateOptions {
  autoSync?: boolean;
  syncInterval?: number;
  onSyncError?: (error: Error) => void;
  onSyncSuccess?: () => void;
  enableOptimisticUpdate?: boolean;
  cacheKey?: string;
  cacheDuration?: number;
}

interface SyncMetadata {
  pendingChanges: number;
  conflictCount: number;
  lastAttemptedSync: Date | null;
  syncStrategy: 'optimistic' | 'pessimistic';
}

export function useSyncedState<T>(
  initialValue: T,
  entity_type: SyncEntity,
  entity_id: string | undefined,
  options: UseSyncedStateOptions = {}
) {
  const [state, setState] = useState<T>(initialValue);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<Error | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [metadata, setMetadata] = useState<SyncMetadata>({
    pendingChanges: 0,
    conflictCount: 0,
    lastAttemptedSync: null,
    syncStrategy: 'optimistic',
  });
  const [isOnline, setIsOnline] = useState(syncService.isConnected());
  const pendingChangesRef = useRef(0);

  const {
    autoSync = true,
    syncInterval = 30000,
    onSyncError,
    onSyncSuccess,
    enableOptimisticUpdate = true,
    cacheKey,
    cacheDuration = 5 * 60 * 1000,
  } = options;

  const syncState = useCallback(
    async (newState: T, action: SyncChangeType = 'update') => {
      const isOnlineNow = syncService.isConnected();

      if (enableOptimisticUpdate) {
        setState(newState);
      }

      pendingChangesRef.current++;
      setMetadata(prev => ({
        ...prev,
        pendingChanges: pendingChangesRef.current,
        lastAttemptedSync: new Date(),
      }));

      if (!isOnlineNow) {
        await syncService.queueOfflineChange({
          entity_type,
          entity_id: entity_id,
          action,
          payload: newState as Record<string, unknown>,
          device_id: syncService.getDeviceId(),
        });

        if (cacheKey) {
          try {
            localStorage.setItem(`sync_cache_${cacheKey}`, JSON.stringify(newState));
          } catch (e) {
            console.warn('Failed to cache state:', e);
          }
        }

        return;
      }

      setIsSyncing(true);
      setSyncError(null);

      try {
        await syncService.queueOfflineChange({
          entity_type,
          entity_id,
          action,
          payload: newState as Record<string, unknown>,
          device_id: syncService.getDeviceId(),
        });

        const result = await syncService.syncUpcoming();

        if (result.failed > 0) {
          throw new Error(`Failed to sync ${result.failed} changes`);
        }

        pendingChangesRef.current = 0;
        setLastSyncedAt(new Date());

        if (onSyncSuccess) {
          onSyncSuccess();
        }

        if (cacheKey) {
          try {
            localStorage.setItem(`sync_cache_${cacheKey}`, JSON.stringify(newState));
            localStorage.setItem(`sync_cache_time_${cacheKey}`, new Date().toISOString());
          } catch (e) {
            console.warn('Failed to cache state:', e);
          }
        }
      } catch (error) {
        const err = error instanceof Error ? error : new Error('Unknown sync error');
        setSyncError(err);
        setMetadata(prev => ({
          ...prev,
          conflictCount: prev.conflictCount + 1,
        }));

        if (onSyncError) {
          onSyncError(err);
        }

        console.error('Sync error:', err);
      } finally {
        setIsSyncing(false);
        setMetadata(prev => ({
          ...prev,
          pendingChanges: pendingChangesRef.current,
        }));
      }
    },
    [entity_type, entity_id, onSyncError, onSyncSuccess, enableOptimisticUpdate, cacheKey]
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!autoSync || !isOnline) return;

    const interval = setInterval(() => {
      syncService.syncUpcoming().catch(error => {
        console.error('Periodic sync error:', error);
      });
    }, syncInterval);

    return () => clearInterval(interval);
  }, [autoSync, syncInterval, isOnline]);

  useEffect(() => {
    if (cacheKey && lastSyncedAt) {
      try {
        const cached = localStorage.getItem(`sync_cache_${cacheKey}`);
        const cacheTime = localStorage.getItem(`sync_cache_time_${cacheKey}`);

        if (cached && cacheTime) {
          const age = new Date().getTime() - new Date(cacheTime).getTime();
          if (age > cacheDuration) {
            localStorage.removeItem(`sync_cache_${cacheKey}`);
            localStorage.removeItem(`sync_cache_time_${cacheKey}`);
          }
        }
      } catch (e) {
        console.warn('Failed to manage cache:', e);
      }
    }
  }, [cacheKey, cacheDuration, lastSyncedAt]);

  const handleStateChange = useCallback(
    (newValue: T | ((prev: T) => T)) => {
      const value = typeof newValue === 'function' ? (newValue as (prev: T) => T)(state) : newValue;
      syncState(value, 'update');
    },
    [state, syncState]
  );

  const manualSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      const result = await syncService.syncUpcoming();
      if (result.failed === 0) {
        setLastSyncedAt(new Date());
        if (onSyncSuccess) onSyncSuccess();
      }
    } catch (error) {
      const err = error instanceof Error ? error : new Error('Manual sync failed');
      setSyncError(err);
      if (onSyncError) onSyncError(err);
    } finally {
      setIsSyncing(false);
    }
  }, [onSyncError, onSyncSuccess]);

  const clearCache = useCallback(() => {
    if (cacheKey) {
      try {
        localStorage.removeItem(`sync_cache_${cacheKey}`);
        localStorage.removeItem(`sync_cache_time_${cacheKey}`);
      } catch (e) {
        console.warn('Failed to clear cache:', e);
      }
    }
  }, [cacheKey]);

  const getTimeUntilNextSync = useCallback(() => {
    if (!lastSyncedAt) return syncInterval;
    const elapsed = new Date().getTime() - lastSyncedAt.getTime();
    return Math.max(0, syncInterval - elapsed);
  }, [lastSyncedAt, syncInterval]);

  return {
    state,
    setState: handleStateChange,
    isSyncing,
    syncError,
    lastSyncedAt,
    isOnline,
    metadata,
    manualSync,
    clearCache,
    getTimeUntilNextSync,
  };
}

export function useSyncServiceStatus() {
  const [isOnline, setIsOnline] = useState(syncService.isConnected());
  const [deviceId] = useState(syncService.getDeviceId());
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncQueueLength, setSyncQueueLength] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const manualSync = async () => {
    setIsSyncing(true);
    try {
      const result = await syncService.syncUpcoming();
      setLastSyncTime(new Date());
      setSyncQueueLength(Math.max(0, syncQueueLength - (result.succeeded || 0)));
    } catch (error) {
      console.error('Manual sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  return {
    isOnline,
    deviceId,
    lastSyncTime,
    isSyncing,
    syncQueueLength,
    manualSync,
  };
}

export function useOptimisticUpdate<T>(
  initialValue: T,
  onSave: (value: T) => Promise<void>
) {
  const [value, setValue] = useState(initialValue);
  const [optimisticValue, setOptimisticValue] = useState(initialValue);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const updateOptimistic = useCallback(
    async (newValue: T | ((prev: T) => T)) => {
      const nextValue = typeof newValue === 'function' ? (newValue as (prev: T) => T)(value) : newValue;

      setOptimisticValue(nextValue);
      setIsSaving(true);
      setError(null);

      try {
        await onSave(nextValue);
        setValue(nextValue);
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Save failed');
        setError(error);
        setOptimisticValue(value);
      } finally {
        setIsSaving(false);
      }
    },
    [value, onSave]
  );

  const rollback = useCallback(() => {
    setOptimisticValue(value);
    setError(null);
  }, [value]);

  return {
    value: optimisticValue,
    setValue: updateOptimistic,
    isSaving,
    error,
    rollback,
  };
}

export function useSyncConflictHandler<T>(
  onConflict: (local: T, remote: T) => T
) {
  const [conflicts, setConflicts] = useState<Array<{ local: T; remote: T; resolved: boolean }>>([]);

  const resolveConflict = useCallback(
    (index: number, resolution: T) => {
      setConflicts(prev => {
        const updated = [...prev];
        updated[index] = { ...updated[index], resolved: true };
        return updated;
      });
      return resolution;
    },
    []
  );

  const addConflict = useCallback((local: T, remote: T) => {
    setConflicts(prev => [...prev, { local, remote, resolved: false }]);
  }, []);

  const clearConflicts = useCallback(() => {
    setConflicts([]);
  }, []);

  return {
    conflicts,
    unresolvedCount: conflicts.filter(c => !c.resolved).length,
    resolveConflict,
    addConflict,
    clearConflicts,
  };
}

export function useSyncProgress() {
  const [total, setTotal] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [failed, setFailed] = useState(0);

  const progress = total > 0 ? (completed / total) * 100 : 0;
  const remaining = total - completed - failed;

  const reset = useCallback(() => {
    setTotal(0);
    setCompleted(0);
    setFailed(0);
  }, []);

  const update = useCallback((total: number, completed: number, failed: number) => {
    setTotal(total);
    setCompleted(completed);
    setFailed(failed);
  }, []);

  return {
    progress,
    total,
    completed,
    failed,
    remaining,
    isComplete: remaining === 0 && total > 0,
    reset,
    update,
  };
}
