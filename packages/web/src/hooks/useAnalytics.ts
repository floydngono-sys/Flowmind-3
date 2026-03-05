import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { analyticsService } from '../services/AnalyticsService';
import type {
  DailyStats,
  TaskStats,
  TimeSlotStats,
  WorkStyleProfile,
  GoalAnalytics,
  EstimationAccuracy,
  SessionPerformance,
  ProductivityMetrics,
  StrengthsAndWeaknesses,
} from '../services/AnalyticsService';

export function useDailyStats(daysBack: number = 7) {
  const { user } = useAuth();
  const [stats, setStats] = useState<DailyStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setStats([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const dailyStats = await analyticsService.getDailyStats(user.id, daysBack);
        setStats(dailyStats);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch daily stats'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack]);

  return { stats, loading, error };
}

export function useTaskStats(daysBack: number = 30) {
  const { user } = useAuth();
  const [stats, setStats] = useState<TaskStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setStats([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const taskStats = await analyticsService.getTaskStatsByTag(user.id, daysBack);
        setStats(taskStats);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch task stats'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack]);

  return { stats, loading, error };
}

export function useTimeSlotStats(daysBack: number = 14) {
  const { user } = useAuth();
  const [stats, setStats] = useState<TimeSlotStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setStats([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const timeSlots = await analyticsService.getTimeSlotStats(user.id, daysBack);
        setStats(timeSlots);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch time slot stats'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack]);

  return { stats, loading, error };
}

export function useWorkStyleProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<WorkStyleProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const workStyle = await analyticsService.buildWorkStyleProfile(user.id);
        setProfile(workStyle);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to build work style profile'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { profile, loading, error };
}

export function useGoalAnalytics(daysBack: number = 30) {
  const { user } = useAuth();
  const [analytics, setAnalytics] = useState<GoalAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setAnalytics(null);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const goalAnalytics = await analyticsService.getGoalAnalytics(user.id, daysBack);
        setAnalytics(goalAnalytics);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch goal analytics'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack]);

  return { analytics, loading, error };
}

export function useEstimationAccuracy(daysBack: number = 30, limit: number = 10) {
  const { user } = useAuth();
  const [accuracies, setAccuracies] = useState<EstimationAccuracy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [avgAccuracy, setAvgAccuracy] = useState(0);

  useEffect(() => {
    if (!user) {
      setAccuracies([]);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const estimations = await analyticsService.getEstimationAccuracy(user.id, daysBack, limit);
        setAccuracies(estimations);

        if (estimations.length > 0) {
          const avg = estimations.reduce((sum, e) => sum + e.accuracy, 0) / estimations.length;
          setAvgAccuracy(avg);
        }

        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch estimation accuracy'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack, limit]);

  return { accuracies, avgAccuracy, loading, error };
}

export function useSessionPerformance(sessionId: string) {
  const { user } = useAuth();
  const [performance, setPerformance] = useState<SessionPerformance | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setPerformance(null);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const perf = await analyticsService.getSessionPerformance(user.id, sessionId);
        setPerformance(perf);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch session performance'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, sessionId]);

  return { performance, loading, error };
}


export function useProductivityMetrics(daysBack: number = 30) {
  const { user } = useAuth();
  const [metrics, setMetrics] = useState<ProductivityMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setMetrics(null);
      return;
    }

    try {
      setLoading(true);
      const productivityMetrics = await analyticsService.getProductivityMetrics(user.id, daysBack);
      setMetrics(productivityMetrics);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch productivity metrics'));
    } finally {
      setLoading(false);
    }
  }, [user, daysBack]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { metrics, loading, error, refresh };
}

export function useStrengthsAndWeaknesses(daysBack: number = 30) {
  const { user } = useAuth();
  const [analysis, setAnalysis] = useState<StrengthsAndWeaknesses | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setAnalysis(null);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const strengthsWeaknesses = await analyticsService.getStrengthsAndWeaknesses(user.id, daysBack);
        setAnalysis(strengthsWeaknesses);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to analyze strengths and weaknesses'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack]);

  return { analysis, loading, error };
}

export function useProductivityTrend(daysBack: number = 30) {
  const { user } = useAuth();
  const [trend, setTrend] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setTrend(0);
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const productivityTrend = await analyticsService.getProductivityTrend(user.id, daysBack);
        setTrend(productivityTrend);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch productivity trend'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user, daysBack]);

  const trendDirection = trend > 0 ? 'improving' : trend < 0 ? 'declining' : 'stable';

  return { trend, trendDirection, loading, error };
}

export function useFatigueLevel() {
  const { user } = useAuth();
  const [fatigueLevel, setFatigueLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!user) {
      setFatigueLevel('medium');
      setLoading(false);
      return;
    }

    (async () => {
      try {
        setLoading(true);
        const level = await analyticsService.detectFatigueLevel(user.id, 7);
        setFatigueLevel(level);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to detect fatigue level'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user]);

  return { fatigueLevel, loading, error };
}
