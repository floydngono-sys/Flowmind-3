import { supabase } from '../../lib/supabase';
import type { AIOperation, AIRequest, AIResponse, AIEndpointConfig, EndpointHealth } from './types';

export interface IAIEndpoint {
  name: string;
  config: AIEndpointConfig;
  health: EndpointHealth;
  execute(request: AIRequest): Promise<AIResponse>;
  checkHealth(): Promise<void>;
  supportOperation(operation: AIOperation): boolean;
}

export abstract class BaseAIEndpoint implements IAIEndpoint {
  name: string;
  config: AIEndpointConfig;
  health: EndpointHealth;
  protected baseUrl: string;
  protected anonKey: string;

  constructor(config: AIEndpointConfig) {
    this.name = config.name;
    this.config = config;
    this.baseUrl = import.meta.env.VITE_SUPABASE_URL || '';
    this.anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

    this.health = {
      name: config.name,
      status: 'healthy',
      lastChecked: new Date(),
      responseTime: 0,
      errorRate: 0,
      successCount: 0,
      failureCount: 0,
    };
  }

  abstract execute(request: AIRequest): Promise<AIResponse>;

  supportOperation(operation: AIOperation): boolean {
    return this.config.supportedOperations.includes(operation);
  }

  async checkHealth(): Promise<void> {
    const startTime = Date.now();
    try {
      await this.healthCheck();
      this.health.status = 'healthy';
      this.health.responseTime = Date.now() - startTime;
      this.health.lastChecked = new Date();

      if (this.health.successCount + this.health.failureCount > 0) {
        const totalRequests = this.health.successCount + this.health.failureCount;
        this.health.errorRate = this.health.failureCount / totalRequests;
      }

      if (this.health.errorRate > 0.2) {
        this.health.status = 'degraded';
      }
    } catch (error) {
      this.health.status = 'offline';
      this.health.responseTime = Date.now() - startTime;
      this.health.lastChecked = new Date();
      this.health.failureCount++;
    }
  }

  protected abstract healthCheck(): Promise<void>;

  protected async logUsage(
    userId: string,
    operation: AIOperation,
    promptTokens: number,
    completionTokens: number,
    model: string,
    responseTimeMs: number,
    status: 'success' | 'failed',
    errorMessage?: string
  ): Promise<void> {
    try {
      const totalTokens = promptTokens + completionTokens;
      const costUsd = (totalTokens / 1000000) * 0.15;

      await supabase.from('ai_usage_logs').insert({
        user_id: userId,
        operation_type: operation,
        endpoint_name: this.name,
        model,
        prompt_tokens: promptTokens,
        completion_tokens: completionTokens,
        total_tokens: totalTokens,
        cost_usd: costUsd,
        response_time_ms: responseTimeMs,
        status,
        error_message: errorMessage,
      });

      if (status === 'success') {
        this.health.successCount++;
      } else {
        this.health.failureCount++;
      }
    } catch (error) {
      console.error('Failed to log AI usage:', error);
    }
  }

  protected async getUserId(): Promise<string | null> {
    try {
      const { data } = await supabase.auth.getUser();
      return data.user?.id || null;
    } catch {
      return null;
    }
  }

  protected buildHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${this.anonKey}`,
      'User-Agent': 'FlowMind-AIService/1.0',
    };
  }

  protected async makeRequest<T>(
    url: string,
    method: string = 'POST',
    body?: unknown,
    timeout: number = this.config.timeout
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method,
        headers: this.buildHeaders(),
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class InferenceEndpoint extends BaseAIEndpoint {
  async execute(request: AIRequest): Promise<AIResponse> {
    const startTime = Date.now();

    try {
      if (!this.config.enabled) {
        throw new Error('Endpoint is disabled');
      }

      const result = await this.makeRequest<any>(
        `${this.baseUrl}/functions/v1/ai-inference`,
        'POST',
        {
          operation: request.operation,
          data: request.data,
        },
        this.config.timeout
      );

      const userId = await this.getUserId();
      const responseTime = Date.now() - startTime;

      if (userId) {
        await this.logUsage(
          userId,
          request.operation,
          result.tokens?.prompt || 0,
          result.tokens?.completion || 0,
          result.model || 'gpt-4o-mini',
          responseTime,
          'success'
        );
      }

      return {
        success: true,
        data: result.result || result.data,
        tokens: result.tokens,
        model: result.model || 'gpt-4o-mini',
        timestamp: Date.now(),
        endpoint: this.name,
      };
    } catch (error) {
      const userId = await this.getUserId();
      const responseTime = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';

      if (userId) {
        await this.logUsage(
          userId,
          request.operation,
          0,
          0,
          'gpt-4o-mini',
          responseTime,
          'failed',
          errorMsg
        );
      }

      throw error;
    }
  }

  protected async healthCheck(): Promise<void> {
    await this.makeRequest(
      `${this.baseUrl}/functions/v1/ai-inference`,
      'POST',
      {
        operation: 'health_check',
        data: {},
      },
      5000
    );
  }
}

export class PlanGenerationEndpoint extends BaseAIEndpoint {
  async execute(request: AIRequest): Promise<AIResponse> {
    const startTime = Date.now();

    try {
      if (!this.config.enabled) {
        throw new Error('Endpoint is disabled');
      }

      const result = await this.makeRequest<any>(
        `${this.baseUrl}/functions/v1/generate-plan`,
        'POST',
        request.data,
        this.config.timeout
      );

      const userId = await this.getUserId();
      const responseTime = Date.now() - startTime;

      if (userId) {
        await this.logUsage(
          userId,
          'generate_plan',
          result.tokens?.prompt || 0,
          result.tokens?.completion || 0,
          result.model || 'gpt-4-turbo',
          responseTime,
          'success'
        );
      }

      return {
        success: true,
        data: result,
        tokens: result.tokens,
        model: result.model || 'gpt-4-turbo',
        timestamp: Date.now(),
        endpoint: this.name,
      };
    } catch (error) {
      const userId = await this.getUserId();
      const responseTime = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';

      if (userId) {
        await this.logUsage(
          userId,
          'generate_plan',
          0,
          0,
          'gpt-4-turbo',
          responseTime,
          'failed',
          errorMsg
        );
      }

      throw error;
    }
  }

  protected async healthCheck(): Promise<void> {
    await this.makeRequest(
      `${this.baseUrl}/functions/v1/generate-plan`,
      'POST',
      { goal: 'health check', deadline: null },
      5000
    );
  }
}
