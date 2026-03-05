import { supabase } from '../lib/supabase';
import { v4 as uuidv4 } from 'crypto';

export type SyncEntity = 'task' | 'session' | 'ai_plan' | 'user_settings' | 'tag' | 'streak' | 'goal_planning_state' | 'preset' | 'ai_chat_message' | 'template';
export type SyncState = 'pending' | 'syncing' | 'synced' | 'failed';
export type ConflictStrategy = 'last_write_wins' | 'field_merge' | 'custom' | 'manual';

export interface Device {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string;
  device_type: 'web' | 'ios' | 'android';
  platform?: 'browser' | 'expo' | 'native' | 'desktop';
  last_seen_at: string;
  is_primary: boolean;
  push_notification_token?: string;
  sync_preferences: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SyncStateRecord {
  id: string;
  user_id: string;
  device_id: string;
  entity_type: SyncEntity;
  entity_id: string;
  state: SyncState;
  version: number;
  conflict_detected: boolean;
  conflict_resolution_strategy?: ConflictStrategy;
  last_sync_attempt?: string;
  last_successful_sync?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

export interface SyncMetrics {
  totalSynced: number;
  averageSyncDuration: number;
  conflictCount: number;
  retryRate: number;
  bandwidthUsed: number;
}

export interface DeviceMetrics {
  device_id: string;
  total_syncs: number;
  successful_syncs: number;
  failed_syncs: number;
  average_duration: number;
  last_sync: string;
  conflict_count: number;
}

class CloudSyncService {
  private currentDeviceId: string | null = null;
  private userId: string | null = null;
  private isOnline = true;
  private syncInterval: NodeJS.Timeout | null = null;
  private offlineQueue: Map<string, unknown> = new Map();

  async initialize(userId: string, deviceName: string, deviceType: 'web' | 'ios' | 'android'): Promise<Device> {
    this.userId = userId;
    this.currentDeviceId = this.generateDeviceId();

    const { data: existingDevice } = await supabase
      .from('devices')
      .select('*')
      .eq('user_id', userId)
      .eq('device_id', this.currentDeviceId)
      .maybeSingle();

    if (existingDevice) {
      await this.updateDeviceLastSeen(existingDevice.id);
      return existingDevice as Device;
    }

    const { data: newDevice, error } = await supabase
      .from('devices')
      .insert({
        user_id: userId,
        device_id: this.currentDeviceId,
        device_name: deviceName,
        device_type: deviceType,
        platform: this.getPlatform(),
        sync_preferences: {
          auto_sync: true,
          sync_interval: 15000,
          compress_payloads: true,
          delta_sync_enabled: true,
        },
      })
      .select()
      .single();

    if (error) {
      console.error('Error registering device:', error);
      throw error;
    }

    await this.recordSyncHistory('device_registered', null, null, {
      device_name: deviceName,
      device_type: deviceType,
    });

    return newDevice as Device;
  }

  async getActiveDevices(userId: string): Promise<Device[]> {
    const { data, error } = await supabase
      .from('devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_seen_at', { ascending: false });

    if (error) {
      console.error('Error fetching devices:', error);
      return [];
    }

    return (data || []) as Device[];
  }

  async getDeviceStatus(deviceId: string, userId: string): Promise<{ status: string; lastSeen: string } | null> {
    const { data } = await supabase
      .from('devices')
      .select('last_seen_at')
      .eq('device_id', deviceId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!data) return null;

    const lastSeen = new Date(data.last_seen_at);
    const now = new Date();
    const diffMinutes = (now.getTime() - lastSeen.getTime()) / (1000 * 60);

    let status = 'offline';
    if (diffMinutes < 5) status = 'active';
    else if (diffMinutes < 30) status = 'idle';

    return { status, lastSeen: data.last_seen_at };
  }

  async queueOfflineChange(
    entityType: SyncEntity,
    entityId: string,
    action: 'create' | 'update' | 'delete',
    payload: unknown,
    priority: number = 5
  ): Promise<void> {
    if (!this.userId || !this.currentDeviceId) {
      console.error('Device not initialized');
      return;
    }

    const queueItem = {
      entity_type: entityType,
      entity_id: entityId,
      action,
      payload,
    };

    const { error } = await supabase.from('device_sync_queue').insert({
      user_id: this.userId,
      device_id: this.currentDeviceId,
      priority,
      payload: queueItem,
      retry_count: 0,
      max_retries: 5,
    });

    if (error) {
      console.error('Error queuing offline change:', error);
    } else {
      this.offlineQueue.set(`${entityType}_${entityId}_${action}`, queueItem);

      if (this.isOnline) {
        await this.processSyncQueue();
      }
    }
  }

  async processSyncQueue(): Promise<void> {
    if (!this.userId || !this.currentDeviceId) {
      console.error('Device not initialized');
      return;
    }

    const { data: queueItems, error } = await supabase
      .from('device_sync_queue')
      .select('*')
      .eq('user_id', this.userId)
      .eq('device_id', this.currentDeviceId)
      .order('priority', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching queue:', error);
      return;
    }

    await this.recordSyncHistory('sync_started', null, null);

    for (const item of queueItems || []) {
      try {
        const payload = item.payload as Record<string, unknown>;
        await this.syncEntity(
          payload.entity_type as SyncEntity,
          payload.entity_id as string,
          payload.action as 'create' | 'update' | 'delete',
          payload.payload
        );

        await supabase.from('device_sync_queue').delete().eq('id', item.id);
      } catch (error) {
        console.error('Error processing queue item:', error);
        item.retry_count = (item.retry_count || 0) + 1;

        if (item.retry_count < item.max_retries) {
          const backoff = Math.pow(2, item.retry_count) * 1000;
          await new Promise((resolve) => setTimeout(resolve, backoff));
        } else {
          await supabase.from('device_sync_queue').delete().eq('id', item.id);
        }
      }
    }

    await this.recordSyncHistory('sync_completed', null, null);
  }

  async syncEntity(
    entityType: SyncEntity,
    entityId: string,
    action: 'create' | 'update' | 'delete',
    payload?: unknown
  ): Promise<void> {
    if (!this.userId || !this.currentDeviceId) {
      console.error('Device not initialized');
      return;
    }

    const startTime = Date.now();

    try {
      const { data: syncState } = await supabase
        .from('sync_state')
        .select('*')
        .eq('user_id', this.userId)
        .eq('entity_type', entityType)
        .eq('entity_id', entityId)
        .maybeSingle();

      const newVersion = (syncState?.version || 0) + 1;

      const { error } = await supabase.from('sync_logs').insert({
        user_id: this.userId,
        entity_type: entityType,
        entity_id: entityId,
        action,
        device_id: this.currentDeviceId,
        sync_duration_ms: Date.now() - startTime,
        data_size_bytes: JSON.stringify(payload || {}).length,
        status: 'synced',
      });

      if (error) {
        console.error('Error logging sync:', error);
      }

      await supabase.from('sync_state').upsert(
        {
          user_id: this.userId,
          device_id: this.currentDeviceId,
          entity_type: entityType,
          entity_id: entityId,
          state: 'synced',
          version: newVersion,
          last_successful_sync: new Date().toISOString(),
        },
        { onConflict: 'user_id,entity_type,entity_id,device_id' }
      );

      await this.recordSyncHistory('sync_completed', entityType, entityId, {
        action,
        version: newVersion,
      });
    } catch (error) {
      console.error(`Error syncing ${entityType} ${entityId}:`, error);

      await supabase.from('sync_state').upsert(
        {
          user_id: this.userId,
          device_id: this.currentDeviceId,
          entity_type: entityType,
          entity_id: entityId,
          state: 'failed',
          error_message: String(error),
          last_sync_attempt: new Date().toISOString(),
        },
        { onConflict: 'user_id,entity_type,entity_id,device_id' }
      );

      await this.recordSyncHistory('sync_failed', entityType, entityId, {
        error: String(error),
      });

      throw error;
    }
  }

  async setSyncMetricsForDevice(deviceId: string, metrics: Record<string, unknown>): Promise<void> {
    if (!this.userId) return;
    try {
      await supabase.from('sync_history').insert({
        user_id: this.userId,
        device_id: deviceId,
        action: 'sync_completed',
        details: metrics,
      });
    } catch (error) {
      console.error('Error setting sync metrics:', error);
    }
  }

  async getDeviceMetrics(deviceId: string, userId: string): Promise<DeviceMetrics | null> {
    try {
      const { data: syncLogs, error: logsError } = await supabase
        .from('sync_logs')
        .select('*')
        .eq('device_id', deviceId)
        .eq('user_id', userId);

      if (logsError) {
        console.error('Error fetching sync logs:', logsError);
        return null;
      }

      const logs = syncLogs || [];
      const successful = logs.filter((log: any) => log.status === 'synced');
      const failed = logs.filter((log: any) => log.status === 'failed');

      const avgDuration =
        logs.length > 0
          ? logs.reduce((sum: number, log: any) => sum + (log.sync_duration_ms || 0), 0) / logs.length
          : 0;

      const { data: conflictLogs } = await supabase
        .from('sync_history')
        .select('*')
        .eq('user_id', userId)
        .eq('device_id', deviceId)
        .eq('action', 'conflict_resolved');

      const { data: lastSync } = await supabase
        .from('sync_logs')
        .select('synced_at')
        .eq('device_id', deviceId)
        .eq('user_id', userId)
        .order('synced_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      return {
        device_id: deviceId,
        total_syncs: logs.length,
        successful_syncs: successful.length,
        failed_syncs: failed.length,
        average_duration: Math.round(avgDuration),
        last_sync: lastSync?.synced_at || new Date().toISOString(),
        conflict_count: (conflictLogs || []).length,
      };
    } catch (error) {
      console.error('Error calculating device metrics:', error);
      return null;
    }
  }

  async unregisterDevice(userId: string, deviceId: string): Promise<void> {
    const { error } = await supabase
      .from('devices')
      .delete()
      .eq('user_id', userId)
      .eq('device_id', deviceId);

    if (error) {
      console.error('Error unregistering device:', error);
      throw error;
    }

    await this.recordSyncHistory('device_removed', null, null, { device_id: deviceId });
  }

  setOnlineStatus(isOnline: boolean): void {
    this.isOnline = isOnline;

    if (isOnline && this.userId && this.currentDeviceId) {
      this.processSyncQueue().catch((err) => console.error('Error processing queue:', err));
    }
  }

  private async updateDeviceLastSeen(deviceId: string): Promise<void> {
    const { error } = await supabase
      .from('devices')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('id', deviceId);

    if (error) {
      console.error('Error updating last seen:', error);
    }
  }

  private async recordSyncHistory(
    action: string,
    entityType: SyncEntity | null,
    entityId: string | null,
    details?: Record<string, unknown>
  ): Promise<void> {
    if (!this.userId || !this.currentDeviceId) return;

    try {
      await supabase.from('sync_history').insert({
        user_id: this.userId,
        device_id: this.currentDeviceId,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details,
      });
    } catch (error) {
      console.error('Error recording sync history:', error);
    }
  }

  private generateDeviceId(): string {
    const stored = localStorage?.getItem('flowmind_device_id');
    if (stored) return stored;

    const newId = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage?.setItem('flowmind_device_id', newId);
    return newId;
  }

  private getPlatform(): string {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    if (ua.includes('Mobile') || ua.includes('Android')) return 'browser';
    return 'browser';
  }

  async getPendingChangeCount(): Promise<number> {
    if (!this.userId || !this.currentDeviceId) return 0;

    const { count, error } = await supabase
      .from('device_sync_queue')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', this.userId)
      .eq('device_id', this.currentDeviceId);

    if (error) {
      console.error('Error getting pending count:', error);
      return 0;
    }

    return count || 0;
  }

  async getLastSyncTime(): Promise<Date | null> {
    if (!this.userId || !this.currentDeviceId) return null;

    const { data } = await supabase
      .from('sync_logs')
      .select('synced_at')
      .eq('device_id', this.currentDeviceId)
      .eq('user_id', this.userId)
      .order('synced_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return data ? new Date(data.synced_at) : null;
  }
}

export const cloudSyncService = new CloudSyncService();
