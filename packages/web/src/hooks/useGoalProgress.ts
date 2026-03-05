import { useState, useEffect, useCallback } from 'react';
import { goalProgressService, GoalMetrics, PomodoroStats } from '../services/GoalProgressService';

export function useGoalProgress(goalId: string | null) {
  const [metrics, setMetrics] = useState<GoalMetrics | null>(null);
  const [pomodoroStats, setPomodoroStats] = useState<PomodoroStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    if (!goalId) {
      setMetrics(null);
      setPomodoroStats(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [metricsData, pomodoroData] = await Promise.all([
        goalProgressService.getGoalMetrics(goalId),
        goalProgressService.getPomodoroCompletion(goalId),
      ]);

      setMetrics(metricsData);
      setPomodoroStats(pomodoroData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load metrics');
      console.error('Error loading metrics:', err);
    } finally {
      setLoading(false);
    }
  }, [goalId]);

  useEffect(() => {
    loadMetrics();

    const interval = setInterval(loadMetrics, 30000);

    return () => clearInterval(interval);
  }, [loadMetrics]);

  const refreshMetrics = useCallback(async () => {
    await loadMetrics();
  }, [loadMetrics]);

  return {
    metrics,
    pomodoroStats,
    loading,
    error,
    progress: metrics?.completionPercentage ?? 0,
    completedTasks: metrics?.subtasksCompleted ?? 0,
    totalTasks: metrics?.subtasksTotal ?? 0,
    completedSessions: metrics?.sessionsCompleted ?? 0,
    totalSessions: metrics?.sessionsPlanned ?? 0,
    timeRemaining: metrics?.estimatedTimeRemaining ?? 0,
    daysRemaining: metrics?.daysRemaining ?? null,
    isOverdue: metrics?.isOverdue ?? false,
    refreshMetrics,
  };
}
