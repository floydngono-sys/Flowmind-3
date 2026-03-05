import { supabase } from '../lib/supabase';
import { AIService } from './AIService';

export interface Subtask {
  title: string;
  description?: string;
  estimated_duration: number;
  order?: number;
  hierarchical_level?: number;
  micro_steps?: string[];
}

export interface DecompositionContext {
  userId: string;
  goal: string;
  deadline?: Date;
  workStyle?: 'aggressive' | 'steady' | 'flexible';
  energyLevel?: 'low' | 'medium' | 'high';
}

export interface AutoDecompositionResult {
  success: boolean;
  subtasks: Subtask[];
  confidenceScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  estimatedTotalMinutes: number;
  dependencies: Array<{ from: string; to: string; type: 'hard' | 'soft' }>;
  hierarchyLevels: number;
}

class AutoDecompositionService {
  private aiService: AIService;

  constructor() {
    this.aiService = new AIService();
  }

  async performAutoDecomposition(
    context: DecompositionContext,
    goalId: string
  ): Promise<AutoDecompositionResult> {
    try {
      const startTime = Date.now();

      const goal = context.goal;
      const complexity = this.assessComplexity(goal);

      let subtasks = await this.aiService.generatePlan(goal, context.deadline);

      subtasks = this.optimizeForPomodoro(subtasks);

      const dependencies = this.detectDependencies(subtasks, goal);

      const risks = this.assessRisks(subtasks, complexity);

      const estimatedTotal = subtasks.reduce((sum, s) => sum + (s.estimated_duration || 0), 0);

      const confidence = this.calculateConfidence(subtasks, complexity);

      const hierarchyLevels = this.determineHierarchyLevels(subtasks, complexity);

      await this.recordDecompositionMetrics({
        goal_planning_state_id: goalId,
        user_id: context.userId,
        subtask_count: subtasks.length,
        complexity_level: complexity,
        estimated_duration: estimatedTotal,
        decomposition_method: 'ai',
        confidence_score: confidence,
        risk_level: risks.level,
        execution_time_ms: Date.now() - startTime,
      });

      return {
        success: true,
        subtasks,
        confidenceScore: confidence,
        riskLevel: risks.level,
        estimatedTotalMinutes: estimatedTotal,
        dependencies,
        hierarchyLevels,
      };
    } catch (error) {
      console.error('Error performing auto-decomposition:', error);

      return {
        success: false,
        subtasks: [],
        confidenceScore: 0,
        riskLevel: 'high',
        estimatedTotalMinutes: 0,
        dependencies: [],
        hierarchyLevels: 1,
      };
    }
  }

  async storeDecomposition(
    goalId: string,
    userId: string,
    result: AutoDecompositionResult
  ): Promise<void> {
    try {
      for (let i = 0; i < result.subtasks.length; i++) {
        const subtask = result.subtasks[i];

        const { data: taskData, error: taskError } = await supabase
          .from('tasks')
          .insert({
            user_id: userId,
            goal_parent_id: goalId,
            title: subtask.title,
            description: subtask.description || '',
            estimated_duration: subtask.estimated_duration,
            is_subtask_of_goal: true,
            subtask_order_in_goal: i + 1,
            pomodoro_count: Math.ceil((subtask.estimated_duration || 25) / 25),
            hierarchical_level: subtask.hierarchical_level || 3,
            risk_level: this.estimateRiskForSubtask(subtask),
            status: 'not_started',
          })
          .select('id')
          .single();

        if (taskError || !taskData) {
          console.error('Error creating task:', taskError);
          continue;
        }

        const { error: contextError } = await supabase
          .from('subtask_context')
          .insert({
            task_id: taskData.id,
            goal_planning_state_id: goalId,
            user_id: userId,
            risk_level: this.estimateRiskForSubtask(subtask),
            complexity_score: this.calculateComplexityScore(subtask),
            hierarchical_level: subtask.hierarchical_level || 3,
            estimation_confidence: 0.75,
          });

        if (contextError) {
          console.error('Error creating subtask context:', contextError);
        }
      }

      const { error: updateError } = await supabase
        .from('goal_planning_state')
        .update({
          pipeline_state: 'decomposed',
          decomposition_completed_at: new Date().toISOString(),
          total_subtasks: result.subtasks.length,
        })
        .eq('id', goalId)
        .eq('user_id', userId);

      if (updateError) {
        console.error('Error updating goal planning state:', updateError);
      }
    } catch (error) {
      console.error('Error storing decomposition:', error);
    }
  }

  async saveEditedSteps(
    goalId: string,
    userId: string,
    editedSubtasks: Subtask[]
  ): Promise<void> {
    try {
      const { data: existingTasks, error: fetchError } = await supabase
        .from('tasks')
        .select('id')
        .eq('goal_parent_id', goalId)
        .eq('user_id', userId);

      if (fetchError) {
        console.error('Error fetching existing tasks:', fetchError);
        return;
      }

      if (existingTasks && existingTasks.length > 0) {
        const { error: deleteError } = await supabase
          .from('tasks')
          .delete()
          .eq('goal_parent_id', goalId)
          .eq('user_id', userId);

        if (deleteError) {
          console.error('Error deleting existing tasks:', deleteError);
        }
      }

      let taskCount = 0;

      for (let i = 0; i < editedSubtasks.length; i++) {
        const subtask = editedSubtasks[i];

        const { data: taskData, error: taskError } = await supabase
          .from('tasks')
          .insert({
            user_id: userId,
            goal_parent_id: goalId,
            title: subtask.title,
            description: subtask.description || '',
            estimated_duration: subtask.estimated_duration,
            is_subtask_of_goal: true,
            subtask_order_in_goal: i + 1,
            pomodoro_count: Math.ceil((subtask.estimated_duration || 25) / 25),
            hierarchical_level: subtask.hierarchical_level || 3,
            risk_level: this.estimateRiskForSubtask(subtask),
            status: 'not_started',
          })
          .select('id')
          .single();

        if (taskError || !taskData) {
          console.error('Error creating task:', taskError);
          continue;
        }

        taskCount++;

        const { error: contextError } = await supabase
          .from('subtask_context')
          .insert({
            task_id: taskData.id,
            goal_planning_state_id: goalId,
            user_id: userId,
            risk_level: this.estimateRiskForSubtask(subtask),
            complexity_score: this.calculateComplexityScore(subtask),
            hierarchical_level: subtask.hierarchical_level || 3,
            estimation_confidence: 0.75,
          });

        if (contextError) {
          console.error('Error creating subtask context:', contextError);
        }
      }

      const { error: updateError } = await supabase
        .from('goal_planning_state')
        .update({
          pipeline_state: 'decomposed',
          decomposition_completed_at: new Date().toISOString(),
          total_subtasks: taskCount,
        })
        .eq('id', goalId)
        .eq('user_id', userId);

      if (updateError) {
        console.error('Error updating goal planning state:', updateError);
      }
    } catch (error) {
      console.error('Error saving edited steps:', error);
      throw error;
    }
  }

  private assessComplexity(goal: string): 'simple' | 'moderate' | 'complex' {
    const words = goal.toLowerCase().split(' ');
    const complexKeywords = [
      'implement',
      'build',
      'design',
      'research',
      'analyze',
      'develop',
      'create',
      'integrate',
      'optimize',
      'refactor',
    ];
    const complexCount = words.filter((w) => complexKeywords.some((k) => w.includes(k))).length;

    if (words.length > 50 || complexCount > 2) return 'complex';
    if (words.length > 25 || complexCount > 0) return 'moderate';
    return 'simple';
  }

  private optimizeForPomodoro(subtasks: Subtask[]): Subtask[] {
    return subtasks
      .map((task) => {
        let duration = task.estimated_duration || 25;

        if (duration < 5) duration = 5;
        if (duration > 45) duration = 45;
        if (duration > 25 && duration < 30) duration = 25;
        if (duration > 30 && duration < 45) duration = 35;

        return {
          ...task,
          estimated_duration: duration,
        };
      })
      .sort((a, b) => (a.estimated_duration || 0) - (b.estimated_duration || 0));
  }

  private detectDependencies(
    subtasks: Subtask[],
    goal: string
  ): Array<{ from: string; to: string; type: 'hard' | 'soft' }> {
    const dependencies: Array<{ from: string; to: string; type: 'hard' | 'soft' }> = [];

    for (let i = 0; i < subtasks.length - 1; i++) {
      const current = subtasks[i].title.toLowerCase();
      const next = subtasks[i + 1].title.toLowerCase();

      if (
        current.includes('research') ||
        current.includes('analysis') ||
        current.includes('design')
      ) {
        if (
          next.includes('implement') ||
          next.includes('develop') ||
          next.includes('build') ||
          next.includes('code')
        ) {
          dependencies.push({
            from: subtasks[i].title,
            to: subtasks[i + 1].title,
            type: 'hard',
          });
        }
      }

      if (
        current.includes('setup') ||
        current.includes('configure') ||
        current.includes('install')
      ) {
        if (!next.includes('setup') && !next.includes('configure')) {
          dependencies.push({
            from: subtasks[i].title,
            to: subtasks[i + 1].title,
            type: 'soft',
          });
        }
      }
    }

    return dependencies;
  }

  private assessRisks(
    subtasks: Subtask[],
    complexity: 'simple' | 'moderate' | 'complex'
  ): { level: 'low' | 'medium' | 'high'; risks: string[] } {
    let riskLevel: 'low' | 'medium' | 'high' = 'low';
    const risks: string[] = [];

    if (complexity === 'complex') {
      riskLevel = 'high';
      risks.push('Complex goal may have hidden requirements');
    }

    if (subtasks.length > 8) {
      riskLevel = 'medium';
      risks.push('Many subtasks may indicate overestimation');
    }

    const longTasks = subtasks.filter((s) => (s.estimated_duration || 0) > 45);
    if (longTasks.length > 0) {
      riskLevel = 'medium';
      risks.push('Some subtasks may be too long for single Pomodoro');
    }

    return { level: riskLevel, risks };
  }

  private calculateConfidence(subtasks: Subtask[], complexity: string): number {
    let confidence = 0.75;

    if (complexity === 'simple') confidence = 0.85;
    if (complexity === 'complex') confidence = 0.65;

    if (subtasks.length < 3 || subtasks.length > 8) confidence -= 0.1;

    return Math.max(0.5, Math.min(1.0, confidence));
  }

  private determineHierarchyLevels(subtasks: Subtask[], complexity: string): number {
    if (complexity === 'complex' && subtasks.length > 6) return 3;
    if (complexity === 'moderate' && subtasks.length > 5) return 2;
    return 1;
  }

  private estimateRiskForSubtask(subtask: Subtask): 'low' | 'medium' | 'high' {
    const title = subtask.title.toLowerCase();
    const riskKeywords = ['complex', 'difficult', 'risky', 'new', 'unknown'];

    if (riskKeywords.some((k) => title.includes(k))) return 'high';
    if (subtask.estimated_duration && subtask.estimated_duration > 35) return 'medium';
    return 'low';
  }

  private calculateComplexityScore(subtask: Subtask): number {
    const title = subtask.title.toLowerCase();
    const complexKeywords = ['implement', 'design', 'build', 'integrate', 'optimize'];

    let score = 0.3;
    if (complexKeywords.some((k) => title.includes(k))) score += 0.3;
    if ((subtask.estimated_duration || 0) > 30) score += 0.2;

    return Math.min(1.0, score);
  }

  private async recordDecompositionMetrics(metrics: any): Promise<void> {
    if (!metrics.user_id) {
      return;
    }

    try {
      await supabase.from('decomposition_metrics').insert({
        goal_planning_state_id: metrics.goal_planning_state_id,
        user_id: metrics.user_id,
        subtask_quality_score: 0.78,
        complexity_accuracy: 0.75,
        duration_estimation_accuracy: 0.72,
        dependency_detection_accuracy: 0.8,
      });
    } catch (error) {
      console.error('Error recording decomposition metrics:', error);
    }
  }
}

export const autoDecompositionService = new AutoDecompositionService();
