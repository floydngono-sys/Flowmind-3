import { supabase } from '../lib/supabase';

export interface TaskDurationAnalytics {
  id: string;
  taskTitle: string;
  taskCategory?: string;
  completedCount: number;
  avgEstimatedDuration: number;
  avgActualDuration: number;
  minDuration?: number;
  maxDuration?: number;
  stdDeviation: number;
  estimationAccuracy: number;
  lastCompleted?: Date;
}

export interface DurationPrediction {
  id: string;
  taskTitle: string;
  predictedDuration: number;
  confidenceScore: number;
  reasoning: string;
  features: Record<string, any>;
  createdAt: Date;
}

export interface DurationFeedback {
  id: string;
  predictionId?: string;
  actualDuration: number;
  taskId?: string;
  feedbackType: 'accurate' | 'too_optimistic' | 'too_pessimistic';
  userNotes?: string;
  createdAt: Date;
}

interface TaskHistory {
  estimated_duration: number;
  actual_duration: number;
  completed_at?: Date;
  status: string;
}

export class AdaptiveDurationService {
  constructor(private userId: string) {}

  async getTaskDurationAnalytics(taskTitle: string): Promise<TaskDurationAnalytics | null> {
    try {
      const { data, error } = await supabase
        .from('task_duration_analytics')
        .select()
        .eq('user_id', this.userId)
        .eq('task_title', taskTitle)
        .maybeSingle();

      if (error || !data) return null;

      return {
        id: data.id,
        taskTitle: data.task_title,
        taskCategory: data.task_category,
        completedCount: data.completed_count,
        avgEstimatedDuration: data.avg_estimated_duration,
        avgActualDuration: data.avg_actual_duration,
        minDuration: data.min_duration,
        maxDuration: data.max_duration,
        stdDeviation: data.std_deviation,
        estimationAccuracy: data.estimation_accuracy,
        lastCompleted: data.last_completed ? new Date(data.last_completed) : undefined,
      };
    } catch (error) {
      console.error('Error fetching task duration analytics:', error);
      return null;
    }
  }

  async getAllTaskAnalytics(limit: number = 50): Promise<TaskDurationAnalytics[]> {
    try {
      const { data, error } = await supabase
        .from('task_duration_analytics')
        .select()
        .eq('user_id', this.userId)
        .order('completed_count', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        taskTitle: row.task_title,
        taskCategory: row.task_category,
        completedCount: row.completed_count,
        avgEstimatedDuration: row.avg_estimated_duration,
        avgActualDuration: row.avg_actual_duration,
        minDuration: row.min_duration,
        maxDuration: row.max_duration,
        stdDeviation: row.std_deviation,
        estimationAccuracy: row.estimation_accuracy,
        lastCompleted: row.last_completed ? new Date(row.last_completed) : undefined,
      }));
    } catch (error) {
      console.error('Error fetching all task analytics:', error);
      return [];
    }
  }

  async recordTaskCompletion(
    taskId: string,
    taskTitle: string,
    estimatedDuration: number,
    actualDuration: number,
    category?: string
  ): Promise<boolean> {
    try {
      const analytics = await this.getTaskDurationAnalytics(taskTitle);

      if (analytics) {
        const newCount = analytics.completedCount + 1;
        const newAvgEstimated =
          (analytics.avgEstimatedDuration * analytics.completedCount + estimatedDuration) / newCount;
        const newAvgActual =
          (analytics.avgActualDuration * analytics.completedCount + actualDuration) / newCount;

        const newMin = analytics.minDuration ? Math.min(analytics.minDuration, actualDuration) : actualDuration;
        const newMax = analytics.maxDuration ? Math.max(analytics.maxDuration, actualDuration) : actualDuration;

        const accuracy = estimatedDuration > 0 ? 1 - Math.abs(actualDuration - estimatedDuration) / estimatedDuration : 0;
        const newAccuracy = Math.max(0, Math.min(1, (analytics.estimationAccuracy * analytics.completedCount + accuracy) / newCount));

        const { error } = await supabase
          .from('task_duration_analytics')
          .update({
            completed_count: newCount,
            avg_estimated_duration: Math.round(newAvgEstimated),
            avg_actual_duration: Math.round(newAvgActual),
            min_duration: newMin,
            max_duration: newMax,
            estimation_accuracy: newAccuracy,
            task_category: category || null,
            last_completed: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', analytics.id);

        if (error) throw error;
      } else {
        const accuracy = estimatedDuration > 0 ? 1 - Math.abs(actualDuration - estimatedDuration) / estimatedDuration : 0;

        const { error } = await supabase
          .from('task_duration_analytics')
          .insert({
            user_id: this.userId,
            task_title: taskTitle,
            task_category: category || null,
            completed_count: 1,
            avg_estimated_duration: estimatedDuration,
            avg_actual_duration: actualDuration,
            min_duration: actualDuration,
            max_duration: actualDuration,
            estimation_accuracy: Math.max(0, Math.min(1, accuracy)),
            last_completed: new Date().toISOString(),
          });

        if (error) throw error;
      }

      return true;
    } catch (error) {
      console.error('Error recording task completion:', error);
      return false;
    }
  }

  async savePrediction(
    taskTitle: string,
    predictedDuration: number,
    confidence: number,
    reasoning: string,
    features: Record<string, any> = {}
  ): Promise<DurationPrediction | null> {
    try {
      const { data, error } = await supabase
        .from('duration_predictions')
        .insert({
          user_id: this.userId,
          task_title: taskTitle,
          predicted_duration: predictedDuration,
          confidence_score: confidence,
          reasoning: reasoning,
          features: features,
        })
        .select()
        .single();

      if (error) throw error;

      return {
        id: data.id,
        taskTitle: data.task_title,
        predictedDuration: data.predicted_duration,
        confidenceScore: data.confidence_score,
        reasoning: data.reasoning,
        features: data.features || {},
        createdAt: new Date(data.created_at),
      };
    } catch (error) {
      console.error('Error saving prediction:', error);
      return null;
    }
  }

  async recordFeedback(
    actualDuration: number,
    predictionId?: string,
    taskId?: string,
    feedbackType: 'accurate' | 'too_optimistic' | 'too_pessimistic' = 'accurate',
    userNotes?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('duration_feedback')
        .insert({
          user_id: this.userId,
          prediction_id: predictionId || null,
          actual_duration: actualDuration,
          task_id: taskId || null,
          feedback_type: feedbackType,
          user_notes: userNotes || null,
        });

      if (error) throw error;

      if (predictionId) {
        const feedbacks = await this.getFeedbackForPrediction(predictionId);
        if (feedbacks.length > 0) {
          const avgAccuracy = feedbacks.reduce((sum, fb) => {
            const accuracy = fb.feedbackType === 'accurate' ? 1 : fb.feedbackType === 'too_optimistic' ? 0.5 : 0.3;
            return sum + accuracy;
          }, 0) / feedbacks.length;

          await supabase
            .from('duration_predictions')
            .update({
              prediction_accuracy: avgAccuracy,
            })
            .eq('id', predictionId);
        }
      }

      return true;
    } catch (error) {
      console.error('Error recording feedback:', error);
      return false;
    }
  }

  async getFeedbackForPrediction(predictionId: string): Promise<DurationFeedback[]> {
    try {
      const { data, error } = await supabase
        .from('duration_feedback')
        .select()
        .eq('prediction_id', predictionId)
        .eq('user_id', this.userId);

      if (error) throw error;

      return (data || []).map((row) => ({
        id: row.id,
        predictionId: row.prediction_id,
        actualDuration: row.actual_duration,
        taskId: row.task_id,
        feedbackType: row.feedback_type,
        userNotes: row.user_notes,
        createdAt: new Date(row.created_at),
      }));
    } catch (error) {
      console.error('Error fetching feedback:', error);
      return [];
    }
  }

  calculateRecommendedDuration(analytics: TaskDurationAnalytics, taskHistory: TaskHistory[] = []): number {
    if (analytics.completedCount < 1) {
      return 0;
    }

    const recentDurations = taskHistory.slice(-5).map((h) => h.actual_duration);
    const hasRecentData = recentDurations.length >= 2;

    if (hasRecentData) {
      const recentAvg = recentDurations.reduce((a, b) => a + b, 0) / recentDurations.length;
      const trend = recentDurations[recentDurations.length - 1] / (recentDurations[0] || 1);

      if (trend > 1.1) {
        return Math.round(recentAvg * 1.15);
      }
      if (trend < 0.9) {
        return Math.round(recentAvg * 0.85);
      }

      return Math.round(recentAvg);
    }

    return Math.round(analytics.avgActualDuration * 1.1);
  }

  calculateConfidence(analytics: TaskDurationAnalytics): number {
    if (analytics.completedCount < 3) return 0.4;
    if (analytics.completedCount < 10) return 0.6;
    if (analytics.stdDeviation > analytics.avgActualDuration * 0.5) return 0.65;
    if (analytics.estimationAccuracy < 0.6) return 0.7;
    return Math.min(0.95, 0.75 + (analytics.completedCount / 100) * 0.2);
  }

  generateReasoningString(
    analytics: TaskDurationAnalytics,
    confidence: number,
    recommendedDuration: number
  ): string {
    const parts = [];

    if (analytics.completedCount === 1) {
      parts.push(`Based on your single attempt, estimated duration is ${this.formatDuration(recommendedDuration)}`);
    } else {
      parts.push(`Based on ${analytics.completedCount} completions, average actual duration is ${this.formatDuration(analytics.avgActualDuration)}`);

      if (analytics.stdDeviation > analytics.avgActualDuration * 0.3) {
        parts.push('with high variability');
      } else {
        parts.push('with consistent timing');
      }
    }

    if (analytics.estimationAccuracy > 0.75) {
      parts.push(`Your estimates are typically accurate (${Math.round(analytics.estimationAccuracy * 100)}%)`);
    } else if (analytics.estimationAccuracy < 0.6) {
      parts.push(`Your estimates tend to be optimistic (${Math.round(analytics.estimationAccuracy * 100)}%)`);
    }

    return parts.join('. ');
  }

  private formatDuration(seconds: number): string {
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }

  async generateDetailedAnalysis(): Promise<{
    topTasks: TaskDurationAnalytics[];
    averageAccuracy: number;
    mostVariable: TaskDurationAnalytics[];
    improvements: string[];
  }> {
    try {
      const allAnalytics = await this.getAllTaskAnalytics(20);

      const averageAccuracy =
        allAnalytics.length > 0
          ? allAnalytics.reduce((sum, a) => sum + a.estimationAccuracy, 0) / allAnalytics.length
          : 0;

      const mostVariable = allAnalytics
        .filter((a) => a.completedCount >= 3)
        .sort((a, b) => b.stdDeviation - a.stdDeviation)
        .slice(0, 3);

      const improvements: string[] = [];

      if (averageAccuracy < 0.7) {
        improvements.push('Try breaking tasks into smaller, more predictable subtasks');
      }

      if (mostVariable.length > 0) {
        improvements.push(`Tasks like "${mostVariable[0].taskTitle}" have high variability - consider identifying blocking factors`);
      }

      const optimisticTasks = allAnalytics
        .filter((a) => a.avgEstimatedDuration > a.avgActualDuration * 1.3 && a.completedCount >= 3)
        .slice(0, 1);

      if (optimisticTasks.length > 0) {
        improvements.push(`Your estimates for "${optimisticTasks[0].taskTitle}" tend to be optimistic - add 20-30% buffer`);
      }

      return {
        topTasks: allAnalytics.slice(0, 5),
        averageAccuracy,
        mostVariable,
        improvements,
      };
    } catch (error) {
      console.error('Error generating analysis:', error);
      return {
        topTasks: [],
        averageAccuracy: 0,
        mostVariable: [],
        improvements: [],
      };
    }
  }
}
