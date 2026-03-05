import { supabase } from '../lib/supabase';

export type ConflictStrategy = 'last_write_wins' | 'field_merge' | 'custom' | 'manual';

export interface Conflict<T> {
  local: T;
  remote: T;
  entityType: string;
  entityId: string;
  localVersion: number;
  remoteVersion: number;
  timestamp: string;
  strategy: ConflictStrategy;
}

export interface ResolutionResult<T> {
  resolved: T;
  strategy: ConflictStrategy;
  mergedFields: string[];
  timestamp: string;
}

class ConflictResolutionService {
  async detectConflict<T extends Record<string, unknown>>(
    entityType: string,
    local: T,
    remote: T,
    localVersion: number,
    remoteVersion: number
  ): Promise<Conflict<T> | null> {
    if (remoteVersion <= localVersion) {
      return null;
    }

    const conflict: Conflict<T> = {
      local,
      remote,
      entityType,
      entityId: (local.id as string) || (remote.id as string) || '',
      localVersion,
      remoteVersion,
      timestamp: new Date().toISOString(),
      strategy: this.getDefaultStrategyForEntity(entityType),
    };

    return conflict;
  }

  async resolveConflict<T extends Record<string, unknown>>(
    conflict: Conflict<T>,
    customResolver?: (local: T, remote: T) => T
  ): Promise<ResolutionResult<T>> {
    let resolved: T;
    let mergedFields: string[] = [];

    switch (conflict.strategy) {
      case 'last_write_wins':
        const localUpdated = this.getLastUpdated(conflict.local);
        const remoteUpdated = this.getLastUpdated(conflict.remote);
        resolved = localUpdated >= remoteUpdated ? conflict.local : conflict.remote;
        break;

      case 'field_merge':
        const mergeResult = this.mergeFields(conflict.local, conflict.remote);
        resolved = mergeResult.merged;
        mergedFields = mergeResult.mergedFields;
        break;

      case 'custom':
        if (!customResolver) {
          throw new Error('Custom resolver required for custom strategy');
        }
        resolved = customResolver(conflict.local, conflict.remote);
        break;

      case 'manual':
        throw new Error('Manual resolution required - escalate to user');

      default:
        resolved = conflict.remote;
    }

    const result: ResolutionResult<T> = {
      resolved,
      strategy: conflict.strategy,
      mergedFields,
      timestamp: new Date().toISOString(),
    };

    return result;
  }

  async resolveTaskConflict(local: any, remote: any): Promise<any> {
    const merged = { ...local };

    if (
      local.status === 'completed' ||
      (remote.status === 'completed' && this.getLastUpdated(local) < this.getLastUpdated(remote))
    ) {
      merged.status = 'completed';
      merged.completed_at = remote.completed_at || local.completed_at;
    }

    if (remote.estimated_duration && (!local.estimated_duration || remote.estimated_duration > local.estimated_duration)) {
      merged.estimated_duration = remote.estimated_duration;
    }

    if (this.getLastUpdated(remote) > this.getLastUpdated(local)) {
      merged.title = remote.title || local.title;
      merged.description = remote.description || local.description;
    }

    if (remote.tags && local.tags) {
      merged.tags = Array.from(new Set([...local.tags, ...remote.tags]));
    } else if (remote.tags) {
      merged.tags = remote.tags;
    }

    return merged;
  }

  async resolveSessionConflict(local: any, remote: any): Promise<any> {
    const merged = { ...local };

    if (local.completed && remote.completed) {
      if (this.getLastUpdated(remote) > this.getLastUpdated(local)) {
        merged.actual_duration = remote.actual_duration || local.actual_duration;
        merged.completed_at = remote.completed_at || local.completed_at;
      }
    } else if (remote.completed) {
      merged.completed = true;
      merged.actual_duration = remote.actual_duration || local.actual_duration;
      merged.completed_at = remote.completed_at || local.completed_at;
    }

    if (remote.planned_duration && (!local.planned_duration || remote.planned_duration > local.planned_duration)) {
      merged.planned_duration = remote.planned_duration;
    }

    if (this.getLastUpdated(remote) > this.getLastUpdated(local)) {
      merged.notes = remote.notes || local.notes;
      merged.tag = remote.tag || local.tag;
    }

    return merged;
  }

  async resolveGoalConflict(local: any, remote: any): Promise<any> {
    const merged = { ...local };

    const validStateProgression = [
      'goal_set',
      'decomposing',
      'decomposed',
      'sessions_created',
      'in_progress',
      'completed',
    ];

    const localStateIndex = validStateProgression.indexOf(local.pipeline_state);
    const remoteStateIndex = validStateProgression.indexOf(remote.pipeline_state);

    if (remoteStateIndex > localStateIndex) {
      merged.pipeline_state = remote.pipeline_state;
    }

    if (remote.total_subtasks > (local.total_subtasks || 0)) {
      merged.total_subtasks = remote.total_subtasks;
    }

    if (remote.completed_subtasks > (local.completed_subtasks || 0)) {
      merged.completed_subtasks = remote.completed_subtasks;
    }

    if (remote.total_sessions_planned > (local.total_sessions_planned || 0)) {
      merged.total_sessions_planned = remote.total_sessions_planned;
    }

    if (remote.completed_sessions > (local.completed_sessions || 0)) {
      merged.completed_sessions = remote.completed_sessions;
    }

    if (remote.target_date && local.target_date) {
      const remoteDate = new Date(remote.target_date);
      const localDate = new Date(local.target_date);
      if (remoteDate < localDate) {
        merged.target_date = remote.target_date;
      }
    }

    return merged;
  }

  async resolveSettingsConflict(local: any, remote: any): Promise<any> {
    const merged = { ...local };

    for (const key in remote) {
      if (key === 'updated_at' || key === 'created_at' || key === 'id') {
        continue;
      }

      const localValue = local[key];
      const remoteValue = remote[key];

      if (typeof remoteValue === 'object' && remoteValue !== null && typeof localValue === 'object' && localValue !== null) {
        if (Array.isArray(remoteValue) && Array.isArray(localValue)) {
          merged[key] = Array.from(new Set([...localValue, ...remoteValue]));
        } else {
          merged[key] = { ...localValue, ...remoteValue };
        }
      } else if (remoteValue !== undefined && remoteValue !== null) {
        merged[key] = remoteValue;
      }
    }

    return merged;
  }

  private mergeFields<T extends Record<string, unknown>>(local: T, remote: T): { merged: T; mergedFields: string[] } {
    const merged = { ...local };
    const mergedFields: string[] = [];

    for (const key in remote) {
      if (key === 'updated_at' || key === 'created_at' || key === 'id' || key === 'user_id') {
        continue;
      }

      if (JSON.stringify(local[key]) !== JSON.stringify(remote[key])) {
        if (Array.isArray(remote[key]) && Array.isArray(local[key])) {
          (merged[key] as any) = Array.from(new Set([...(local[key] as any[]), ...(remote[key] as any[])]));
        } else if (typeof remote[key] === 'object' && remote[key] !== null && typeof local[key] === 'object') {
          (merged[key] as any) = { ...(local[key] as any), ...(remote[key] as any) };
        } else {
          const remoteUpdated = this.getFieldTimestamp(remote, key);
          const localUpdated = this.getFieldTimestamp(local, key);

          if (remoteUpdated > localUpdated) {
            (merged[key] as any) = remote[key];
          }
        }

        mergedFields.push(key);
      }
    }

    return { merged, mergedFields };
  }

  private getDefaultStrategyForEntity(entityType: string): ConflictStrategy {
    switch (entityType) {
      case 'task':
        return 'field_merge';
      case 'session':
        return 'last_write_wins';
      case 'goal_planning_state':
        return 'field_merge';
      case 'user_settings':
        return 'field_merge';
      default:
        return 'last_write_wins';
    }
  }

  private getLastUpdated(entity: any): number {
    const updated = entity.updated_at || entity.created_at;
    return updated ? new Date(updated).getTime() : 0;
  }

  private getFieldTimestamp(entity: any, field: string): number {
    return this.getLastUpdated(entity);
  }

  async recordConflictResolution(
    userId: string,
    entityType: string,
    entityId: string,
    deviceId: string,
    strategy: ConflictStrategy,
    resolution: any
  ): Promise<void> {
    try {
      await supabase.from('sync_history').insert({
        user_id: userId,
        device_id: deviceId,
        action: 'conflict_resolved',
        entity_type: entityType,
        entity_id: entityId,
        details: {
          strategy,
          resolved_at: new Date().toISOString(),
          resolution_summary: Object.keys(resolution),
        },
      });
    } catch (error) {
      console.error('Error recording conflict resolution:', error);
    }
  }
}

export const conflictResolutionService = new ConflictResolutionService();
