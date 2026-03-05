# Enhanced AI Service Architecture Guide

This guide explains the new multi-endpoint AI service abstraction layer with advanced request handling, caching, and rate limiting.

## Overview

The Enhanced AI Service provides:
- **Multiple Endpoints**: Support for different AI providers/models
- **Intelligent Routing**: Automatic endpoint selection based on health and operation
- **Request Queuing**: Asynchronous request processing with priority support
- **Advanced Caching**: Operation-aware, LRU cache with per-operation TTLs
- **Rate Limiting**: Token bucket algorithm with daily limits
- **Health Monitoring**: Continuous health checks with automatic failover
- **Comprehensive Analytics**: Detailed metrics tracking and usage logs

## Architecture

### Core Components

#### 1. Types (`services/ai/types.ts`)
Defines all TypeScript interfaces:
```typescript
- AIOperation: Define all supported AI operations
- AIRequest/AIResponse: Request/response contracts
- EndpointHealth: Endpoint status tracking
- CacheEntry: Cache metadata
- RateLimitConfig: Rate limiting configuration
```

#### 2. Endpoints (`services/ai/AIEndpoint.ts`)
Abstract endpoint pattern:
```typescript
- IAIEndpoint: Interface for all endpoints
- BaseAIEndpoint: Common functionality
- InferenceEndpoint: For inference operations
- PlanGenerationEndpoint: For plan generation
```

#### 3. Caching (`services/ai/CacheStrategy.ts`)
Two cache implementations:
```typescript
- LRUCache: Basic LRU with configurable TTL
- OperationAwareCacheStrategy: Per-operation caching with different TTLs
```

#### 4. Request Queue (`services/ai/RequestQueue.ts`)
Asynchronous request processing:
```typescript
- Enqueue with priority
- Configurable concurrency
- Automatic retry with exponential backoff
- Request handler registration
```

#### 5. Rate Limiting (`services/ai/RateLimiter.ts`)
Token bucket algorithm:
```typescript
- Per-minute request limits
- Per-hour request limits
- Daily token limits
- Burst capacity
```

#### 6. Enhanced Service (`services/ai/EnhancedAIService.ts`)
Main coordinator:
```typescript
- Execute requests with caching
- Automatic endpoint selection
- Health monitoring
- Fallback support
```

## Operation Flow

```
1. User calls execute() or useAI hook
   ↓
2. Check rate limit - if exceeded, return error
   ↓
3. Check cache - if hit, return cached data
   ↓
4. Enqueue request with priority
   ↓
5. Select best endpoint based on:
   - Operation support
   - Health status
   - Priority/configuration
   ↓
6. Execute request on endpoint
   ↓
7. Handle response:
   - On success: Cache & return
   - On failure: Retry with backoff
   - On error: Log & propagate
   ↓
8. Log usage metrics & update health
```

## Usage Examples

### Basic Usage

```typescript
import { enhancedAIService } from './services/ai/EnhancedAIService';

// Direct execution
const plan = await enhancedAIService.execute('generate_plan', {
  goal: 'Learn React',
  deadline: '2024-12-31',
});

// With fallback
const duration = await enhancedAIService.executeWithFallback(
  'adaptive_duration',
  { task_title: 'Code review' },
  25 // fallback: 25 minutes
);
```

### React Hooks

```typescript
import { useAI, useGeneratePlan, useSuggestDuration } from './hooks/useAI';

function MyComponent() {
  // Generic hook
  const { data, loading, error, execute } = useAI();

  // Specialized hooks
  const { plan, loading: planLoading, generate } = useGeneratePlan(goal);
  const { duration, confidence, suggest } = useSuggestDuration(taskTitle);

  return (
    <>
      <button onClick={generate} disabled={planLoading}>
        Generate Plan
      </button>
      {plan && <PlanDisplay plan={plan} />}
    </>
  );
}
```

### Health Monitoring

```typescript
import { useAIHealth, useAIMetrics } from './hooks/useAI';

function HealthDashboard() {
  const { health, isHealthy, isDegraded } = useAIHealth();
  const { cache, queue, rateLimit } = useAIMetrics();

  return (
    <div>
      <h3>Endpoint Health</h3>
      {health.map((h) => (
        <div key={h.name}>
          {h.name}: {h.status} (avg response: {h.responseTime}ms)
        </div>
      ))}

      <h3>Cache Stats</h3>
      <p>Hit Rate: {(cache.hitRate * 100).toFixed(1)}%</p>
      <p>Memory: {(cache.memoryUsed / 1024).toFixed(2)} KB</p>

      <h3>Rate Limit</h3>
      <p>Tokens Available: {rateLimit.tokensAvailable}</p>
      <p>Daily Used: {rateLimit.dailyUsed} / {rateLimit.dailyLimit}</p>
    </div>
  );
}
```

## Configuration

### Rate Limiting

```typescript
enhancedAIService.setRateLimitConfig({
  requestsPerMinute: 60,
  requestsPerHour: 1000,
  tokenLimitPerDay: 100000,
  burstSize: 10,
});
```

### Endpoint Configuration

Endpoints are configured in `EnhancedAIService`:

```typescript
const inferenceConfig: AIEndpointConfig = {
  name: 'inference',
  priority: 1,
  enabled: true,
  timeout: 30000,
  retries: 3,
  supportedOperations: [
    'adaptive_duration',
    'task_ranking',
    'natural_language',
    'work_style',
    'session_analysis',
  ],
};
```

## Supported Operations

1. **generate_plan** - Decompose goals into subtasks
2. **adaptive_duration** - Recommend task duration
3. **task_ranking** - Prioritize tasks intelligently
4. **natural_language** - Parse text into structured tasks
5. **work_style** - Detect user work patterns
6. **goal_breakdown** - Break down complex goals
7. **session_analysis** - Analyze work sessions
8. **deadline_estimation** - Estimate realistic deadlines

## Cache Strategy

### Operation TTLs

```
- generate_plan: 30 minutes (plans are relatively stable)
- adaptive_duration: 5 minutes (user behavior changes)
- task_ranking: 2 minutes (tasks/context change frequently)
- natural_language: 10 minutes (same text = same parsing)
- work_style: 1 hour (long-term pattern)
- goal_breakdown: 30 minutes (similar to plan generation)
- session_analysis: 15 minutes (session data updates)
- deadline_estimation: 5 minutes (estimates can change)
```

### Cache Key Format

```
{operation}_{json_hash(params)}
```

Example:
```
generate_plan_{"goal":"Learn React","deadline":"2024-12-31"}
```

## Request Queue

### Priority System

- Higher priority: Processed first
- Default priority: 5 (0-10 scale)
- Ties broken by timestamp (FIFO)

### Concurrency

- Max concurrent requests: 3
- Prevents overwhelming endpoints
- Configurable via queue settings

### Retry Strategy

```
- Max retries: 3 (configurable per request)
- Backoff: exponential (1s, 2s, 4s, 8s, ...)
- Max wait: 30 seconds per backoff
```

## Rate Limiting

### Token Bucket Algorithm

```
- Tokens refill over time based on requestsPerMinute
- Requests consume tokens equal to total_tokens in response
- Burst capacity allows short spikes
- Daily limit prevents abuse
```

### Status Tracking

```typescript
const status = enhancedAIService.getRateLimitStatus();
// {
//   tokensAvailable: 8,
//   dailyUsed: 50000,
//   dailyLimit: 100000,
//   requestsThisMinute: 5,
//   requestsThisHour: 120,
//   canMakeRequest: true
// }
```

## Health Monitoring

### Health Checks

- Run every 5 minutes
- Test each endpoint
- Update health status
- Track response times and error rates

### Health Status

```
- healthy: 0-5% error rate
- degraded: 5-20% error rate
- offline: 20%+ error rate or timeout
```

### Automatic Failover

When an endpoint becomes degraded:
1. Reduce its priority
2. Route to healthy endpoints
3. Continue monitoring
4. Restore when healthy

## Metrics & Analytics

### Cache Metrics

```typescript
const stats = enhancedAIService.getCacheStats();
// {
//   hitCount: 234,
//   missCount: 45,
//   hitRate: 0.84,
//   size: 28,
//   memoryUsed: 45621
// }
```

### Queue Metrics

```typescript
const stats = enhancedAIService.getQueueStats();
// {
//   queueSize: 2,
//   activeRequests: 3,
//   totalProcessed: 1245,
//   totalFailed: 3,
//   failureRate: 0.0024
// }
```

### Usage Logging

Automatic logging to `ai_usage_logs` table:
```sql
- user_id
- operation_type
- endpoint_name
- model
- prompt_tokens
- completion_tokens
- total_tokens
- cost_usd
- response_time_ms
- status (success/failed)
- error_message
```

## Error Handling

### Graceful Degradation

All operations have fallback values:

```typescript
// Returns default if operation fails
const duration = await enhancedAIService.executeWithFallback(
  'adaptive_duration',
  params,
  25 // Fallback to 25 minutes
);
```

### Error Types

```
- RateLimitExceeded: Wait before retrying
- EndpointOffline: All endpoints unavailable
- Timeout: Request took too long
- InvalidOperation: Operation not supported
- RequestCancelled: User cancelled request
```

## Performance Tips

1. **Reuse Hooks**: Don't create new hooks in every render
2. **Cache Results**: Leverage automatic caching
3. **Batch Operations**: Queue multiple requests
4. **Monitor Metrics**: Check cache hit rate
5. **Adjust TTLs**: Tune cache duration per use case

## Backward Compatibility

Old code continues to work:

```typescript
import { aiService } from './services/AIService';

// Still works - delegated to enhanced service
const plan = await aiService.generatePlan(goal);
```

All existing code automatically benefits from:
- Advanced caching
- Request queuing
- Rate limiting
- Health monitoring

## Troubleshooting

### Cache Not Working

1. Check cache hit rate: `getCacheStats()`
2. Verify TTL for operation
3. Clear cache if needed: `clearCache()`

### Rate Limit Exceeded

1. Check `getRateLimitStatus()`
2. Wait for token refill (per-minute limit)
3. Check daily usage
4. Implement backoff in application

### Endpoints Offline

1. Check `getHealth()`
2. Verify Supabase functions deployed
3. Check network connectivity
4. Monitor error rate in logs

### Queue Pile-up

1. Check `getQueueStats()`
2. Verify endpoints are responding
3. Reduce request volume
4. Clear queue if stuck

## Database Schema

### ai_usage_logs

Track all AI operations:

```sql
CREATE TABLE ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  operation_type text NOT NULL,
  endpoint_name text NOT NULL,
  model text NOT NULL,
  prompt_tokens integer DEFAULT 0,
  completion_tokens integer DEFAULT 0,
  total_tokens integer DEFAULT 0,
  cost_usd numeric DEFAULT 0,
  response_time_ms integer,
  status text CHECK (status IN ('success', 'failed')),
  error_message text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_ai_usage_user ON ai_usage_logs(user_id);
CREATE INDEX idx_ai_usage_operation ON ai_usage_logs(operation_type);
CREATE INDEX idx_ai_usage_created ON ai_usage_logs(created_at DESC);
```

## API Reference

### EnhancedAIService

```typescript
// Execute with caching
execute<T>(operation, data, metadata?): Promise<T>

// Execute with fallback
executeWithFallback<T>(operation, data, fallback): Promise<T>

// Get endpoint health
getHealth(): EndpointHealth[]

// Get endpoint status
getEndpointStatus(): {...}[]

// Get cache statistics
getCacheStats(): CacheStats

// Get queue statistics
getQueueStats(): QueueStats

// Get rate limit status
getRateLimitStatus(): RateLimitStatus

// Clear cache
clearCache(): void

// Configure rate limiting
setRateLimitConfig(config): void

// Get active endpoint for operation
getActiveEndpoint(operation): string

// Cleanup
cleanup(): Promise<void>
```

### Hooks

```typescript
// Generic hook
useAI<T>(options?): UseAIResult<T>

// Health monitoring
useAIHealth(): HealthStatus

// Metrics dashboard
useAIMetrics(): MetricsStatus

// Specialized hooks
useGeneratePlan(goal, deadline?)
useSuggestDuration(taskTitle, history?)
useRankTasks(tasks, context?)
useParseTaskFromText(text)
useDetectWorkStyle(sessionData)
```

## Future Enhancements

1. **Custom Endpoints**: Add new endpoint implementations
2. **Model Selection**: Let users choose AI models
3. **Cost Tracking**: Per-operation cost analysis
4. **Advanced Analytics**: Dashboard with insights
5. **Distributed Caching**: Share cache across tabs
6. **Offline Mode**: Fallbacks for offline operations
