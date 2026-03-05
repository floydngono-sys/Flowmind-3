import { supabase } from '../lib/supabase';

export interface ProgressPrediction {
  id: string;
  user_id: string;
  task_id: string;
  goal_planning_state_id: string | null;
  completion_likelihood: number;
  confidence_score: number;
  predicted_completion_date: string | null;
  suggested_deadline_adjustment: string | null;
  similar_tasks_analyzed: number;
  analysis_factors: any[];
  prediction_reasoning: string | null;
  created_at: string;
  updated_at: string;
}

export interface RiskFactor {
  id: string;
  user_id: string;
  prediction_id: string;
  task_id: string;
  factor_type: 'scope_creep' | 'time_estimation' | 'dependency' | 'complexity' | 'resource' | 'historical_pattern' | 'workload' | 'other';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  impact_score: number;
  mitigation_suggestion: string | null;
  is_actionable: boolean;
  created_at: string;
}

export interface HistoricalPattern {
  id: string;
  user_id: string;
  pattern_key: string;
  category: string | null;
  task_title_pattern: string | null;
  total_tasks: number;
  completed_tasks: number;
  completion_rate: number;
  avg_estimated_duration: number;
  avg_actual_duration: number;
  duration_accuracy: number;
  common_blockers: any[];
  success_factors: any[];
  typical_deadline_miss_days: number;
  last_updated: string;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  duration: number;
  remaining_time?: number;
  status: string;
  category?: string;
  created_at: string;
  priority?: number;
  is_goal?: boolean;
  parent_goal_id?: string;
}

export interface PredictionResult {
  prediction: ProgressPrediction;
  riskFactors: RiskFactor[];
  historicalContext: HistoricalPattern | null;
}

class ProgressPredictionService {
  async generatePrediction(
    taskId: string,
    userId: string,
    goalPlanningStateId?: string | null
  ): Promise<PredictionResult | null> {
    try {
      const { data: task, error: taskError } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .maybeSingle();

      if (taskError || !task) {
        console.error('Error fetching task:', taskError);
        return null;
      }

      const historicalPattern = await this.getHistoricalPattern(userId, task.category);

      const { data: similarTasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'completed')
        .limit(50);

      const aiAnalysis = await this.performAIAnalysis(task, historicalPattern, similarTasks || []);

      const { data: prediction, error: predictionError } = await supabase
        .from('progress_predictions')
        .insert({
          user_id: userId,
          task_id: taskId,
          goal_planning_state_id: goalPlanningStateId,
          completion_likelihood: aiAnalysis.completionLikelihood,
          confidence_score: aiAnalysis.confidenceScore,
          predicted_completion_date: aiAnalysis.predictedCompletionDate,
          suggested_deadline_adjustment: aiAnalysis.suggestedDeadlineAdjustment,
          similar_tasks_analyzed: similarTasks?.length || 0,
          analysis_factors: aiAnalysis.analysisFactors,
          prediction_reasoning: aiAnalysis.reasoning
        })
        .select()
        .single();

      if (predictionError || !prediction) {
        console.error('Error creating prediction:', predictionError);
        return null;
      }

      const riskFactors: RiskFactor[] = [];
      for (const risk of aiAnalysis.riskFactors) {
        const { data: riskFactor } = await supabase
          .from('risk_factors')
          .insert({
            user_id: userId,
            prediction_id: prediction.id,
            task_id: taskId,
            factor_type: risk.type,
            severity: risk.severity,
            title: risk.title,
            description: risk.description,
            impact_score: risk.impactScore,
            mitigation_suggestion: risk.mitigation,
            is_actionable: risk.isActionable
          })
          .select()
          .single();

        if (riskFactor) {
          riskFactors.push(riskFactor);
        }
      }

      return {
        prediction,
        riskFactors,
        historicalContext: historicalPattern
      };
    } catch (error) {
      console.error('Error generating prediction:', error);
      return null;
    }
  }

  private async getHistoricalPattern(userId: string, category?: string): Promise<HistoricalPattern | null> {
    if (!category) return null;

    const { data } = await supabase
      .from('historical_task_patterns')
      .select('*')
      .eq('user_id', userId)
      .eq('pattern_key', category.toLowerCase())
      .maybeSingle();

    return data;
  }

  private async performAIAnalysis(
    task: Task,
    historicalPattern: HistoricalPattern | null,
    similarTasks: Task[]
  ): Promise<{
    completionLikelihood: number;
    confidenceScore: number;
    predictedCompletionDate: string | null;
    suggestedDeadlineAdjustment: string | null;
    analysisFactors: any[];
    reasoning: string;
    riskFactors: Array<{
      type: RiskFactor['factor_type'];
      severity: RiskFactor['severity'];
      title: string;
      description: string;
      impactScore: number;
      mitigation: string;
      isActionable: boolean;
    }>;
  }> {
    const analysisFactors = [];
    const riskFactors = [];
    let completionLikelihood = 70;
    let confidenceScore = 50;

    if (historicalPattern) {
      analysisFactors.push({
        type: 'historical_data',
        value: historicalPattern.completion_rate,
        description: `Historical completion rate: ${historicalPattern.completion_rate.toFixed(1)}%`
      });

      completionLikelihood = historicalPattern.completion_rate;
      confidenceScore += 20;

      if (historicalPattern.completion_rate < 60) {
        riskFactors.push({
          type: 'historical_pattern' as const,
          severity: 'high' as const,
          title: 'Low Historical Success Rate',
          description: `Similar tasks in the "${task.category}" category have only a ${historicalPattern.completion_rate.toFixed(0)}% completion rate based on ${historicalPattern.total_tasks} past tasks.`,
          impactScore: 100 - historicalPattern.completion_rate,
          mitigation: 'Consider breaking this task into smaller, more manageable subtasks. Review what caused similar tasks to fail.',
          isActionable: true
        });
      }

      const durationAccuracy = (historicalPattern.avg_actual_duration / historicalPattern.avg_estimated_duration) * 100;
      if (durationAccuracy > 150) {
        riskFactors.push({
          type: 'time_estimation' as const,
          severity: 'medium' as const,
          title: 'Time Estimation Risk',
          description: `Tasks in this category typically take ${(durationAccuracy - 100).toFixed(0)}% longer than estimated.`,
          impactScore: Math.min(durationAccuracy - 100, 100),
          mitigation: `Consider adding ${Math.round((task.duration * (durationAccuracy - 100)) / 100 / 60)} extra minutes to your estimate.`,
          isActionable: true
        });
      }
    }

    const taskAge = Math.floor((Date.now() - new Date(task.created_at).getTime()) / (1000 * 60 * 60 * 24));
    if (taskAge > 7) {
      analysisFactors.push({
        type: 'task_age',
        value: taskAge,
        description: `Task has been pending for ${taskAge} days`
      });

      completionLikelihood -= Math.min(taskAge * 2, 20);

      riskFactors.push({
        type: 'workload' as const,
        severity: taskAge > 30 ? 'high' as const : 'medium' as const,
        title: 'Task Aging',
        description: `This task has been in your backlog for ${taskAge} days. Long-pending tasks have lower completion rates.`,
        impactScore: Math.min(taskAge * 2, 50),
        mitigation: 'Schedule dedicated time for this task or consider if it still aligns with your priorities.',
        isActionable: true
      });
    }

    const estimatedHours = task.duration / 3600;
    if (estimatedHours > 4) {
      analysisFactors.push({
        type: 'task_complexity',
        value: estimatedHours,
        description: `Large task: ${estimatedHours.toFixed(1)} hours estimated`
      });

      completionLikelihood -= 10;

      riskFactors.push({
        type: 'complexity' as const,
        severity: estimatedHours > 8 ? 'high' as const : 'medium' as const,
        title: 'Large Task Scope',
        description: `This task is estimated to take ${estimatedHours.toFixed(1)} hours. Large tasks are harder to complete in one session.`,
        impactScore: Math.min(estimatedHours * 5, 40),
        mitigation: 'Break this down into smaller subtasks of 1-2 hours each for better progress tracking.',
        isActionable: true
      });
    }

    if (task.is_goal && task.parent_goal_id) {
      const { data: subtasks } = await supabase
        .from('tasks')
        .select('id, status')
        .eq('parent_goal_id', task.id);

      if (subtasks && subtasks.length > 0) {
        const completedSubtasks = subtasks.filter(st => st.status === 'completed').length;
        const subtaskCompletionRate = (completedSubtasks / subtasks.length) * 100;

        analysisFactors.push({
          type: 'subtask_progress',
          value: subtaskCompletionRate,
          description: `${completedSubtasks}/${subtasks.length} subtasks completed`
        });

        if (subtaskCompletionRate < 30 && taskAge > 7) {
          riskFactors.push({
            type: 'dependency' as const,
            severity: 'medium' as const,
            title: 'Slow Subtask Progress',
            description: `Only ${completedSubtasks} of ${subtasks.length} subtasks completed. Current pace may delay overall completion.`,
            impactScore: 30,
            mitigation: 'Focus on completing at least one subtask per day to maintain momentum.',
            isActionable: true
          });
        }
      }
    }

    completionLikelihood = Math.max(10, Math.min(95, completionLikelihood));
    confidenceScore = Math.max(20, Math.min(90, confidenceScore));

    let predictedDays = Math.ceil(task.duration / (3600 * 2));
    if (historicalPattern && historicalPattern.avg_actual_duration > historicalPattern.avg_estimated_duration) {
      const multiplier = historicalPattern.avg_actual_duration / historicalPattern.avg_estimated_duration;
      predictedDays = Math.ceil(predictedDays * multiplier);
    }

    const predictedDate = new Date();
    predictedDate.setDate(predictedDate.getDate() + predictedDays);

    let suggestedAdjustment = null;
    if (riskFactors.length > 2) {
      const additionalDays = Math.ceil(riskFactors.length * 0.5);
      suggestedAdjustment = `${additionalDays} days`;
    }

    const reasoning = this.generateReasoning(
      completionLikelihood,
      analysisFactors,
      riskFactors,
      historicalPattern
    );

    return {
      completionLikelihood,
      confidenceScore,
      predictedCompletionDate: predictedDate.toISOString(),
      suggestedDeadlineAdjustment: suggestedAdjustment,
      analysisFactors,
      reasoning,
      riskFactors
    };
  }

  private generateReasoning(
    likelihood: number,
    factors: any[],
    risks: any[],
    historical: HistoricalPattern | null
  ): string {
    const parts = [];

    if (likelihood >= 75) {
      parts.push('This task has a strong likelihood of completion on schedule.');
    } else if (likelihood >= 50) {
      parts.push('This task has a moderate likelihood of completion, with some risk factors to consider.');
    } else {
      parts.push('This task faces significant challenges that may impact completion.');
    }

    if (historical) {
      parts.push(`Based on ${historical.total_tasks} similar tasks, your completion rate in this category is ${historical.completion_rate.toFixed(0)}%.`);
    }

    if (risks.length > 0) {
      const highRisks = risks.filter(r => r.severity === 'high' || r.severity === 'critical');
      if (highRisks.length > 0) {
        parts.push(`There ${highRisks.length === 1 ? 'is' : 'are'} ${highRisks.length} high-priority risk${highRisks.length === 1 ? '' : 's'} that should be addressed.`);
      }
    }

    return parts.join(' ');
  }

  async getPredictionForTask(taskId: string): Promise<PredictionResult | null> {
    try {
      const { data: prediction } = await supabase
        .from('progress_predictions')
        .select('*')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!prediction) return null;

      const { data: riskFactors } = await supabase
        .from('risk_factors')
        .select('*')
        .eq('prediction_id', prediction.id)
        .order('impact_score', { ascending: false });

      const { data: task } = await supabase
        .from('tasks')
        .select('category, user_id')
        .eq('id', taskId)
        .maybeSingle();

      let historicalContext = null;
      if (task?.category) {
        historicalContext = await this.getHistoricalPattern(task.user_id, task.category);
      }

      return {
        prediction,
        riskFactors: riskFactors || [],
        historicalContext
      };
    } catch (error) {
      console.error('Error fetching prediction:', error);
      return null;
    }
  }

  async refreshPrediction(taskId: string, userId: string): Promise<PredictionResult | null> {
    return this.generatePrediction(taskId, userId);
  }
}

export const progressPredictionService = new ProgressPredictionService();
