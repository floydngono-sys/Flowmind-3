import { supabase } from '../lib/supabase';
import { goalPlanningService } from './GoalPlanningService';

export interface GoalMetrics {
  completionPercentage: number;
  subtasksCompleted: number;
  subtasksTotal: number;
  sessionsCompleted: number;
  sessionsPlanned: number;
  estimatedTimeRemaining: number;
  actualTimeSpent: number;
  daysRemaining: number | null;
  isOverdue: boolean;
  currentSubtask: { title: string; order: number; total: number } | null;
}

export interface PomodoroStats {
  totalPlanned: number;
  totalCompleted: number;
  averageCompletionTime: number;
  completionRate: number;
  byDay: Record<string, number>;
}

export interface Milestone {
  id: string;
  goalId: string;
  type: 'quarter_complete' | 'half_complete' | 'three_quarters_complete' | 'all_complete';
  achievedAt: string;
}

export class GoalProgressService {
  async linkSessionToGoal(sessionId: string, goalId: string, taskId: string): Promise<void> {
    try {
      const { data: goal } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('id', goalId)
        .maybeSingle();

      if (!goal) {
        throw new Error('Goal not found');
      }

      const { data: task } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', taskId)
        .maybeSingle();

      if (!task) {
        throw new Error('Task not found');
      }

      const { data: existingPomodoros } = await supabase
        .from('session_pomodoros')
        .select('pomodoro_number', { count: 'exact' })
        .eq('task_id', taskId)
        .eq('goal_planning_state_id', goalId);

      const pomodoroNumber = (existingPomodoros?.length || 0) + 1;

      const { error } = await supabase.from('session_pomodoros').insert({
        user_id: goal.user_id,
        session_id: sessionId,
        task_id: taskId,
        goal_planning_state_id: goalId,
        pomodoro_number: pomodoroNumber,
        total_pomodoros_for_task: task.pomodoro_count || 1,
        subtask_title: task.title,
        estimated_minutes: task.estimated_duration,
      });

      if (error) {
        throw error;
      }
    } catch (error) {
      console.error('Error linking session to goal:', error);
      throw error;
    }
  }

  async updateGoalProgressFromSession(userId: string, sessionId: string, goalId: string): Promise<void> {
    try {
      const { data: session } = await supabase
        .from('sessions')
        .select('*')
        .eq('id', sessionId)
        .maybeSingle();

      if (!session) {
        throw new Error('Session not found');
      }

      const { data: sessionPomodoro } = await supabase
        .from('session_pomodoros')
        .select('*')
        .eq('session_id', sessionId)
        .maybeSingle();

      if (sessionPomodoro) {
        const actualMinutes = Math.floor((session.actual_duration || 0) / 60);
        await supabase
          .from('session_pomodoros')
          .update({ actual_minutes: actualMinutes })
          .eq('id', sessionPomodoro.id);
      }

      const { count: completedSessions } = await supabase
        .from('sessions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('completed', true);

      const { count: sessionsInGoal } = await supabase
        .from('session_pomodoros')
        .select('*', { count: 'exact', head: true })
        .eq('goal_planning_state_id', goalId);

      await goalPlanningService.updateProgressFromSession(userId, sessionId, goalId);

      const { data: completedTasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('goal_planning_state_id', goalId)
        .eq('completed', true);

      const { data: allTasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('goal_planning_state_id', goalId);

      const completedSubtasks = completedTasks?.length || 0;
      const totalSubtasks = allTasks?.length || 0;

      await supabase
        .from('goal_planning_state')
        .update({
          completed_sessions: sessionsInGoal || 0,
          completed_subtasks: completedSubtasks,
        })
        .eq('id', goalId);
    } catch (error) {
      console.error('Error updating goal progress from session:', error);
    }
  }

  async calculateCompletionPercentage(goalId: string): Promise<number> {
    try {
      const { data: goal } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('id', goalId)
        .maybeSingle();

      if (!goal || goal.total_sessions_planned === 0) {
        return 0;
      }

      return Math.round((goal.completed_sessions / goal.total_sessions_planned) * 100);
    } catch (error) {
      console.error('Error calculating completion percentage:', error);
      return 0;
    }
  }

  async getGoalMetrics(goalId: string): Promise<GoalMetrics> {
    try {
      const { data: goal } = await supabase
        .from('goal_planning_state')
        .select('*')
        .eq('id', goalId)
        .maybeSingle();

      if (!goal) {
        throw new Error('Goal not found');
      }

      const { data: tasks } = await supabase
        .from('tasks')
        .select('*')
        .eq('goal_planning_state_id', goalId);

      const { data: sessions } = await supabase
        .from('session_pomodoros')
        .select('*')
        .eq('goal_planning_state_id', goalId);

      const completedTasks = tasks?.filter((t) => t.completed).length || 0;
      const estimatedTimeRemaining =
        tasks?.reduce((sum: number, t: any) => (t.completed ? sum : sum + (t.estimated_duration || 0)), 0) || 0;

      const actualTimeSpent =
        sessions?.reduce((sum: number, s: any) => sum + (s.actual_minutes || 0), 0) || 0;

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

      let currentSubtask: { title: string; order: number; total: number } | null = null;
      if (tasks && tasks.length > 0) {
        const firstIncomplete = tasks.find((t) => !t.completed);
        if (firstIncomplete) {
          currentSubtask = {
            title: firstIncomplete.title,
            order: firstIncomplete.subtask_order_in_goal || 1,
            total: tasks.length,
          };
        }
      }

      return {
        completionPercentage: Math.round((goal.completed_sessions / goal.total_sessions_planned) * 100),
        subtasksCompleted: completedTasks,
        subtasksTotal: tasks?.length || 0,
        sessionsCompleted: goal.completed_sessions,
        sessionsPlanned: goal.total_sessions_planned,
        estimatedTimeRemaining,
        actualTimeSpent,
        daysRemaining,
        isOverdue,
        currentSubtask,
      };
    } catch (error) {
      console.error('Error getting goal metrics:', error);
      return {
        completionPercentage: 0,
        subtasksCompleted: 0,
        subtasksTotal: 0,
        sessionsCompleted: 0,
        sessionsPlanned: 0,
        estimatedTimeRemaining: 0,
        actualTimeSpent: 0,
        daysRemaining: null,
        isOverdue: false,
        currentSubtask: null,
      };
    }
  }

  async getPomodoroCompletion(goalId: string): Promise<PomodoroStats> {
    try {
      const { data: sessions } = await supabase
        .from('session_pomodoros')
        .select('*')
        .eq('goal_planning_state_id', goalId);

      if (!sessions || sessions.length === 0) {
        return {
          totalPlanned: 0,
          totalCompleted: 0,
          averageCompletionTime: 0,
          completionRate: 0,
          byDay: {},
        };
      }

      const totalCompleted = sessions.filter((s) => s.actual_minutes).length;
      const avgTime = sessions.reduce((sum, s) => sum + (s.actual_minutes || 0), 0) / totalCompleted || 0;

      const byDay: Record<string, number> = {};
      sessions.forEach((s) => {
        const day = s.created_at.split('T')[0];
        byDay[day] = (byDay[day] || 0) + 1;
      });

      return {
        totalPlanned: sessions.length,
        totalCompleted,
        averageCompletionTime: Math.round(avgTime),
        completionRate: Math.round((totalCompleted / sessions.length) * 100),
        byDay,
      };
    } catch (error) {
      console.error('Error getting pomodoro completion stats:', error);
      return {
        totalPlanned: 0,
        totalCompleted: 0,
        averageCompletionTime: 0,
        completionRate: 0,
        byDay: {},
      };
    }
  }

  async checkMilestones(goalId: string): Promise<Milestone[]> {
    try {
      const metrics = await this.getGoalMetrics(goalId);
      const completionPercentage = metrics.completionPercentage;

      const milestones: Milestone[] = [];

      const milestoneThresholds = [
        { type: 'quarter_complete' as const, threshold: 25 },
        { type: 'half_complete' as const, threshold: 50 },
        { type: 'three_quarters_complete' as const, threshold: 75 },
        { type: 'all_complete' as const, threshold: 100 },
      ];

      for (const { type, threshold } of milestoneThresholds) {
        if (completionPercentage >= threshold) {
          const { data: existing } = await supabase
            .from('goal_pipeline_events')
            .select('*')
            .eq('goal_planning_state_id', goalId)
            .eq('event_type', `milestone_${type}`)
            .limit(1);

          if (!existing || existing.length === 0) {
            milestones.push({
              id: `${goalId}_${type}`,
              goalId,
              type,
              achievedAt: new Date().toISOString(),
            });
          }
        }
      }

      return milestones;
    } catch (error) {
      console.error('Error checking milestones:', error);
      return [];
    }
  }

  async recordMilestone(goalId: string, milestoneType: string): Promise<void> {
    try {
      await goalPlanningService.recordPipelineEvent(
        goalId,
        `milestone_${milestoneType}`,
        {
          milestone_type: milestoneType,
        }
      );
    } catch (error) {
      console.error('Error recording milestone:', error);
    }
  }
}

export const goalProgressService = new GoalProgressService();
