# AI Service Integration Examples

Practical examples for integrating the Enhanced AI Service into your application.

## Table of Contents

1. [Basic Integration](#basic-integration)
2. [React Component Examples](#react-component-examples)
3. [Advanced Patterns](#advanced-patterns)
4. [Error Handling](#error-handling)
5. [Performance Optimization](#performance-optimization)

## Basic Integration

### Initialize Service

```typescript
// In your app initialization (main.tsx or App.tsx)
import { enhancedAIService } from './services/ai/EnhancedAIService';

// Optional: Configure rate limits
enhancedAIService.setRateLimitConfig({
  requestsPerMinute: 60,
  requestsPerHour: 1000,
  tokenLimitPerDay: 100000,
  burstSize: 10,
});

// Service is ready to use
```

### Direct API Calls

```typescript
import { enhancedAIService } from './services/ai/EnhancedAIService';

async function generateGoalPlan() {
  try {
    const plan = await enhancedAIService.execute('generate_plan', {
      goal: 'Build a mobile app',
      deadline: '2024-06-30',
    });

    console.log('Generated plan:', plan);
    return plan;
  } catch (error) {
    console.error('Failed to generate plan:', error);
    throw error;
  }
}
```

## React Component Examples

### 1. Simple Goal Decomposer

```typescript
import { useState } from 'react';
import { useGeneratePlan, useAIHealth } from './hooks/useAI';

export function GoalDecomposer() {
  const [goal, setGoal] = useState('');
  const [deadline, setDeadline] = useState('');
  const { plan, loading, error, generate, reset } = useGeneratePlan(goal, deadline);
  const { isHealthy } = useAIHealth();

  const handleGenerate = async () => {
    await generate();
  };

  const handleReset = () => {
    setGoal('');
    setDeadline('');
    reset();
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Goal Decomposer</h1>

      {!isHealthy && (
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-800 p-4 mb-4 rounded">
          AI service is temporarily unavailable. Features may be limited.
        </div>
      )}

      <div className="space-y-4 mb-6">
        <input
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="Enter your goal (e.g., Learn React)"
          className="w-full px-4 py-2 border rounded-lg"
          disabled={loading}
        />

        <input
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className="w-full px-4 py-2 border rounded-lg"
          disabled={loading}
        />

        <div className="flex gap-2">
          <button
            onClick={handleGenerate}
            disabled={!goal || loading || !isHealthy}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg disabled:opacity-50"
          >
            {loading ? 'Generating...' : 'Generate Plan'}
          </button>
          <button
            onClick={handleReset}
            className="px-6 py-2 bg-gray-300 text-gray-800 rounded-lg"
          >
            Clear
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-800 p-4 rounded mb-4">
          {error.message}
        </div>
      )}

      {plan && (
        <div className="bg-gray-50 p-6 rounded-lg">
          <h2 className="text-xl font-bold mb-4">Decomposed Plan</h2>
          <div className="space-y-3">
            {plan.subtasks.map((subtask, idx) => (
              <div key={idx} className="bg-white p-4 rounded border">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold">{subtask.title}</h3>
                    <p className="text-sm text-gray-600">
                      Order: {subtask.order}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-blue-600">
                    {subtask.estimated_duration} min
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

### 2. Task Duration Suggester

```typescript
import { useState, useEffect } from 'react';
import { useSuggestDuration } from './hooks/useAI';

interface Task {
  id: string;
  title: string;
  completedAt?: Date;
  actualDuration?: number;
}

export function TaskDurationSuggester({ task, history }: { task: Task; history: Task[] }) {
  const [showSuggestion, setShowSuggestion] = useState(false);
  const { duration, confidence, reasoning, loading, suggest } = useSuggestDuration(
    task.title,
    history
  );

  const handleSuggest = async () => {
    await suggest();
    setShowSuggestion(true);
  };

  return (
    <div className="p-4 border rounded-lg">
      <h3 className="font-semibold mb-2">{task.title}</h3>

      <button
        onClick={handleSuggest}
        disabled={loading}
        className="px-3 py-1 bg-purple-600 text-white rounded text-sm disabled:opacity-50"
      >
        {loading ? 'Analyzing...' : 'Suggest Duration'}
      </button>

      {showSuggestion && duration && (
        <div className="mt-4 p-4 bg-purple-50 rounded">
          <div className="text-2xl font-bold text-purple-600 mb-2">
            {duration} minutes
          </div>
          <div className="text-sm text-gray-600 mb-2">
            Confidence: {(confidence * 100).toFixed(0)}%
          </div>
          {reasoning && (
            <p className="text-sm text-gray-700">{reasoning}</p>
          )}
        </div>
      )}
    </div>
  );
}
```

### 3. AI Metrics Dashboard

```typescript
import { useAIHealth, useAIMetrics } from './hooks/useAI';

export function AIMetricsDashboard() {
  const { health, isHealthy, isDegraded } = useAIHealth();
  const { cache, queue, rateLimit, getCacheHitRate } = useAIMetrics();

  return (
    <div className="p-6 bg-gray-50 rounded-lg">
      <h2 className="text-2xl font-bold mb-6">AI Service Metrics</h2>

      {/* Health Status */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className={`p-4 rounded-lg ${isHealthy ? 'bg-green-100' : 'bg-red-100'}`}>
          <div className="font-semibold mb-2">Status</div>
          <div className={`text-lg ${isHealthy ? 'text-green-800' : 'text-red-800'}`}>
            {isHealthy ? 'Healthy' : isDegraded ? 'Degraded' : 'Offline'}
          </div>
        </div>

        <div className="p-4 bg-blue-100 rounded-lg">
          <div className="font-semibold mb-2">Last Check</div>
          <div className="text-lg text-blue-800">
            {health[0]?.lastChecked.toLocaleTimeString() || 'Never'}
          </div>
        </div>
      </div>

      {/* Endpoint Health */}
      <div className="mb-6">
        <h3 className="font-semibold mb-3">Endpoints</h3>
        <div className="space-y-2">
          {health.map((endpoint) => (
            <div key={endpoint.name} className="flex items-center justify-between p-3 bg-white rounded">
              <span className="font-medium">{endpoint.name}</span>
              <div className="flex gap-4 text-sm">
                <span className={`px-2 py-1 rounded ${
                  endpoint.status === 'healthy' ? 'bg-green-100 text-green-800' :
                  endpoint.status === 'degraded' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-red-100 text-red-800'
                }`}>
                  {endpoint.status}
                </span>
                <span className="text-gray-600">{endpoint.responseTime}ms</span>
                <span className="text-gray-600">
                  {(endpoint.errorRate * 100).toFixed(1)}% error
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cache Metrics */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Cache Hit Rate</div>
          <div className="text-2xl font-bold text-blue-600">
            {getCacheHitRate().toFixed(1)}%
          </div>
          <div className="text-xs text-gray-500 mt-2">
            {cache.hitCount} hits, {cache.missCount} misses
          </div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Cache Memory</div>
          <div className="text-2xl font-bold text-green-600">
            {(cache.memoryUsed / 1024).toFixed(2)} KB
          </div>
          <div className="text-xs text-gray-500 mt-2">
            {cache.size} entries cached
          </div>
        </div>
      </div>

      {/* Queue Metrics */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Queue Status</div>
          <div className="text-2xl font-bold">
            {queue.queueSize} pending
          </div>
          <div className="text-xs text-gray-500 mt-2">
            {queue.activeRequests} active
          </div>
        </div>

        <div className="p-4 bg-white rounded border">
          <div className="text-sm text-gray-600">Success Rate</div>
          <div className="text-2xl font-bold text-green-600">
            {((1 - queue.failureRate) * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-gray-500 mt-2">
            {queue.totalProcessed} processed, {queue.totalFailed} failed
          </div>
        </div>
      </div>

      {/* Rate Limit Status */}
      <div className="p-4 bg-white rounded border">
        <h3 className="font-semibold mb-3">Rate Limit</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-sm text-gray-600">This Minute</div>
            <div className="text-lg font-bold">
              {rateLimit.requestsThisMinute} / 60
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">This Hour</div>
            <div className="text-lg font-bold">
              {rateLimit.requestsThisHour} / 1000
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Today</div>
            <div className="text-lg font-bold">
              {rateLimit.dailyUsed} / {rateLimit.dailyLimit}
            </div>
          </div>
          <div>
            <div className="text-sm text-gray-600">Can Request</div>
            <div className={`text-lg font-bold ${
              rateLimit.canMakeRequest ? 'text-green-600' : 'text-red-600'
            }`}>
              {rateLimit.canMakeRequest ? 'Yes' : 'No'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

## Advanced Patterns

### 1. Batch Processing with Queue

```typescript
async function processManyTasks(tasks: Task[]) {
  const results = [];

  // Enqueue all requests
  const promises = tasks.map((task) =>
    enhancedAIService.executeWithFallback(
      'adaptive_duration',
      { task_title: task.title },
      25
    )
  );

  // Wait for all to complete
  const durations = await Promise.allSettled(promises);

  return durations.map((result, idx) => ({
    task: tasks[idx],
    duration: result.status === 'fulfilled' ? result.value : 25,
    failed: result.status === 'rejected',
  }));
}
```

### 2. Reactive Cache Clearing

```typescript
export function useCacheAwareTask(taskId: string) {
  const { data, loading, error, execute } = useAI();

  const updateTask = async (updates: Partial<Task>) => {
    // Execute optimistic update
    const result = await execute('generate_plan', {
      goal: updates.title || '',
    });

    // Clear relevant cache entries to refresh
    enhancedAIService.clearCache();

    return result;
  };

  return { data, loading, error, updateTask };
}
```

### 3. Conditional Fallback Strategy

```typescript
async function getSuggestedDuration(
  taskTitle: string,
  taskHistory: Task[]
): Promise<number> {
  const { isHealthy } = useAIHealth();

  if (!isHealthy) {
    // Use heuristic when AI unavailable
    return estimateFromHistory(taskHistory);
  }

  const duration = await enhancedAIService.executeWithFallback(
    'adaptive_duration',
    { task_title: taskTitle, history: taskHistory },
    estimateFromHistory(taskHistory)
  );

  return duration.recommended_duration;
}

function estimateFromHistory(tasks: Task[]): number {
  if (tasks.length === 0) return 25;

  const avgDuration = tasks
    .filter((t) => t.actualDuration)
    .reduce((sum, t) => sum + (t.actualDuration || 0), 0) / tasks.length;

  return Math.round(avgDuration);
}
```

## Error Handling

### 1. Retry with Exponential Backoff

```typescript
async function executeWithRetry<T>(
  operation: AIOperation,
  data: Record<string, unknown>,
  maxRetries: number = 3
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await enhancedAIService.execute<T>(operation, data);
    } catch (error) {
      lastError = error as Error;

      if (attempt < maxRetries - 1) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}
```

### 2. Graceful Degradation

```typescript
interface AIEnhancedTask extends Task {
  suggestedDuration?: number;
  priority?: number;
}

async function enrichTaskWithAI(task: Task): Promise<AIEnhancedTask> {
  const enriched: AIEnhancedTask = { ...task };

  try {
    const { duration } = await useSuggestDuration(task.title);
    if (duration) {
      enriched.suggestedDuration = duration;
    }
  } catch (error) {
    console.warn('Failed to get duration suggestion:', error);
  }

  try {
    const { duration: priority } = await enhancedAIService.executeWithFallback(
      'task_ranking',
      { tasks: [task] },
      [{ task_id: task.id, priority_score: 0.5, reasoning: 'Default' }]
    );
    if (priority) {
      enriched.priority = priority;
    }
  } catch (error) {
    console.warn('Failed to get priority ranking:', error);
  }

  return enriched;
}
```

## Performance Optimization

### 1. Memoized AI Calls

```typescript
import { useMemo, useCallback } from 'react';

export function useOptimizedAIPlan(goal: string, deadline: string) {
  const { plan, loading, generate } = useGeneratePlan(goal, deadline);

  // Memoize to prevent unnecessary re-renders
  const memoizedPlan = useMemo(() => plan, [plan]);

  const memoizedGenerate = useCallback(() => {
    return generate();
  }, [generate]);

  return { plan: memoizedPlan, loading, generate: memoizedGenerate };
}
```

### 2. Lazy Loading

```typescript
export function TaskDetailsPanel({ taskId }: { taskId: string }) {
  const [expanded, setExpanded] = useState(false);
  const { duration, suggest } = useSuggestDuration(taskTitle);

  const handleExpand = async () => {
    setExpanded(true);
    if (!duration) {
      await suggest();
    }
  };

  return (
    <div>
      <h3>{taskTitle}</h3>
      <button onClick={handleExpand}>
        {expanded ? 'Hide' : 'Show'} Details
      </button>
      {expanded && duration && (
        <div>Suggested: {duration} minutes</div>
      )}
    </div>
  );
}
```

### 3. Request Deduplication

```typescript
const requestCache = new Map<string, Promise<any>>();

async function executeDeduped<T>(
  operation: AIOperation,
  data: Record<string, unknown>
): Promise<T> {
  const key = `${operation}_${JSON.stringify(data)}`;

  if (requestCache.has(key)) {
    return requestCache.get(key)!;
  }

  const promise = enhancedAIService.execute<T>(operation, data);
  requestCache.set(key, promise);

  try {
    return await promise;
  } finally {
    setTimeout(() => requestCache.delete(key), 1000);
  }
}
```

## Summary

The Enhanced AI Service provides a robust foundation for integrating AI capabilities. Choose the pattern that best fits your use case:

- **Simple**: Use hooks and fallbacks
- **Intermediate**: Add metrics monitoring
- **Advanced**: Implement custom retry logic and optimization
