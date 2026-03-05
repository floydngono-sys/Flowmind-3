import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { cloudSyncService, Device } from '../services/CloudSyncService';
import { realtimeSyncBridge } from '../services/RealtimeSyncBridge';

export interface SyncContextType {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: Date | null;
  pendingChanges: number;
  devices: Device[];
  isInitialized: boolean;
  triggerSync: () => Promise<void>;
  toggleAutoSync: (enabled: boolean) => void;
  autoSyncEnabled: boolean;
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [pendingChanges, setPendingChanges] = useState(0);
  const [devices, setDevices] = useState<Device[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (isInitialized) {
        cloudSyncService.setOnlineStatus(true);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      if (isInitialized) {
        cloudSyncService.setOnlineStatus(false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [isInitialized]);

  useEffect(() => {
    if (!user) {
      setIsInitialized(false);
      realtimeSyncBridge.unsubscribeAll();
      return;
    }

    const initializeSync = async () => {
      try {
        await cloudSyncService.initialize(user.id, 'FlowMind Web', 'web');
        await realtimeSyncBridge.subscribe(user.id, 'web');

        const activeDevices = await cloudSyncService.getActiveDevices(user.id);
        setDevices(activeDevices);

        const lastSync = await cloudSyncService.getLastSyncTime();
        setLastSyncedAt(lastSync);

        const pending = await cloudSyncService.getPendingChangeCount();
        setPendingChanges(pending);

        setIsInitialized(true);
      } catch (error) {
        console.error('Error initializing sync:', error);
      }
    };

    initializeSync();
  }, [user]);

  useEffect(() => {
    if (!user || !isInitialized || !autoSyncEnabled) return;

    const updateMetrics = async () => {
      try {
        const pending = await cloudSyncService.getPendingChangeCount();
        setPendingChanges(pending);

        const lastSync = await cloudSyncService.getLastSyncTime();
        setLastSyncedAt(lastSync);

        const activeDevices = await cloudSyncService.getActiveDevices(user.id);
        setDevices(activeDevices);
      } catch (error) {
        console.error('Error updating sync metrics:', error);
      }
    };

    const interval = setInterval(updateMetrics, 30000);

    return () => clearInterval(interval);
  }, [user, isInitialized, autoSyncEnabled]);

  const triggerSync = async () => {
    if (isSyncing || !isOnline) return;

    setIsSyncing(true);
    try {
      await cloudSyncService.processSyncQueue();

      const pending = await cloudSyncService.getPendingChangeCount();
      setPendingChanges(pending);

      const lastSync = await cloudSyncService.getLastSyncTime();
      setLastSyncedAt(lastSync);
    } catch (error) {
      console.error('Error syncing:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleAutoSync = (enabled: boolean) => {
    setAutoSyncEnabled(enabled);

    if (enabled && isOnline && pendingChanges > 0) {
      triggerSync().catch((err) => console.error('Error triggering sync:', err));
    }
  };

  const value: SyncContextType = {
    isOnline,
    isSyncing,
    lastSyncedAt,
    pendingChanges,
    devices,
    isInitialized,
    triggerSync,
    toggleAutoSync,
    autoSyncEnabled,
  };

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync() {
  const context = useContext(SyncContext);

  if (!context) {
    throw new Error('useSync must be used within SyncProvider');
  }

  return context;
}
