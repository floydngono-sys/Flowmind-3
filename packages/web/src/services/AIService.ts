import { aiServiceAdapter } from './AIServiceAdapter';

export interface AIPlanResponse {
  subtasks: Array<{
    title: string;
    estimated_duration: number;
    order: number;
    micro_steps?: string[];
    priority?: 'high' | 'medium' | 'low';
    micro_instructions?: string;
  }>;
}

export interface DurationRecommendation {
  recommended_duration: number;
  confidence: number;
  reasoning: string;
}

export interface TaskRanking {
  task_id: string;
  priority_score: number;
  reasoning: string;
}

export interface ParsedTask {
  title: string;
  estimated_duration?: number;
  category?: string;
  priority?: 'high' | 'medium' | 'low';
}

export class AIService {
  async generatePlan(goal: string, deadline?: string): Promise<AIPlanResponse> {
    return aiServiceAdapter.generatePlan(goal, deadline);
  }

  async suggestDuration(taskTitle: string, taskHistory: unknown[]): Promise<DurationRecommendation> {
    return aiServiceAdapter.suggestDuration(taskTitle, taskHistory);
  }

  async rankTasksByPriority(
    tasks: Array<{ id: string; title: string; tags?: string[] }>,
    context?: { current_time: string; recent_completion_rate: number }
  ): Promise<TaskRanking[]> {
    return aiServiceAdapter.rankTasksByPriority(tasks, context);
  }

  async parseTaskFromText(text: string): Promise<ParsedTask[]> {
    return aiServiceAdapter.parseTaskFromText(text);
  }

  async detectWorkStyle(sessionData: unknown[]): Promise<{ style: string; recommendation: string }> {
    return aiServiceAdapter.detectWorkStyle(sessionData);
  }

  clearCache(): void {
    aiServiceAdapter.clearCache();
  }

  getMetrics() {
    return aiServiceAdapter.getMetrics();
  }
}

export const aiService = new AIService();
