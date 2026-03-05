import { useState, useCallback, useEffect } from 'react';
import { enhancedAIService } from '../services/ai/EnhancedAIService';
import type { AIOperation, EndpointHealth } from '../services/ai/types';

interface UseAIOptions {
  onError?: (error: Error) => void;
  onSuccess?: (data: unknown) => void;
}

export function useAI<T>(options: UseAIOptions = {}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<T | null>(null);

  const execute = useCallback(
    async (operation: AIOperation, params: Record<string, unknown>) => {
      setLoading(true);
      setError(null);

      try {
        const result = await enhancedAIService.execute<T>(operation, params);
        setData(result);
        options.onSuccess?.(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error);
        options.onError?.(error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [options]
  );

  const executeWithFallback = useCallback(
    async (operation: AIOperation, params: Record<string, unknown>, fallback: T) => {
      setLoading(true);
      setError(null);

      try {
        const result = await enhancedAIService.executeWithFallback<T>(
          operation,
          params,
          fallback
        );
        setData(result);
        options.onSuccess?.(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Unknown error');
        setError(error);
        options.onError?.(error);
        setData(fallback);
        return fallback;
      } finally {
        setLoading(false);
      }
    },
    [options]
  );

  const reset = useCallback(() => {
    setLoading(false);
    setError(null);
    setData(null);
  }, []);

  return {
    data,
    loading,
    error,
    execute,
    executeWithFallback,
    reset,
  };
}

export function useAIHealth() {
  const [health, setHealth] = useState<EndpointHealth[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  useEffect(() => {
    const updateHealth = () => {
      const endpointHealth = enhancedAIService.getHealth();
      setHealth(endpointHealth);
      setLastUpdated(new Date());
    };

    updateHealth();

    const interval = setInterval(updateHealth, 30000);

    return () => clearInterval(interval);
  }, []);

  return {
    health,
    lastUpdated,
    isHealthy: health.every((h) => h.status === 'healthy'),
    isDegraded: health.some((h) => h.status === 'degraded'),
  };
}

export function useAIMetrics() {
  const [cacheStats, setCacheStats] = useState({
    hitCount: 0,
    missCount: 0,
    hitRate: 0,
    size: 0,
    memoryUsed: 0,
  });

  const [queueStats, setQueueStats] = useState({
    queueSize: 0,
    activeRequests: 0,
    totalProcessed: 0,
    totalFailed: 0,
    failureRate: 0,
  });

  const [rateLimitStatus, setRateLimitStatus] = useState({
    tokensAvailable: 0,
    dailyUsed: 0,
    dailyLimit: 0,
    requestsThisMinute: 0,
    requestsThisHour: 0,
    canMakeRequest: true,
  });

  useEffect(() => {
    const updateMetrics = () => {
      setCacheStats(enhancedAIService.getCacheStats());
      setQueueStats(enhancedAIService.getQueueStats());
      setRateLimitStatus(enhancedAIService.getRateLimitStatus());
    };

    updateMetrics();
    const interval = setInterval(updateMetrics, 5000);

    return () => clearInterval(interval);
  }, []);

  return {
    cache: cacheStats,
    queue: queueStats,
    rateLimit: rateLimitStatus,
    getCacheHitRate: () => cacheStats.hitRate * 100,
    getQueueFailureRate: () => queueStats.failureRate * 100,
  };
}

export function useGeneratePlan(goal: string, deadline?: string) {
  const { data, loading, error, execute, reset } = useAI<{
    subtasks: Array<{
      title: string;
      estimated_duration: number;
      order: number;
    }>;
  }>();

  const generate = useCallback(async () => {
    return execute('generate_plan', {
      goal,
      deadline: deadline || null,
    });
  }, [goal, deadline, execute]);

  return { plan: data, loading, error, generate, reset };
}

export function useSuggestDuration(taskTitle: string, taskHistory: unknown[] = []) {
  const { data, loading, error, execute } = useAI<{
    recommended_duration: number;
    confidence: number;
    reasoning: string;
  }>();

  const suggest = useCallback(async () => {
    return execute('adaptive_duration', {
      task_title: taskTitle,
      history: taskHistory,
    });
  }, [taskTitle, taskHistory, execute]);

  return {
    duration: data?.recommended_duration,
    confidence: data?.confidence,
    reasoning: data?.reasoning,
    loading,
    error,
    suggest,
  };
}

export function useRankTasks(
  tasks: Array<{ id: string; title: string; tags?: string[] }>,
  context?: { current_time: string; recent_completion_rate: number }
) {
  const { data, loading, error, execute } = useAI<
    Array<{
      task_id: string;
      priority_score: number;
      reasoning: string;
    }>
  >();

  const rank = useCallback(async () => {
    return execute('task_ranking', {
      tasks,
      context,
    });
  }, [tasks, context, execute]);

  return { rankings: data, loading, error, rank };
}

export function useParseTaskFromText(text: string) {
  const { data, loading, error, executeWithFallback } = useAI<
    Array<{
      title: string;
      estimated_duration?: number;
      category?: string;
      priority?: 'high' | 'medium' | 'low';
    }>
  >();

  const parse = useCallback(async () => {
    return executeWithFallback('natural_language', { text }, [
      { title: text, estimated_duration: 25 },
    ]);
  }, [text, executeWithFallback]);

  return { parsedTasks: data, loading, error, parse };
}

export function useDetectWorkStyle(sessionData: unknown[]) {
  const { data, loading, error, executeWithFallback } = useAI<{
    style: string;
    recommendation: string;
  }>();

  const detect = useCallback(async () => {
    return executeWithFallback('work_style', { sessions: sessionData }, {
      style: 'balanced',
      recommendation: 'Use standard pomodoro technique',
    });
  }, [sessionData, executeWithFallback]);

  return {
    workStyle: data?.style,
    recommendation: data?.recommendation,
    loading,
    error,
    detect,
  };
}
