import { supabase } from '../lib/supabase';
import { RealtimeChannel } from '@supabase/supabase-js';

export type SyncEntity = 'task' | 'session' | 'ai_plan' | 'user_settings' | 'tag' | 'streak' | 'goal_planning_state' | 'preset' | 'ai_chat_message' | 'template';

export interface RealtimeChange<T> {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  record: T;
  oldRecord?: T;
  timestamp: string;
  deviceId?: string;
}

type ChangeListener<T> = (change: RealtimeChange<T>) => void;

class RealtimeSyncBridge {
  private channels: Map<string, RealtimeChannel> = new Map();
  private listeners: Map<SyncEntity, Set<ChangeListener<any>>> = new Map();
  private changeBuffer: RealtimeChange<any>[] = [];
  private bufferTimer: NodeJS.Timeout | null = null;
  private isSubscribed = false;
  private userId: string | null = null;
  private currentDeviceId: string | null = null;

  async subscribe(userId: string, deviceId: string): Promise<void> {
    this.userId = userId;
    this.currentDeviceId = deviceId;
    this.isSubscribed = true;

    const channel = supabase
      .channel(`user:${userId}:sync`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: `user_id=eq.${userId}` }, (payload) =>
        this.handleChange('task', payload, deviceId)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions', filter: `user_id=eq.${userId}` }, (payload) =>
        this.handleChange('session', payload, deviceId)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ai_plans', filter: `user_id=eq.${userId}` }, (payload) =>
        this.handleChange('ai_plan', payload, deviceId)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_settings', filter: `user_id=eq.${userId}` }, (payload) =>
        this.handleChange('user_settings', payload, deviceId)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tags', filter: `user_id=eq.${userId}` }, (payload) =>
        this.handleChange('tag', payload, deviceId)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goal_planning_state', filter: `user_id=eq.${userId}` }, (payload) =>
        this.handleChange('goal_planning_state', payload, deviceId)
      )
      .subscribe();

    this.channels.set(`user:${userId}:sync`, channel);
  }

  unsubscribe(userId: string): void {
    const channelName = `user:${userId}:sync`;
    const channel = this.channels.get(channelName);

    if (channel) {
      supabase.removeChannel(channel);
      this.channels.delete(channelName);
    }

    this.isSubscribed = false;
  }

  onEntityChange<T extends Record<string, any>>(entityType: SyncEntity, listener: ChangeListener<T>): () => void {
    if (!this.listeners.has(entityType)) {
      this.listeners.set(entityType, new Set());
    }

    this.listeners.get(entityType)!.add(listener);

    return () => {
      const set = this.listeners.get(entityType);
      if (set) {
        set.delete(listener);
      }
    };
  }

  private handleChange(entityType: SyncEntity, payload: any, sourceDeviceId: string): void {
    if (payload.new?.last_synced_by_device === this.currentDeviceId) {
      return;
    }

    const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
    const change: RealtimeChange<any> = {
      eventType,
      record: payload.new || payload.old,
      oldRecord: payload.old,
      timestamp: new Date().toISOString(),
      deviceId: sourceDeviceId,
    };

    this.changeBuffer.push(change);
    this.scheduleBufferFlush();
  }

  private scheduleBufferFlush(): void {
    if (this.bufferTimer) {
      clearTimeout(this.bufferTimer);
    }

    this.bufferTimer = setTimeout(() => {
      this.flushChangeBuffer();
    }, 500);
  }

  private flushChangeBuffer(): void {
    if (this.changeBuffer.length === 0) return;

    const changes = [...this.changeBuffer];
    this.changeBuffer = [];

    const groupedByEntity = new Map<SyncEntity, RealtimeChange<any>[]>();

    for (const change of changes) {
      const entityType = this.getEntityType(change.record);
      if (!groupedByEntity.has(entityType)) {
        groupedByEntity.set(entityType, []);
      }
      groupedByEntity.get(entityType)!.push(change);
    }

    for (const [entityType, entityChanges] of groupedByEntity) {
      const listeners = this.listeners.get(entityType);
      if (listeners && listeners.size > 0) {
        for (const change of entityChanges) {
          for (const listener of listeners) {
            try {
              listener(change);
            } catch (error) {
              console.error(`Error in listener for ${entityType}:`, error);
            }
          }
        }
      }
    }
  }

  private getEntityType(record: Record<string, any>): SyncEntity {
    if (record.task_id) return 'session';
    if (record.goal_text) return 'ai_plan';
    if (record.timer_focus_duration !== undefined) return 'user_settings';
    if (record.color_hex) return 'tag';
    if (record.pipeline_state) return 'goal_planning_state';

    return 'task';
  }

  unsubscribeAll(): void {
    for (const [, channel] of this.channels) {
      supabase.removeChannel(channel);
    }
    this.channels.clear();
    this.listeners.clear();
    this.isSubscribed = false;

    if (this.bufferTimer) {
      clearTimeout(this.bufferTimer);
    }
  }

  isRealtimeActive(): boolean {
    return this.isSubscribed && this.channels.size > 0;
  }

  getSubscribedEntities(): SyncEntity[] {
    return Array.from(this.listeners.keys());
  }
}

export const realtimeSyncBridge = new RealtimeSyncBridge();
