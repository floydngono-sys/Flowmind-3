import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { goalPlanningService, GoalPlanningState, Priority } from '../services/GoalPlanningService';
import { goalProgressService } from '../services/GoalProgressService';

export function useGoalPlanning() {
  const { user } = useAuth();
  const [activeGoal, setActiveGoal] = useState<GoalPlanningState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadActiveGoal = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const goal = await goalPlanningService.getActiveGoal(user.id);
      setActiveGoal(goal);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load active goal');
      console.error('Error loading active goal:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadActiveGoal();
    }
  }, [user, loadActiveGoal]);

  const setDailyGoal = useCallback(
    async (goal: string, deadline?: string, priority: Priority = 'medium') => {
      if (!user) {
        setError('User not authenticated');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const newGoal = await goalPlanningService.initializeGoalPlanningSession(user.id, goal, deadline, priority);
        setActiveGoal(newGoal);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to set daily goal';
        setError(errorMsg);
        console.error('Error setting daily goal:', err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  const decomposeGoal = useCallback(async () => {
    if (!user || !activeGoal) {
      setError('No active goal to decompose');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await goalPlanningService.decomposeGoalToSubtasks(user.id, activeGoal.plan_id);
      await loadActiveGoal();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to decompose goal';
      setError(errorMsg);
      console.error('Error decomposing goal:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user, activeGoal, loadActiveGoal]);

  const updateProgress = useCallback(async () => {
    if (!user || !activeGoal) {
      return;
    }

    try {
      await loadActiveGoal();
    } catch (err) {
      console.error('Error updating progress:', err);
    }
  }, [user, activeGoal, loadActiveGoal]);

  const markGoalComplete = useCallback(async () => {
    if (!user || !activeGoal) {
      setError('No active goal to complete');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await goalPlanningService.updatePipelineState(user.id, activeGoal.plan_id, 'completed');
      await loadActiveGoal();
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to mark goal as complete';
      setError(errorMsg);
      console.error('Error marking goal complete:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user, activeGoal, loadActiveGoal]);

  const abandonGoal = useCallback(async () => {
    if (!user || !activeGoal) {
      setError('No active goal to abandon');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await goalPlanningService.abandonGoal(user.id, activeGoal.id);
      setActiveGoal(null);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Failed to abandon goal';
      setError(errorMsg);
      console.error('Error abandoning goal:', err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [user, activeGoal]);

  const rescheduleGoal = useCallback(
    async (newTargetDate: string) => {
      if (!user || !activeGoal) {
        setError('No active goal to reschedule');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        await goalPlanningService.rescheduleGoal(user.id, activeGoal.id, newTargetDate);
        await loadActiveGoal();
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : 'Failed to reschedule goal';
        setError(errorMsg);
        console.error('Error rescheduling goal:', err);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [user, activeGoal, loadActiveGoal]
  );

  return {
    activeGoal,
    loading,
    error,
    setDailyGoal,
    decomposeGoal,
    updateProgress,
    markGoalComplete,
    abandonGoal,
    rescheduleGoal,
    refreshGoal: loadActiveGoal,
  };
}
