import type { AIOperation, AIRequest, AIResponse, AIEndpointConfig, EndpointHealth } from './types';
import type { IAIEndpoint } from './AIEndpoint';
import { InferenceEndpoint, PlanGenerationEndpoint } from './AIEndpoint';
import { OperationAwareCacheStrategy } from './CacheStrategy';
import { RequestQueue } from './RequestQueue';
import { RateLimiter } from './RateLimiter';

export class EnhancedAIService {
  private endpoints: IAIEndpoint[] = [];
  private activeEndpoints: Map<AIOperation, IAIEndpoint> = new Map();
  private cache: OperationAwareCacheStrategy;
  private queue: RequestQueue;
  private rateLimiter: RateLimiter;
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private responseCallbacks: Map<string, (response: AIResponse) => void> = new Map();

  constructor() {
    this.cache = new OperationAwareCacheStrategy();
    this.queue = new RequestQueue();
    this.rateLimiter = new RateLimiter({
      requestsPerMinute: 60,
      requestsPerHour: 1000,
      tokenLimitPerDay: 100000,
      burstSize: 10,
    });

    this.initializeEndpoints();
    this.setupQueueHandlers();
    this.startHealthChecks();
  }

  private initializeEndpoints(): void {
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

    const planConfig: AIEndpointConfig = {
      name: 'plan-generation',
      priority: 2,
      enabled: true,
      timeout: 45000,
      retries: 2,
      supportedOperations: ['generate_plan', 'goal_breakdown', 'deadline_estimation'],
    };

    this.endpoints = [
      new InferenceEndpoint(inferenceConfig),
      new PlanGenerationEndpoint(planConfig),
    ];

    this.selectEndpointsForOperations();
  }

  private selectEndpointsForOperations(): void {
    for (const endpoint of this.endpoints) {
      for (const operation of endpoint.config.supportedOperations) {
        if (!this.activeEndpoints.has(operation) || endpoint.config.priority > (this.activeEndpoints.get(operation)?.config.priority || 0)) {
          this.activeEndpoints.set(operation, endpoint);
        }
      }
    }
  }

  private setupQueueHandlers(): void {
    for (const operation of [
      'generate_plan',
      'adaptive_duration',
      'task_ranking',
      'natural_language',
      'work_style',
      'goal_breakdown',
      'session_analysis',
      'deadline_estimation',
    ] as AIOperation[]) {
      this.queue.registerHandler(operation, async (item) => {
        const endpoint = this.activeEndpoints.get(operation);
        if (!endpoint) {
          throw new Error(`No endpoint available for operation: ${operation}`);
        }

        const response = await endpoint.execute(item.request);
        const callback = this.responseCallbacks.get(item.id);
        if (callback) {
          callback(response);
        }
      });
    }
  }

  private startHealthChecks(): void {
    this.healthCheckInterval = setInterval(async () => {
      for (const endpoint of this.endpoints) {
        try {
          await endpoint.checkHealth();
        } catch (error) {
          console.error(`Health check failed for ${endpoint.name}:`, error);
        }
      }
      this.selectEndpointsForOperations();
    }, 5 * 60 * 1000);
  }

  async execute<T>(
    operation: AIOperation,
    data: Record<string, unknown>,
    metadata?: Record<string, unknown>
  ): Promise<T> {
    const cacheKey = this.getCacheKey(operation, data);

    const cached = this.cache.get<T>(cacheKey);
    if (cached !== null) {
      return cached;
    }

    const limiterStatus = this.rateLimiter.getStatus();
    if (!limiterStatus.canMakeRequest) {
      const waitTime = this.rateLimiter.getWaitTime();
      throw new Error(
        `Rate limit exceeded. Please wait ${Math.ceil(waitTime / 1000)} seconds before making another request.`
      );
    }

    const request: AIRequest = {
      operation,
      data,
      metadata,
    };

    return new Promise((resolve, reject) => {
      const requestId = this.queue.enqueue(request, 5, 3);

      this.responseCallbacks.set(requestId, (response: AIResponse) => {
        this.responseCallbacks.delete(requestId);

        if (response.success) {
          this.cache.set<T>(cacheKey, response.data as T);
          this.rateLimiter.recordRequest(response.tokens?.total || 1);
          resolve(response.data as T);
        } else {
          reject(new Error(response.error || 'AI request failed'));
        }
      });

      setTimeout(() => {
        if (this.responseCallbacks.has(requestId)) {
          this.responseCallbacks.delete(requestId);
          reject(new Error('AI request timeout'));
        }
      }, 90000);
    });
  }

  async executeWithFallback<T>(
    operation: AIOperation,
    data: Record<string, unknown>,
    fallbackValue: T
  ): Promise<T> {
    try {
      return await this.execute<T>(operation, data);
    } catch (error) {
      console.warn(`AI operation failed, using fallback:`, error);
      return fallbackValue;
    }
  }

  private getCacheKey(operation: string, params: unknown): string {
    return `${operation}_${JSON.stringify(params)}`;
  }

  getHealth(): EndpointHealth[] {
    return this.endpoints.map((ep) => ep.health);
  }

  getEndpointStatus(): {
    name: string;
    enabled: boolean;
    health: string;
    supportedOperations: AIOperation[];
  }[] {
    return this.endpoints.map((ep) => ({
      name: ep.name,
      enabled: ep.config.enabled,
      health: ep.health.status,
      supportedOperations: ep.config.supportedOperations,
    }));
  }

  getCacheStats() {
    return this.cache.getStats();
  }

  getQueueStats() {
    return this.queue.getStats();
  }

  getRateLimitStatus() {
    return this.rateLimiter.getStatus();
  }

  clearCache(): void {
    this.cache.clear();
  }

  setRateLimitConfig(config: {
    requestsPerMinute?: number;
    requestsPerHour?: number;
    tokenLimitPerDay?: number;
    burstSize?: number;
  }): void {
    const current = this.rateLimiter.getStatus();
    this.rateLimiter = new RateLimiter({
      requestsPerMinute: config.requestsPerMinute || current.requestsThisMinute,
      requestsPerHour: config.requestsPerHour || 1000,
      tokenLimitPerDay: config.tokenLimitPerDay || 100000,
      burstSize: config.burstSize || 10,
    });
  }

  getActiveEndpoint(operation: AIOperation): string {
    const endpoint = this.activeEndpoints.get(operation);
    return endpoint?.name || 'none';
  }

  async cleanup(): Promise<void> {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    this.queue.clear();
    this.responseCallbacks.clear();
    this.cache.clear();
  }
}

export const enhancedAIService = new EnhancedAIService();
