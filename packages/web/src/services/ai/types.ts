export type AIOperation =
  | 'generate_plan'
  | 'adaptive_duration'
  | 'task_ranking'
  | 'natural_language'
  | 'work_style'
  | 'goal_breakdown'
  | 'session_analysis'
  | 'deadline_estimation';

export interface AIRequest {
  operation: AIOperation;
  data: Record<string, unknown>;
  userId?: string;
  metadata?: Record<string, unknown>;
}

export interface AIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  tokens?: {
    prompt: number;
    completion: number;
    total: number;
  };
  model?: string;
  timestamp: number;
  endpoint: string;
}

export interface EndpointHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'offline';
  lastChecked: Date;
  responseTime: number;
  errorRate: number;
  successCount: number;
  failureCount: number;
}

export interface AIEndpointConfig {
  name: string;
  priority: number;
  enabled: boolean;
  timeout: number;
  retries: number;
  supportedOperations: AIOperation[];
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  hits: number;
  model: string;
  endpoint: string;
}

export interface AIUsageLog {
  id?: string;
  user_id: string;
  operation_type: AIOperation;
  endpoint_name: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  response_time_ms: number;
  status: 'success' | 'failed';
  error_message?: string;
  timestamp?: string;
}

export interface RequestQueueItem {
  id: string;
  request: AIRequest;
  priority: number;
  timestamp: number;
  retries: number;
  maxRetries: number;
}

export interface RateLimitConfig {
  requestsPerMinute: number;
  requestsPerHour: number;
  tokenLimitPerDay: number;
  burstSize: number;
}
