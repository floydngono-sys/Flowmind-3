import { supabase } from '../lib/supabase';
import { aiService } from './AIService';

export type PipelineState = 'goal_set' | 'decomposing' | 'decomposed' | 'sessions_created' | 'in_progress' | 'completed' | 'abandoned';
export type Priority = 'high' | 'medium' | 'low';

export interface GoalPlanningState {
  id: string;
  user_id: string;
  plan_id: string;
  pipeline_state: PipelineState;
  goal_set_at: string;
  decomposition_started_at?: string;
  decomposition_completed_at?: string;
  sessions_created_at?: string;
  in_progress_at?: string;
  completed_at?: string;
  total_subtasks: number;
  completed_subtasks: number;
  total_sessions_planned: number;
  completed_sessions: number;
  goal_title: string;
  goal_description?: string;
  target_date?: string;
  priority: Priority;
  sessions_per_subtask: number;
  flexible_session_count: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProgressMetrics {
  completionPercentage: number;
  subtasksCompleted: number;
  subtasksTotal: number;
  sessionsCompleted: number;
  sessionsTotal: number;
  daysRemaining: number | null;
  isOverdue: boolean;
}

export interface PipelineEvent {
  id: string;
  user_id: string;
  goal_planning_state_id: string;
  event_type: string;
  event_data?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export class GoalPlanningService {
  async initializeGoalPlanningSession(
    userId: string,
    goal: string,
    deadline?: string,
    priority: Priority = 'medium'
  ): Promise<GoalPlanningState> {
    try {
      const { data: planData, error: planError } = await supabase
        .from('ai_plans')
        .insert({
          user_id: userId,
          goal_text: goal,
          target_date: deadline,
          priority,
          decomposition_status: 'pending',
          subtasks_json: [],
          total_estimated_minutes: 0,
        })
        .select()
        .single();

      if (planError) {
        throw new Error(`Failed to create plan: ${planError.message}`);
      }

      const { data: stateData, error: stateError } = await supabase
        .from('goal_planning_state')
        .insert({
          user_id: userId,
          plan_id: planData.id,
          pipeline_state: 'goal_set',
          goal_title: goal,
          target_date: deadline,
          priority,
        })
        .select()
        .single();

      if (stateError) {
        throw new Error(`Failed to create goal planning state: ${stateError.message}`);
      }

      await this.recordPipelineEvent(stateData.id, 'goal_created', {
        goal_title: goal,
        deadline,
        priority,
      });

      return stateData as GoalPlanningState;
    } catch (error) {
      console.error('Error initializing goal planning session:', error);
      throw error;
    }
  }

  async decomposeGoalToSubtasks(userId: string, planId: string): Promise<void> {
    try {
      const { data: plan } = await supabase
        .from('ai_plans')
        .select('*')
        .eq('id', planId)
        .eq('user_id', userId)
        .maybeSingle();

      if (!plan) {
        throw new Error('Plan not found');
      }

      await this.updatePipelineState(userId, planId, 'decomposing');
      await this.recordPipelineEvent(planId, 'decomposition_started');

      const response = await aiService.generatePlan(plan.goal_text, plan.deadline);

      const subtasks = response.subtasks || [];
      const totalPomodoros = this.calculateTotalPomodoros(subtasks);

      const { error: planError } = await supabase
        .from('ai_plans')
        .update({
          subtasks_json: subtasks,
          decomposition_status: 'completed',
          total_estimated_minutes: subtasks.reduce((sum: number, s: any) => sum + (s.estimated_duration || 0), 0),
          total_pomodoros_planned: totalPomodoros,
        })
        .eq('id', planId);

      if (planError) throw planError;

      for (let i = 0; i < subtasks.length; i++) {
        const subtask = subtasks[i];
        const pomodoroCount = this.estimatePomodorosForDuration(subtask.estimated_duration || 25);

        const { data: task } = await supabase
          .from('tasks')
          .insert({
            user_id: userId,
            title: subtask.title,
            estimated_duration: subtask.estimated_duration || 25,
            goal_planning_state_id: planId,
            is_subtask_of_goal: true,
            subtask_order_in_goal: i + 1,
            pomodoro_count: pomodoroCount,
            micro_instructions: subtask.micro_instructions || null,
            priority: subtask.priority || 'medium',
          })
          .select()
          .single();

        if (!task) {
          console.warn(`Failed to create task for subtask: ${subtask.title}`);
        }
      }

      const { error: stateError } = await supabase
        .from('goal_planning_state')
        .update({
          pipeline_state: 'decomposed',
          total_subtasks: subtasks.length,
          total_sessions_planned: totalPomodoros,
          decomposition_completed_at: new Date().toISOString(),
        })
        .eq('plan_id', planId)
        .eq('user_id', userId);

      if (stateError) throw stateError;

      await this.recordPipelineEvent(planId, 'decomposition_completed', {
        subtasks_count: subtasks.length,
        total_pomodoros: totalPomodoros,
      });
    } catch (error) {
      console.error('Error decomposing goal:', error);

      await this.recordPipelineEvent(planId, 'decomposition_completed', {
        status: 'failed',
        error: String(error),
      });

      await supabase
        .from('ai_plans')
        .update({ decomposition_status: 'failed' })
        .eq('id', planId);

      throw error;
    }
  }

  async updatePipelineState(userId: string, planId: string, newState: PipelineState): Promise<void> {
    const updates: Record<string, any> = {
      pipeline_state: newState,
    };

    if (newState === 'in_progress') {
      updates.in_progress_at = new Date().toISOString();
    } else if (newState === 'completed') {
      updates.completed_at = new Date().toISOString();
    } else if (newState === 'decomposing') {
      updates.decomposition_started_at = new Date().toISOString();
    } else if (newState === 'sessions_created') {
      updates.sessions_created_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from('goal_planning_state')
      .update(updates)
      .eq('plan_id', planId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error updating pipeline state:', error);
      throw error;
    }
  }

  async getActiveGoal(userId: string): Promise<GoalPlanningState | null> {
    try {
      const { data } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('user_id', userId)
        .neq('pipeline_state', 'completed')
        .neq('pipeline_state', 'abandoned')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      return data as GoalPlanningState | null;
    } catch (error) {
      console.error('Error fetching active goal:', error);
      return null;
    }
  }

  async getGoalById(userId: string, goalId: string): Promise<GoalPlanningState | null> {
    try {
      const { data } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('user_id', userId)
        .eq('id', goalId)
        .maybeSingle();

      return data as GoalPlanningState | null;
    } catch (error) {
      console.error('Error fetching goal:', error);
      return null;
    }
  }

  async getGoalProgressMetrics(goalId: string, userId: string): Promise<ProgressMetrics> {
    try {
      const { data: goal } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('id', goalId)
        .eq('user_id', userId)
        .maybeSingle();

      if (!goal) {
        throw new Error('Goal not found');
      }

      const completionPercentage =
        goal.total_sessions_planned > 0
          ? Math.round((goal.completed_sessions / goal.total_sessions_planned) * 100)
          : 0;

      let daysRemaining: number | null = null;
      let isOverdue = false;

      if (goal.target_date) {
        const targetDate = new Date(goal.target_date);
        const today = new Date();
        const diffTime = targetDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        daysRemaining = diffDays > 0 ? diffDays : null;
        isOverdue = diffDays < 0;
      }

      return {
        completionPercentage,
        subtasksCompleted: goal.completed_subtasks,
        subtasksTotal: goal.total_subtasks,
        sessionsCompleted: goal.completed_sessions,
        sessionsTotal: goal.total_sessions_planned,
        daysRemaining,
        isOverdue,
      };
    } catch (error) {
      console.error('Error calculating progress metrics:', error);
      return {
        completionPercentage: 0,
        subtasksCompleted: 0,
        subtasksTotal: 0,
        sessionsCompleted: 0,
        sessionsTotal: 0,
        daysRemaining: null,
        isOverdue: false,
      };
    }
  }

  async updateProgressFromSession(userId: string, sessionId: string, goalId: string): Promise<void> {
    try {
      const { data: goal } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('id', goalId)
        .eq('user_id', userId)
        .maybeSingle();

      if (!goal) {
        throw new Error('Goal not found');
      }

      const { count: sessionCount } = await supabase
        .from('session_pomodoros')
        .select('*', { count: 'exact', head: true })
        .eq('goal_planning_state_id', goalId);

      const completedCount = sessionCount || 0;

      const updates: Record<string, any> = {
        completed_sessions: Math.min(completedCount, goal.total_sessions_planned),
      };

      if (completedCount >= goal.total_sessions_planned) {
        updates.pipeline_state = 'completed';
        updates.completed_at = new Date().toISOString();
      } else if (goal.pipeline_state === 'decomposed') {
        updates.pipeline_state = 'in_progress';
        updates.in_progress_at = new Date().toISOString();
      }

      const { error } = await supabase
        .from('goal_planning_state')
        .update(updates)
        .eq('id', goalId);

      if (error) throw error;

      if (updates.pipeline_state === 'completed') {
        await this.recordPipelineEvent(goalId, 'goal_completed', {
          total_sessions: goal.total_sessions_planned,
        });
      }
    } catch (error) {
      console.error('Error updating progress from session:', error);
    }
  }

  async recordPipelineEvent(
    goalPlanningStateId: string,
    eventType: string,
    eventData?: Record<string, unknown>,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    try {
      const { error } = await supabase.from('goal_pipeline_events').insert({
        goal_planning_state_id: goalPlanningStateId,
        event_type: eventType,
        event_data: eventData,
        metadata,
      });

      if (error) {
        console.error('Error recording pipeline event:', error);
      }
    } catch (error) {
      console.error('Error in recordPipelineEvent:', error);
    }
  }

  private calculateTotalPomodoros(subtasks: any[]): number {
    return subtasks.reduce((sum, s) => {
      const minutes = s.estimated_duration || 25;
      const pomodoros = Math.ceil(minutes / 25);
      return sum + pomodoros;
    }, 0);
  }

  private estimatePomodorosForDuration(durationMinutes: number): number {
    if (durationMinutes <= 25) return 1;
    return Math.ceil(durationMinutes / 25);
  }

  async abandonGoal(userId: string, goalId: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('goal_planning_state')
        .update({
          pipeline_state: 'abandoned',
        })
        .eq('id', goalId)
        .eq('user_id', userId);

      if (error) throw error;

      await this.recordPipelineEvent(goalId, 'goal_abandoned');
    } catch (error) {
      console.error('Error abandoning goal:', error);
      throw error;
    }
  }

  async rescheduleGoal(userId: string, goalId: string, newTargetDate: string): Promise<void> {
    try {
      const { error } = await supabase
        .from('goal_planning_state')
        .update({
          target_date: newTargetDate,
        })
        .eq('id', goalId)
        .eq('user_id', userId);

      if (error) throw error;

      await this.recordPipelineEvent(goalId, 'goal_rescheduled', {
        new_target_date: newTargetDate,
      });
    } catch (error) {
      console.error('Error rescheduling goal:', error);
      throw error;
    }
  }
}

export const goalPlanningService = new GoalPlanningService();
