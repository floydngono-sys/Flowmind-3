import { supabase, OfflineQueueItem } from '../lib/supabase';
import { conflictResolutionService, type ConflictStrategy } from './ConflictResolutionService';
import { deltaSyncService } from './DeltaSyncService';
import { realtimeSyncBridge } from './RealtimeSyncBridge';

export type SyncChangeType = 'create' | 'update' | 'delete';
export type SyncEntity = 'task' | 'session' | 'ai_plan' | 'timer_preset' | 'user_settings' | 'tag' | 'streak';
export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed' | 'conflicted';

interface SyncChange {
  entity_type: SyncEntity;
  entity_id?: string;
  action: SyncChangeType;
  payload: Record<string, unknown>;
  device_id: string;
  sync_version?: number;
}

interface ConflictResolution {
  winner: 'local' | 'remote' | 'merged';
  resolvedData: Record<string, unknown>;
  timestamp: string;
  strategy?: ConflictStrategy;
  mergedFields?: string[];
}

interface SyncStats {
  total: number;
  synced: number;
  failed: number;
  conflicts: number;
  pending: number;
  bytesTransferred: number;
  duration: number;
}

export class SyncService {
  private deviceId: string;
  private userId: string | null = null;
  private syncInterval: NodeJS.Timeout | null = null;
  private isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private syncInProgress = false;
  private lastSyncTime: Date | null = null;
  private syncStats: SyncStats = {
    total: 0,
    synced: 0,
    failed: 0,
    conflicts: 0,
    pending: 0,
    bytesTransferred: 0,
    duration: 0,
  };
  private realtimeSubscribed = false;
  private changeCallbacks: Map<SyncEntity, ((change: any) => void)[]> = new Map();

  constructor(deviceId?: string) {
    this.deviceId = deviceId || this.generateDeviceId();
    this.initializeNetworkListener();
  }

  private generateDeviceId(): string {
    if (typeof localStorage === 'undefined') {
      return `device_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    }
    let id = localStorage.getItem('device_id');
    if (!id) {
      id = `device_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem('device_id', id);
    }
    return id;
  }

  private initializeNetworkListener(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
      this.isOnline = true;
      this.syncUpcoming().catch((err) => console.error('Error during online sync:', err));
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.stopPeriodicSync();
    });
  }

  async initialize(userId: string): Promise<void> {
    this.userId = userId;
    await this.setupRealtimeSync();
  }

  private async setupRealtimeSync(): Promise<void> {
    if (!this.userId || this.realtimeSubscribed) return;

    try {
      await realtimeSyncBridge.subscribe(this.userId, this.deviceId);
      this.realtimeSubscribed = true;

      for (const entityType of ['task', 'session', 'ai_plan', 'user_settings', 'tag'] as SyncEntity[]) {
        realtimeSyncBridge.onEntityChange(entityType, (change) => {
          this.handleRealtimeChange(entityType, change);
        });
      }
    } catch (error) {
      console.error('Error setting up realtime sync:', error);
    }
  }

  private handleRealtimeChange(entityType: SyncEntity, change: any): void {
    const callbacks = this.changeCallbacks.get(entityType);
    if (callbacks) {
      for (const callback of callbacks) {
        try {
          callback(change);
        } catch (err) {
          console.error(`Error in change callback for ${entityType}:`, err);
        }
      }
    }
  }

  onEntityChange(entityType: SyncEntity, callback: (change: any) => void): () => void {
    if (!this.changeCallbacks.has(entityType)) {
      this.changeCallbacks.set(entityType, []);
    }

    this.changeCallbacks.get(entityType)!.push(callback);

    return () => {
      const callbacks = this.changeCallbacks.get(entityType);
      if (callbacks) {
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
        }
      }
    };
  }

  async queueOfflineChange(change: SyncChange): Promise<void> {
    if (!change.entity_id && change.action !== 'create') {
      throw new Error('entity_id required for non-create operations');
    }

    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (!userId) throw new Error('User not authenticated');

    await supabase.from('offline_queue').insert({
      user_id: userId,
      entity_type: change.entity_type,
      entity_id: change.entity_id,
      action: change.action,
      payload: change.payload,
      device_id: this.deviceId,
      synced: false,
    });
  }

  async syncUpcoming(): Promise<SyncStats> {
    if (!this.isOnline || this.syncInProgress) {
      return this.syncStats;
    }

    if (this.userId === null) {
      return this.syncStats;
    }

    this.syncInProgress = true;
    const startTime = Date.now();
    const stats: SyncStats = { ...this.syncStats };

    try {
      const userId = (await supabase.auth.getUser()).data.user?.id;
      if (!userId) {
        this.syncInProgress = false;
        return stats;
      }

      await this.processOfflineQueue(userId, stats);
      await this.syncDownstream(userId, stats);

      this.lastSyncTime = new Date();
      stats.duration = Date.now() - startTime;
      this.syncStats = stats;

      return stats;
    } finally {
      this.syncInProgress = false;
    }
  }

  private async processOfflineQueue(userId: string, stats: SyncStats): Promise<void> {
    const { data: queue } = await supabase
      .from('offline_queue')
      .select('*')
      .eq('user_id', userId)
      .eq('synced', false)
      .order('created_at', { ascending: true });

    if (!queue) return;

    stats.total += queue.length;

    for (const item of queue) {
      try {
        await this.applySyncChange(item as OfflineQueueItem);
        await supabase
          .from('offline_queue')
          .update({ synced: true, synced_at: new Date().toISOString() })
          .eq('id', item.id);
        stats.synced++;
        stats.bytesTransferred += JSON.stringify(item.payload).length;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        await supabase
          .from('offline_queue')
          .update({ sync_error: errorMsg })
          .eq('id', item.id);
        stats.failed++;
        console.error(`Error syncing ${item.entity_type}:`, error);
      }
    }
  }

  private async syncDownstream(userId: string, stats: SyncStats): Promise<void> {
    const entities: SyncEntity[] = ['task', 'session', 'ai_plan', 'timer_preset', 'user_settings', 'tag', 'streak'];

    for (const entity of entities) {
      const { data: logs } = await supabase
        .from('sync_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('entity_type', entity)
        .neq('device_id', this.deviceId)
        .order('synced_at', { ascending: false })
        .limit(100);

      if (logs) {
        for (const log of logs) {
          try {
            await this.applySyncLog(log, stats);
          } catch (error) {
            console.error(`Error applying sync log for ${entity}:`, error);
            stats.failed++;
          }
        }
      }
    }
  }

  private async applySyncChange(queueItem: OfflineQueueItem): Promise<void> {
    const table = this.getTableName(queueItem.entity_type as SyncEntity);
    const payload = queueItem.payload as Record<string, unknown>;

    switch (queueItem.action) {
      case 'create':
        await supabase.from(table).insert(payload);
        break;
      case 'update':
        await supabase
          .from(table)
          .update(payload)
          .eq('id', queueItem.entity_id);
        break;
      case 'delete':
        await supabase.from(table).delete().eq('id', queueItem.entity_id);
        break;
    }

    const userId = (await supabase.auth.getUser()).data.user?.id;
    if (userId) {
      await supabase.from('sync_logs').insert({
        user_id: userId,
        entity_type: queueItem.entity_type,
        entity_id: queueItem.entity_id || '',
        action: queueItem.action,
        device_id: this.deviceId,
        data_snapshot: payload,
        synced_at: new Date().toISOString(),
      });
    }
  }

  private async applySyncLog(log: any, stats: SyncStats): Promise<void> {
    const table = this.getTableName(log.entity_type as SyncEntity);

    if (log.action === 'delete') {
      await supabase.from(table).delete().eq('id', log.entity_id);
      stats.synced++;
    } else if (log.action === 'create' || log.action === 'update') {
      const { data: existing } = await supabase
        .from(table)
        .select('*')
        .eq('id', log.entity_id)
        .maybeSingle();

      if (existing) {
        const conflict = await conflictResolutionService.detectConflict(
          log.entity_type,
          existing,
          log.data_snapshot || {},
          existing.sync_version || 0,
          log.sync_version || 1
        );

        if (conflict) {
          const strategy = this.getConflictStrategy(log.entity_type);
          let resolution: any;

          if (log.entity_type === 'task') {
            resolution = await conflictResolutionService.resolveTaskConflict(existing, log.data_snapshot);
          } else if (log.entity_type === 'session') {
            resolution = await conflictResolutionService.resolveSessionConflict(existing, log.data_snapshot);
          } else if (log.entity_type === 'user_settings') {
            resolution = await conflictResolutionService.resolveSettingsConflict(existing, log.data_snapshot);
          } else {
            const resolved = await conflictResolutionService.resolveConflict(conflict);
            resolution = resolved.resolved;
          }

          await supabase.from(table).update(resolution).eq('id', log.entity_id);
          stats.conflicts++;
          stats.synced++;
        } else {
          await supabase.from(table).update(log.data_snapshot || {}).eq('id', log.entity_id);
          stats.synced++;
        }
      } else if (log.action === 'create') {
        await supabase.from(table).insert(log.data_snapshot || {});
        stats.synced++;
      }
    }
  }

  private getConflictStrategy(entityType: string): ConflictStrategy {
    switch (entityType) {
      case 'task':
        return 'field_merge';
      case 'session':
        return 'last_write_wins';
      case 'user_settings':
        return 'field_merge';
      default:
        return 'last_write_wins';
    }
  }

  private getTableName(entity: SyncEntity): string {
    const tableMap: Record<SyncEntity, string> = {
      task: 'tasks',
      session: 'sessions',
      ai_plan: 'ai_plans',
      timer_preset: 'timer_presets',
      user_settings: 'user_settings',
      tag: 'tags',
      streak: 'streaks',
    };
    return tableMap[entity];
  }

  startPeriodicSync(intervalMs: number = 30000): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    this.syncInterval = setInterval(() => {
      if (this.isOnline) {
        this.syncUpcoming().catch((err) => console.error('Error in periodic sync:', err));
      }
    }, intervalMs);
  }

  stopPeriodicSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  async getSyncStatus(): Promise<{
    isOnline: boolean;
    lastSyncTime: Date | null;
    syncInProgress: boolean;
    stats: SyncStats;
  }> {
    if (!this.userId) return { isOnline: this.isOnline, lastSyncTime: null, syncInProgress: false, stats: this.syncStats };

    const { count: pendingCount } = await supabase
      .from('offline_queue')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', this.userId)
      .eq('synced', false);

    return {
      isOnline: this.isOnline,
      lastSyncTime: this.lastSyncTime,
      syncInProgress: this.syncInProgress,
      stats: {
        ...this.syncStats,
        pending: pendingCount || 0,
      },
    };
  }

  getDeviceId(): string {
    return this.deviceId;
  }

  isConnected(): boolean {
    return this.isOnline;
  }

  async cleanup(): Promise<void> {
    this.stopPeriodicSync();
    if (this.userId) {
      realtimeSyncBridge.unsubscribe(this.userId);
    }
    this.realtimeSubscribed = false;
    this.changeCallbacks.clear();
  }
}

export const syncService = new SyncService();
