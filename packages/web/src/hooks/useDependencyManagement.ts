import { useState, useCallback, useEffect } from 'react';
import { TaskDependencyService } from '../services/TaskDependencyService';
import { DependencyValidator } from '../services/DependencyValidator';
import { Task } from '../lib/supabase';

export function useDependencyManagement(userId: string, taskId?: string) {
  const [prerequisites, setPrerequisites] = useState<Task[]>([]);
  const [dependents, setDependents] = useState<Task[]>([]);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockingTasks, setBlockingTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshDependencies = useCallback(async () => {
    if (!taskId) return;

    setIsLoading(true);
    try {
      const deps = await TaskDependencyService.getTaskDependencies(userId, taskId);
      setPrerequisites(deps.prerequisites);
      setDependents(deps.dependents);

      const blocked = await TaskDependencyService.isTaskBlocked(userId, taskId);
      setIsBlocked(blocked);

      if (blocked) {
        const blocking = await TaskDependencyService.getBlockingTasks(userId, taskId);
        setBlockingTasks(blocking);
      } else {
        setBlockingTasks([]);
      }

      setError(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setIsLoading(false);
    }
  }, [userId, taskId]);

  const addDependency = useCallback(
    async (dependentId: string, prerequisiteId: string) => {
      setError(null);
      try {
        const hasCycle = await DependencyValidator.detectCycle(userId, dependentId, prerequisiteId);
        if (hasCycle) {
          setError('This dependency would create a circular relationship');
          return false;
        }

        const result = await TaskDependencyService.addDependency(
          userId,
          dependentId,
          prerequisiteId
        );

        if (result.success) {
          if (dependentId === taskId) {
            await refreshDependencies();
          }
          return true;
        } else {
          setError(result.error || 'Failed to add dependency');
          return false;
        }
      } catch (err) {
        setError(String(err));
        return false;
      }
    },
    [userId, taskId, refreshDependencies]
  );

  const removeDependency = useCallback(
    async (dependentId: string, prerequisiteId: string) => {
      setError(null);
      try {
        const success = await TaskDependencyService.removeDependency(
          userId,
          dependentId,
          prerequisiteId
        );

        if (success) {
          if (dependentId === taskId) {
            await refreshDependencies();
          }
          return true;
        } else {
          setError('Failed to remove dependency');
          return false;
        }
      } catch (err) {
        setError(String(err));
        return false;
      }
    },
    [userId, taskId, refreshDependencies]
  );

  useEffect(() => {
    refreshDependencies();
  }, [refreshDependencies]);

  return {
    prerequisites,
    dependents,
    isBlocked,
    blockingTasks,
    isLoading,
    error,
    addDependency,
    removeDependency,
    refreshDependencies,
  };
}
