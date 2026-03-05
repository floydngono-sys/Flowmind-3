import { useState, useCallback } from 'react';
import { cloudSyncService, Device, DeviceMetrics } from '../services/CloudSyncService';
import { useAuth } from '../contexts/AuthContext';

export function useDeviceSync(options?: {
  autoSync?: boolean;
  syncInterval?: number;
}) {
  const { user } = useAuth();
  const [devices, setDevices] = useState<Device[]>([]);
  const [primaryDevice, setPrimaryDevice] = useState<Device | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDevices = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const activeDevices = await cloudSyncService.getActiveDevices(user.id);
      setDevices(activeDevices);

      const primary = activeDevices.find((d) => d.is_primary);
      setPrimaryDevice(primary || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load devices');
      console.error('Error loading devices:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const registerDevice = useCallback(
    async (name: string, type: 'web' | 'ios' | 'android') => {
      if (!user) {
        setError('User not authenticated');
        return null;
      }

      setLoading(true);
      setError(null);

      try {
        const device = await cloudSyncService.initialize(user.id, name, type);
        await loadDevices();
        return device;
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to register device';
        setError(errorMsg);
        console.error('Error registering device:', err);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [user, loadDevices]
  );

  const removeDevice = useCallback(
    async (deviceId: string) => {
      if (!user) {
        setError('User not authenticated');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        await cloudSyncService.unregisterDevice(user.id, deviceId);
        await loadDevices();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to remove device';
        setError(errorMsg);
        console.error('Error removing device:', err);
      } finally {
        setLoading(false);
      }
    },
    [user, loadDevices]
  );

  const setPrimaryDeviceFn = useCallback(
    async (deviceId: string) => {
      if (!user) {
        setError('User not authenticated');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const allDevices = await cloudSyncService.getActiveDevices(user.id);

        for (const device of allDevices) {
          const updates = { is_primary: device.id === deviceId };
          console.log(`Would update device ${device.id}:`, updates);
        }

        const primary = allDevices.find((d) => d.id === deviceId);
        setPrimaryDevice(primary || null);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to set primary device';
        setError(errorMsg);
        console.error('Error setting primary device:', err);
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  const getDeviceMetrics = useCallback(
    async (deviceId: string): Promise<DeviceMetrics | null> => {
      if (!user) {
        setError('User not authenticated');
        return null;
      }

      try {
        const metrics = await cloudSyncService.getDeviceMetrics(deviceId, user.id);
        return metrics;
      } catch (err) {
        console.error('Error getting device metrics:', err);
        return null;
      }
    },
    [user]
  );

  return {
    devices,
    primaryDevice,
    loading,
    error,
    registerDevice,
    removeDevice,
    setPrimaryDevice: setPrimaryDeviceFn,
    getDeviceMetrics,
    loadDevices,
  };
}
