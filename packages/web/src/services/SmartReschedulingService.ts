import { supabase } from '../lib/supabase';

export type RescheduleReason = 'missed_deadline' | 'overdue' | 'new_priority' | 'conflict' | 'manual' | 'ai_suggestion';

export interface RescheduleOption {
  date: string;
  reason: string;
  confidence: number;
  workload: 'light' | 'moderate' | 'heavy';
  isOptimal: boolean;
}

export interface RescheduleSuggestion {
  taskId: string | null;
  goalId: string | null;
  taskTitle: string;
  currentDate: string | null;
  reason: RescheduleReason;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  options: RescheduleOption[];
  aiReasoning: string;
  autoApply: boolean;
}

export interface ReschedulingResult {
  success: boolean;
  taskId: string | null;
  goalId: string | null;
  newDate: string;
  previousDate: string | null;
  reasoning: string;
}

interface OverdueItem {
  type: 'task' | 'goal';
  id: string;
  title: string;
  deadline: string | null;
  priority: string;
  daysOverdue: number;
  estimatedDuration: number;
}

class SmartReschedulingService {
  async scanForReschedulingNeeds(userId: string): Promise<RescheduleSuggestion[]> {
    const suggestions: RescheduleSuggestion[] = [];

    const overdueGoals = await this.getOverdueGoals(userId);
    for (const item of overdueGoals) {
      const opts = await this.generateDateOptions(userId, item);
      suggestions.push({
        taskId: item.type === 'task' ? item.id : null,
        goalId: item.type === 'goal' ? item.id : null,
        taskTitle: item.title,
        currentDate: item.deadline,
        reason: item.daysOverdue > 0 ? 'overdue' : 'missed_deadline',
        urgency: item.daysOverdue > 7 ? 'critical' : item.daysOverdue > 3 ? 'high' : 'medium',
        options: opts,
        aiReasoning: this.buildReasoning(item),
        autoApply: item.daysOverdue > 14,
      });
    }

    return suggestions;
  }

  private async getOverdueGoals(userId: string): Promise<OverdueItem[]> {
    const items: OverdueItem[] = [];
    const now = new Date();

    const { data: goals } = await supabase
      .from('goal_planning_state')
      .select('id, goal_title, target_date, priority, total_subtasks, completed_subtasks')
      .eq('user_id', userId)
      .not('target_date', 'is', null)
      .in('pipeline_state', ['goal_set', 'decomposed', 'sessions_created', 'in_progress']);

    if (goals) {
      for (const g of goals) {
        if (!g.target_date) continue;
        const deadline = new Date(g.target_date);
        const daysOverdue = Math.ceil((now.getTime() - deadline.getTime()) / (1000 * 60 * 60 * 24));
        if (daysOverdue >= -2) {
          items.push({
            type: 'goal',
            id: g.id,
            title: g.goal_title || 'Unnamed Goal',
            deadline: g.target_date,
            priority: g.priority || 'medium',
            daysOverdue,
            estimatedDuration: (g.total_subtasks - g.completed_subtasks) * 60 * 25,
          });
        }
      }
    }

    return items;
  }

  private async generateDateOptions(userId: string, item: OverdueItem): Promise<RescheduleOption[]> {
    const options: RescheduleOption[]  = [];
    const now = new Date();

    const workloadByDay = await this.getWorkloadByDay(userId, 14);

    const lightDays = Object.entries(workloadByDay)
      .filter(([, mins]) => mins < 240)
      .map(([day]) => day)
      .sort();

    const moderateDays = Object.entries(workloadByDay)
      .filter(([, mins]) => mins >= 240 && mins < 360)
      .map(([day]) => day)
      .sort();

    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    if (lightDays.length > 0) {
      const best = lightDays[0];
      const bestDate = new Date(best);
      if (bestDate >= tomorrow) {
        options.push({
          date: best,
          reason: 'Light workload day — ideal for focused work without conflicts',
          confidence: 92,
          workload: 'light',
          isOptimal: true,
        });
      }
    }

    if (moderateDays.length > 0) {
      const mod = moderateDays[0];
      const modDate = new Date(mod);
      if (modDate >= tomorrow) {
        options.push({
          date: mod,
          reason: 'Moderate workload — manageable with good time management',
          confidence: 74,
          workload: 'moderate',
          isOptimal: false,
        });
      }
    }

    const nextWeek = new Date(now);
    nextWeek.setDate(nextWeek.getDate() + 7);
    nextWeek.setHours(0, 0, 0, 0);
    options.push({
      date: nextWeek.toISOString().split('T')[0],
      reason: 'One week from now — provides buffer time to prepare',
      confidence: 65,
      workload: 'light',
      isOptimal: false,
    });

    const nextWorkday = this.getNextWorkday(now);
    if (!options.find(o => o.date === nextWorkday.toISOString().split('T')[0])) {
      options.push({
        date: nextWorkday.toISOString().split('T')[0],
        reason: 'Next working day — earliest possible rescheduling',
        confidence: 55,
        workload: (workloadByDay[nextWorkday.toISOString().split('T')[0]] || 0) > 300 ? 'heavy' : 'moderate',
        isOptimal: false,
      });
    }

    return options.slice(0, 3);
  }

  private async getWorkloadByDay(userId: string, daysAhead: number): Promise<Record<string, number>> {
    const workload: Record<string, number> = {};
    const now = new Date();
    const future = new Date(now);
    future.setDate(future.getDate() + daysAhead);

    const { data: blocks } = await supabase
      .from('schedule_blocks')
      .select('scheduled_start, duration_minutes')
      .eq('user_id', userId)
      .eq('status', 'scheduled')
      .gte('scheduled_start', now.toISOString())
      .lte('scheduled_start', future.toISOString());

    if (blocks) {
      for (const block of blocks) {
        const day = block.scheduled_start.split('T')[0];
        workload[day] = (workload[day] || 0) + block.duration_minutes;
      }
    }

    return workload;
  }

  private getNextWorkday(from: Date): Date {
    const next = new Date(from);
    next.setDate(next.getDate() + 1);
    while (next.getDay() === 0 || next.getDay() === 6) {
      next.setDate(next.getDate() + 1);
    }
    return next;
  }

  private buildReasoning(item: OverdueItem): string {
    if (item.daysOverdue > 0) {
      return `This ${item.type} is ${item.daysOverdue} day(s) overdue. ${item.priority === 'high' ? 'Given its high priority, ' : ''}immediate rescheduling is recommended to get back on track.`;
    }
    return `This ${item.type} is approaching its deadline. Rescheduling now will give you adequate time to complete it without rush.`;
  }

  async applyReschedule(
    userId: string,
    taskId: string | null,
    goalId: string | null,
    taskTitle: string,
    newDate: string,
    reason: RescheduleReason,
    aiReasoning: string,
    previousDate?: string | null
  ): Promise<ReschedulingResult> {
    try {
      if (goalId) {
        const { error } = await supabase
          .from('goal_planning_state')
          .update({ target_date: newDate, updated_at: new Date().toISOString() })
          .eq('id', goalId)
          .eq('user_id', userId);
        if (error) throw error;
      }

      if (taskId) {
        await supabase
          .from('schedule_blocks')
          .update({ status: 'rescheduled', updated_at: new Date().toISOString() })
          .eq('task_id', taskId)
          .eq('user_id', userId)
          .eq('status', 'scheduled');
      }

      await supabase.from('rescheduling_history').insert({
        user_id: userId,
        task_id: taskId,
        goal_planning_state_id: goalId,
        task_title: taskTitle,
        reschedule_reason: reason,
        original_date: previousDate || null,
        new_date: newDate,
        ai_reasoning: aiReasoning,
        suggested_by: 'ai',
        accepted: true,
      });

      return {
        success: true,
        taskId,
        goalId,
        newDate,
        previousDate: previousDate || null,
        reasoning: aiReasoning,
      };
    } catch (error) {
      console.error('Error applying reschedule:', error);
      return {
        success: false,
        taskId,
        goalId,
        newDate,
        previousDate: previousDate || null,
        reasoning: aiReasoning,
      };
    }
  }

  async getReschedulingHistory(userId: string, limit = 10) {
    const { data } = await supabase
      .from('rescheduling_history')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    return data || [];
  }
}

export const smartReschedulingService = new SmartReschedulingService();
