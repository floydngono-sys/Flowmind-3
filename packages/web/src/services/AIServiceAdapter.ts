import { enhancedAIService } from './ai/EnhancedAIService';
import type {
  AIPlanResponse,
  DurationRecommendation,
  TaskRanking,
  ParsedTask,
} from './AIService';

export class AIServiceAdapter {
  async generatePlan(goal: string, deadline?: string): Promise<AIPlanResponse> {
    return enhancedAIService.executeWithFallback(
      'generate_plan',
      { goal, deadline: deadline || null },
      { subtasks: [] }
    );
  }

  async suggestDuration(taskTitle: string, taskHistory: unknown[]): Promise<DurationRecommendation> {
    return enhancedAIService.executeWithFallback(
      'adaptive_duration',
      { task_title: taskTitle, history: taskHistory },
      {
        recommended_duration: 25,
        confidence: 0.5,
        reasoning: 'Standard pomodoro duration',
      }
    );
  }

  async rankTasksByPriority(
    tasks: Array<{ id: string; title: string; tags?: string[] }>,
    context?: { current_time: string; recent_completion_rate: number }
  ): Promise<TaskRanking[]> {
    const result = await enhancedAIService.executeWithFallback(
      'task_ranking',
      { tasks, context },
      tasks.map((task, idx) => ({
        task_id: task.id,
        priority_score: 1 - idx * 0.1,
        reasoning: 'Default ranking',
      }))
    );

    return result.map((item: any) => ({
      task_id: item.task_id,
      priority_score: item.priority_score,
      reasoning: item.reasoning,
    }));
  }

  async parseTaskFromText(text: string): Promise<ParsedTask[]> {
    const result = await enhancedAIService.executeWithFallback(
      'natural_language',
      { text },
      [{ title: text, estimated_duration: 25 }]
    );

    return result.map((item: any) => ({
      title: item.title,
      estimated_duration: item.estimated_duration,
      category: item.category,
      priority: item.priority as 'high' | 'medium' | 'low',
    }));
  }

  async detectWorkStyle(sessionData: unknown[]): Promise<{ style: string; recommendation: string }> {
    return enhancedAIService.executeWithFallback(
      'work_style',
      { sessions: sessionData },
      {
        style: 'balanced',
        recommendation: 'Use standard pomodoro technique',
      }
    );
  }

  clearCache(): void {
    enhancedAIService.clearCache();
  }

  getMetrics() {
    return {
      cache: enhancedAIService.getCacheStats(),
      queue: enhancedAIService.getQueueStats(),
      rateLimit: enhancedAIService.getRateLimitStatus(),
      health: enhancedAIService.getHealth(),
    };
  }
}

export const aiServiceAdapter = new AIServiceAdapter();
