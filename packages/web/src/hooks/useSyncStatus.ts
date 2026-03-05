import { useState, useEffect, useCallback } from 'react';
import { cloudSyncService, Device } from '../services/CloudSyncService';
import { syncService } from '../services/SyncService';
import { useAuth } from '../contexts/AuthContext';

interface SyncStats {
  totalSynced: number;
  totalFailed: number;
  conflicts: number;
  bytesTransferred: number;
}

export function useSyncStatus() {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [devices, setDevices] = useState<Device[]>([]);
  const [failedCount, setFailedCount] = useState(0);
  const [stats, setStats] = useState<SyncStats>({
    totalSynced: 0,
    totalFailed: 0,
    conflicts: 0,
    bytesTransferred: 0,
  });

  const updatePendingCount = useCallback(async () => {
    const count = await cloudSyncService.getPendingChangeCount();
    setPendingCount(count);
  }, []);

  const updateLastSyncTime = useCallback(async () => {
    const lastSync = await cloudSyncService.getLastSyncTime();
    setLastSyncedAt(lastSync);
  }, []);

  const updateStats = useCallback(async () => {
    const syncStatus = await syncService.getSyncStatus();
    setStats({
      totalSynced: syncStatus.stats.synced,
      totalFailed: syncStatus.stats.failed,
      conflicts: syncStatus.stats.conflicts,
      bytesTransferred: syncStatus.stats.bytesTransferred,
    });
  }, []);

  const loadDevices = useCallback(async () => {
    if (!user) return;

    const activeDevices = await cloudSyncService.getActiveDevices(user.id);
    setDevices(activeDevices);
  }, [user]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      cloudSyncService.setOnlineStatus(true);
    };

    const handleOffline = () => {
      setIsOnline(false);
      cloudSyncService.setOnlineStatus(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    syncService.initialize(user.id).catch((err) => console.error('Error initializing sync:', err));
    updatePendingCount();
    updateLastSyncTime();
    updateStats();
    loadDevices();

    const interval = setInterval(() => {
      updatePendingCount();
      updateLastSyncTime();
      updateStats();
      loadDevices();
    }, 30000);

    return () => clearInterval(interval);
  }, [user, updatePendingCount, updateLastSyncTime, updateStats, loadDevices]);

  const triggerSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      await cloudSyncService.processSyncQueue();
      const syncStats = await syncService.syncUpcoming();
      setStats({
        totalSynced: syncStats.synced,
        totalFailed: syncStats.failed,
        conflicts: syncStats.conflicts,
        bytesTransferred: syncStats.bytesTransferred,
      });
      await updatePendingCount();
      await updateLastSyncTime();
    } catch (error) {
      console.error('Error triggering sync:', error);
    } finally {
      setIsSyncing(false);
    }
  }, [updatePendingCount, updateLastSyncTime]);

  return {
    isOnline,
    isSyncing,
    lastSyncedAt,
    pendingCount,
    failedCount,
    deviceId: syncService.getDeviceId(),
    devices,
    stats,
    triggerSync,
  };
}
