import { supabase } from '../lib/supabase';

export interface FocusBlock {
  start: string;
  end: string;
  taskId: string | null;
  taskTitle: string;
  durationMinutes: number;
  type: 'deep_work' | 'shallow_work' | 'admin';
}

export interface BreakBlock {
  start: string;
  end: string;
  durationMinutes: number;
  type: 'short' | 'long' | 'lunch';
  label: string;
}

export interface DailyOptimizationPlan {
  id: string;
  user_id: string;
  plan_date: string;
  plan_type: 'daily' | 'weekly';
  ordered_task_ids: string[];
  ordered_task_titles: string[];
  total_estimated_minutes: number;
  recommended_start_time: string | null;
  recommended_end_time: string | null;
  focus_blocks: FocusBlock[];
  break_blocks: BreakBlock[];
  load_balance_score: number;
  optimization_reasoning: string | null;
  daily_tips: string[];
  created_at: string;
}

export interface WeeklyPlanItem {
  date: string;
  dayLabel: string;
  tasks: Array<{ id: string; title: string; durationMinutes: number; priority: string }>;
  totalMinutes: number;
  loadScore: number;
  isOverloaded: boolean;
}

export interface OptimizationResult {
  plan: DailyOptimizationPlan;
  weeklyDistribution?: WeeklyPlanItem[];
}

interface TaskInput {
  id: string;
  title: string;
  estimated_duration: number | null;
  priority: string;
  status: string;
  category?: string | null;
}

class DailyWeeklyOptimizationService {
  async generateDailyPlan(userId: string, date?: Date): Promise<DailyOptimizationPlan | null> {
    const planDate = date || new Date();
    const dateStr = planDate.toISOString().split('T')[0];

    const { data: tasks } = await supabase
      .from('tasks')
      .select('id, title, estimated_duration, priority, status, category')
      .eq('user_id', userId)
      .neq('status', 'completed')
      .order('priority', { ascending: false });

    if (!tasks || tasks.length === 0) return null;

    const { data: patterns } = await supabase
      .from('productivity_patterns')
      .select('*')
      .eq('user_id', userId)
      .eq('day_of_week', planDate.getDay());

    const orderedTasks = this.optimizeTaskOrder(tasks as TaskInput[], patterns || []);
    const focusBlocks = this.buildFocusBlocks(orderedTasks, planDate, patterns || []);
    const breakBlocks = this.buildBreakBlocks(focusBlocks, planDate);
    const totalMinutes = orderedTasks.reduce(
      (sum, t) => sum + Math.ceil((t.estimated_duration || 1800) / 60),
      0
    );

    const startTime = focusBlocks.length > 0
      ? new Date(focusBlocks[0].start).toTimeString().split(' ')[0].slice(0, 5)
      : '09:00';
    const endTime = focusBlocks.length > 0
      ? new Date(focusBlocks[focusBlocks.length - 1].end).toTimeString().split(' ')[0].slice(0, 5)
      : '17:00';

    const loadScore = this.calculateLoadScore(totalMinutes);
    const tips = this.generateDailyTips(orderedTasks, totalMinutes, patterns || []);
    const reasoning = this.generateReasoning(orderedTasks, totalMinutes, patterns || []);

    const { data: existing } = await supabase
      .from('daily_optimization_plans')
      .select('id')
      .eq('user_id', userId)
      .eq('plan_date', dateStr)
      .eq('plan_type', 'daily')
      .maybeSingle();

    if (existing) {
      const { data: updated } = await supabase
        .from('daily_optimization_plans')
        .update({
          ordered_task_ids: orderedTasks.map(t => t.id),
          ordered_task_titles: orderedTasks.map(t => t.title),
          total_estimated_minutes: totalMinutes,
          recommended_start_time: startTime,
          recommended_end_time: endTime,
          focus_blocks: focusBlocks,
          break_blocks: breakBlocks,
          load_balance_score: loadScore,
          optimization_reasoning: reasoning,
          daily_tips: tips,
        })
        .eq('id', existing.id)
        .select()
        .single();
      return updated;
    }

    const { data: plan } = await supabase
      .from('daily_optimization_plans')
      .insert({
        user_id: userId,
        plan_date: dateStr,
        plan_type: 'daily',
        ordered_task_ids: orderedTasks.map(t => t.id),
        ordered_task_titles: orderedTasks.map(t => t.title),
        total_estimated_minutes: totalMinutes,
        recommended_start_time: startTime,
        recommended_end_time: endTime,
        focus_blocks: focusBlocks,
        break_blocks: breakBlocks,
        load_balance_score: loadScore,
        optimization_reasoning: reasoning,
        daily_tips: tips,
      })
      .select()
      .single();

    return plan;
  }

  async generateWeeklyPlan(userId: string): Promise<WeeklyPlanItem[]> {
    const { data: tasks } = await supabase
      .from('tasks')
      .select('id, title, estimated_duration, priority, status, category')
      .eq('user_id', userId)
      .neq('status', 'completed')
      .order('priority', { ascending: false });

    if (!tasks || tasks.length === 0) return [];

    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const weekItems: WeeklyPlanItem[] = [];
    const workdays: Date[] = [];

    const today = new Date();
    for (let i = 1; i <= 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      if (d.getDay() !== 0 && d.getDay() !== 6) {
        workdays.push(d);
      }
    }

    const tasksToDistribute = [...tasks] as TaskInput[];
    const maxPerDay = Math.ceil(tasksToDistribute.length / workdays.length);
    let idx = 0;

    for (const day of workdays) {
      const dayTasks: TaskInput[] = [];
      const priorityHighFirst = tasksToDistribute.filter(t => t.priority === 'high' && !dayTasks.includes(t));
      const mediumTasks = tasksToDistribute.filter(t => t.priority === 'medium' && !dayTasks.includes(t));
      const lowTasks = tasksToDistribute.filter(t => t.priority === 'low' && !dayTasks.includes(t));

      const allSorted = [...priorityHighFirst, ...mediumTasks, ...lowTasks];
      const slice = allSorted.slice(idx, idx + maxPerDay);
      dayTasks.push(...slice);
      idx += slice.length;

      const totalMinutes = dayTasks.reduce(
        (sum, t) => sum + Math.ceil((t.estimated_duration || 1800) / 60),
        0
      );

      weekItems.push({
        date: day.toISOString().split('T')[0],
        dayLabel: days[day.getDay()],
        tasks: dayTasks.map(t => ({
          id: t.id,
          title: t.title,
          durationMinutes: Math.ceil((t.estimated_duration || 1800) / 60),
          priority: t.priority,
        })),
        totalMinutes,
        loadScore: this.calculateLoadScore(totalMinutes),
        isOverloaded: totalMinutes > 480,
      });
    }

    return weekItems;
  }

  private optimizeTaskOrder(tasks: TaskInput[], patterns: any[]): TaskInput[] {
    const highPriority = tasks.filter(t => t.priority === 'high');
    const mediumPriority = tasks.filter(t => t.priority === 'medium');
    const lowPriority = tasks.filter(t => t.priority === 'low');

    const hasGoodMorningPattern = patterns.some(
      p => p.hour_of_day >= 9 && p.hour_of_day < 12 && p.avg_focus_score > 70
    );

    if (hasGoodMorningPattern) {
      return [
        ...highPriority.slice(0, 3),
        ...mediumPriority.slice(0, 3),
        ...lowPriority.slice(0, 2),
        ...highPriority.slice(3),
        ...mediumPriority.slice(3),
        ...lowPriority.slice(2),
      ];
    }

    return [...highPriority, ...mediumPriority, ...lowPriority];
  }

  private buildFocusBlocks(tasks: TaskInput[], date: Date, patterns: any[]): FocusBlock[] {
    const blocks: FocusBlock[] = [];
    let currentTime = new Date(date);
    currentTime.setHours(9, 0, 0, 0);

    const maxMinutes = 480;
    let totalScheduled = 0;

    for (const task of tasks) {
      if (totalScheduled >= maxMinutes) break;
      const durationMinutes = Math.min(
        Math.ceil((task.estimated_duration || 1800) / 60),
        120
      );

      if (totalScheduled + durationMinutes > maxMinutes) break;

      const start = new Date(currentTime);
      const end = new Date(currentTime.getTime() + durationMinutes * 60000);

      if (end.getHours() >= 12 && start.getHours() < 12) {
        currentTime.setHours(13, 0, 0, 0);
        continue;
      }

      blocks.push({
        start: start.toISOString(),
        end: end.toISOString(),
        taskId: task.id,
        taskTitle: task.title,
        durationMinutes,
        type: durationMinutes >= 60 ? 'deep_work' : 'shallow_work',
      });

      currentTime = new Date(end.getTime() + 15 * 60000);
      totalScheduled += durationMinutes;

      if (currentTime.getHours() === 12) {
        currentTime.setHours(13, 0, 0, 0);
      }
    }

    return blocks;
  }

  private buildBreakBlocks(focusBlocks: FocusBlock[], date: Date): BreakBlock[] {
    const breaks: BreakBlock[] = [];

    const lunch = new Date(date);
    lunch.setHours(12, 0, 0, 0);
    breaks.push({
      start: lunch.toISOString(),
      end: new Date(lunch.getTime() + 60 * 60000).toISOString(),
      durationMinutes: 60,
      type: 'lunch',
      label: 'Lunch Break',
    });

    for (let i = 0; i < focusBlocks.length - 1; i++) {
      const current = focusBlocks[i];
      const next = focusBlocks[i + 1];
      const gapMs = new Date(next.start).getTime() - new Date(current.end).getTime();
      const gapMinutes = gapMs / 60000;

      if (gapMinutes >= 10 && gapMinutes <= 30) {
        breaks.push({
          start: current.end,
          end: next.start,
          durationMinutes: Math.round(gapMinutes),
          type: gapMinutes >= 20 ? 'long' : 'short',
          label: gapMinutes >= 20 ? 'Recovery Break' : 'Short Break',
        });
      }
    }

    return breaks;
  }

  private calculateLoadScore(totalMinutes: number): number {
    if (totalMinutes <= 240) return 90;
    if (totalMinutes <= 360) return 75;
    if (totalMinutes <= 480) return 60;
    if (totalMinutes <= 540) return 35;
    return 15;
  }

  private generateDailyTips(tasks: TaskInput[], totalMinutes: number, patterns: any[]): string[] {
    const tips: string[] = [];

    const highPriorityCount = tasks.filter(t => t.priority === 'high').length;
    if (highPriorityCount > 0) {
      tips.push(`Start with your ${highPriorityCount} high-priority task${highPriorityCount > 1 ? 's' : ''} when your energy is highest.`);
    }

    if (totalMinutes > 360) {
      tips.push('Take a 5-minute walk every 90 minutes to maintain focus and avoid burnout.');
    }

    const bestPattern = patterns.sort((a, b) => b.avg_focus_score - a.avg_focus_score)[0];
    if (bestPattern) {
      tips.push(`Your historical data shows peak focus at ${bestPattern.hour_of_day}:00. Schedule complex tasks during this time.`);
    }

    if (tasks.length > 5) {
      tips.push('Use the Pomodoro technique (25 min focus, 5 min break) for tasks under 30 minutes.');
    }

    tips.push('Batch similar tasks together to reduce context-switching overhead.');

    return tips.slice(0, 4);
  }

  private generateReasoning(tasks: TaskInput[], totalMinutes: number, patterns: any[]): string {
    const parts: string[] = [];
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;

    parts.push(`Optimized plan for ${tasks.length} task${tasks.length !== 1 ? 's' : ''} (${hours}h ${mins}m total).`);

    const highCount = tasks.filter(t => t.priority === 'high').length;
    if (highCount > 0) {
      parts.push(`${highCount} high-priority task${highCount > 1 ? 's have' : ' has'} been scheduled first to maximize impact.`);
    }

    if (patterns.length > 0) {
      const bestPattern = patterns.sort((a, b) => b.avg_focus_score - a.avg_focus_score)[0];
      parts.push(`Your personal productivity data indicates peak performance at ${bestPattern.hour_of_day}:00.`);
    } else {
      parts.push('Using default productivity patterns (9am-12pm peak). Complete more sessions to personalize recommendations.');
    }

    if (totalMinutes > 480) {
      parts.push('Warning: This is a heavy day. Consider moving lower-priority tasks to tomorrow.');
    }

    return parts.join(' ');
  }

  async getLatestPlan(userId: string, planType: 'daily' | 'weekly' = 'daily'): Promise<DailyOptimizationPlan | null> {
    const today = new Date().toISOString().split('T')[0];

    const { data } = await supabase
      .from('daily_optimization_plans')
      .select('*')
      .eq('user_id', userId)
      .eq('plan_type', planType)
      .eq('plan_date', today)
      .maybeSingle();

    if (!data) return null;

    return {
      ...data,
      focus_blocks: data.focus_blocks || [],
      break_blocks: data.break_blocks || [],
      daily_tips: data.daily_tips || [],
    };
  }
}

export const dailyWeeklyOptimizationService = new DailyWeeklyOptimizationService();
