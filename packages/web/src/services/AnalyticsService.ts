import { supabase } from '../lib/supabase';

export interface DailyStats {
  date: string;
  totalFocusMinutes: number;
  totalBreakMinutes: number;
  sessionCount: number;
  completionRate: number;
  tasksCompleted: number;
  focusViolations?: number;
  avgPenaltySeconds?: number;
}

export interface TaskStats {
  tag?: string;
  totalAttempts: number;
  avgEstimatedDuration: number;
  avgActualDuration: number;
  completionRate: number;
  estimationAccuracy?: number;
  categoryBreakdown?: Record<string, number>;
}

export interface TimeSlotStats {
  hour: number;
  avgFocusMinutes: number;
  sessionCount: number;
  avgCompletionRate: number;
  peakScore?: number;
}

export interface WorkStyleProfile {
  preferredFocusDuration: number;
  peakProductivityHours: number[];
  fatigueLevel: 'low' | 'medium' | 'high';
  preferredBreakDuration: number;
  optimalSessionsPerDay?: number;
  workConsistency?: number;
}

export interface GoalAnalytics {
  totalGoals: number;
  completedGoals: number;
  completionRate: number;
  avgTimeToComplete: number;
  inProgressCount: number;
  abandonedCount: number;
}

export interface EstimationAccuracy {
  taskTitle: string;
  estimated: number;
  actual: number;
  accuracy: number;
  trend: 'improving' | 'declining' | 'stable';
}

export interface FeatureUsageMetrics {
  feature: string;
  usageCount: number;
  lastUsed: Date | null;
  adoptionRate: number;
  averageSessionsPerUser: number;
}

export interface ProductivityMetrics {
  overallScore: number;
  consistency: number;
  efficiency: number;
  focus: number;
  trend: 'improving' | 'declining' | 'stable';
  recommendations: string[];
}

export interface SessionPerformance {
  sessionId: string;
  focusDuration: number;
  breakDuration: number;
  tasksCompleted: number;
  focusViolations: number;
  efficiency: number;
  quality: 'excellent' | 'good' | 'fair' | 'poor';
}


export interface AIDependencyMetrics {
  totalPlansGenerated: number;
  avgPlanAccuracy: number;
  usersUsingAI: number;
  aiAdoptionRate: number;
  planCompletionRate: number;
}

export interface StrengthsAndWeaknesses {
  strengths: { category: string; score: number }[];
  weaknesses: { category: string; score: number }[];
  improvements: string[];
}

export class AnalyticsService {
  async getDailyStats(userId: string, daysBack: number = 7): Promise<DailyStats[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);
    startDate.setHours(0, 0, 0, 0);

    const { data: sessions } = await supabase
      .from('sessions')
      .select('*')
      .eq('user_id', userId)
      .gte('start_time', startDate.toISOString())
      .order('start_time', { ascending: true });

    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .gte('completed_at', startDate.toISOString())
      .eq('completed', true);

    const dailyMap = new Map<string, DailyStats>();

    for (let i = 0; i < daysBack; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];

      dailyMap.set(dateStr, {
        date: dateStr,
        totalFocusMinutes: 0,
        totalBreakMinutes: 0,
        sessionCount: 0,
        completionRate: 0,
        tasksCompleted: 0,
      });
    }

    if (sessions) {
      for (const session of sessions) {
        const dateStr = session.start_time.split('T')[0];
        const stats = dailyMap.get(dateStr);

        if (stats) {
          const durationMinutes = (session.actual_duration || session.planned_duration) / 60;

          if (session.type === 'focus') {
            stats.totalFocusMinutes += durationMinutes;
          } else {
            stats.totalBreakMinutes += durationMinutes;
          }

          if (session.completed) {
            stats.sessionCount += 1;
          }
        }
      }
    }

    if (tasks) {
      for (const task of tasks) {
        if (task.completed_at) {
          const dateStr = task.completed_at.split('T')[0];
          const stats = dailyMap.get(dateStr);

          if (stats) {
            stats.tasksCompleted += 1;
          }
        }
      }
    }

    for (const stats of dailyMap.values()) {
      stats.completionRate = stats.sessionCount > 0 ? stats.tasksCompleted / stats.sessionCount : 0;
    }

    return Array.from(dailyMap.values());
  }

  async getTaskStatsByTag(userId: string, daysBack: number = 30): Promise<TaskStats[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', startDate.toISOString());

    const statsMap = new Map<string | undefined, TaskStats>();

    if (tasks) {
      for (const task of tasks) {
        const tag = task.tag;
        let stats = statsMap.get(tag);

        if (!stats) {
          stats = {
            tag,
            totalAttempts: 0,
            avgEstimatedDuration: 0,
            avgActualDuration: 0,
            completionRate: 0,
          };
          statsMap.set(tag, stats);
        }

        stats.totalAttempts += 1;

        if (task.estimated_duration) {
          stats.avgEstimatedDuration += task.estimated_duration;
        }

        if (task.completed) {
          stats.avgActualDuration += task.actual_duration || 0;
        }
      }

      for (const stats of statsMap.values()) {
        if (stats.totalAttempts > 0) {
          stats.avgEstimatedDuration /= stats.totalAttempts;
          const completedTasks = tasks.filter(t => (t.tag === stats.tag || (t.tag === undefined && stats.tag === undefined)) && t.completed);
          stats.completionRate = completedTasks.length / stats.totalAttempts;
          stats.avgActualDuration = completedTasks.length > 0 ? stats.avgActualDuration / completedTasks.length : 0;
        }
      }
    }

    return Array.from(statsMap.values());
  }

  async getTimeSlotStats(userId: string, daysBack: number = 14): Promise<TimeSlotStats[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    const { data: sessions } = await supabase
      .from('sessions')
      .select('*')
      .eq('user_id', userId)
      .gte('start_time', startDate.toISOString());

    const slotMap = new Map<number, TimeSlotStats>();

    for (let hour = 0; hour < 24; hour++) {
      slotMap.set(hour, {
        hour,
        avgFocusMinutes: 0,
        sessionCount: 0,
        avgCompletionRate: 0,
      });
    }

    if (sessions) {
      for (const session of sessions) {
        const hour = new Date(session.start_time).getHours();
        const stats = slotMap.get(hour);

        if (stats) {
          const durationMinutes = (session.actual_duration || session.planned_duration) / 60;

          if (session.type === 'focus') {
            stats.avgFocusMinutes += durationMinutes;
            stats.sessionCount += 1;

            if (session.completed) {
              stats.avgCompletionRate += 1;
            }
          }
        }
      }

      for (const stats of slotMap.values()) {
        if (stats.sessionCount > 0) {
          stats.avgFocusMinutes /= stats.sessionCount;
          stats.avgCompletionRate /= stats.sessionCount;
        }
      }
    }

    return Array.from(slotMap.values());
  }

  async detectFatigueLevel(userId: string, daysBack: number = 7): Promise<'low' | 'medium' | 'high'> {
    const dailyStats = await this.getDailyStats(userId, daysBack);

    if (dailyStats.length === 0) {
      return 'medium';
    }

    const avgCompletionRate = dailyStats.reduce((sum, s) => sum + s.completionRate, 0) / dailyStats.length;
    const recentAvg = dailyStats.slice(-3).reduce((sum, s) => sum + s.completionRate, 0) / Math.min(3, dailyStats.length);
    const trend = recentAvg - avgCompletionRate;

    if (trend < -0.15 || avgCompletionRate < 0.4) {
      return 'high';
    }

    if (trend < -0.05 || avgCompletionRate < 0.6) {
      return 'medium';
    }

    return 'low';
  }

  async buildWorkStyleProfile(userId: string): Promise<WorkStyleProfile> {
    const taskStats = await this.getTaskStatsByTag(userId, 30);
    const timeSlots = await this.getTimeSlotStats(userId, 30);

    const avgFocusDuration = taskStats.reduce((sum, s) => sum + s.avgEstimatedDuration, 0) / Math.max(1, taskStats.length);
    const avgBreakDuration = 5;

    const peakHours = timeSlots
      .filter(slot => slot.sessionCount > 0)
      .sort((a, b) => b.avgCompletionRate - a.avgCompletionRate)
      .slice(0, 3)
      .map(slot => slot.hour);

    const fatigueLevel = await this.detectFatigueLevel(userId, 7);

    return {
      preferredFocusDuration: Math.round(avgFocusDuration) || 25,
      peakProductivityHours: peakHours.length > 0 ? peakHours : [9, 14, 20],
      fatigueLevel,
      preferredBreakDuration: avgBreakDuration,
    };
  }

  async getProductivityTrend(userId: string, daysBack: number = 30): Promise<number> {
    const dailyStats = await this.getDailyStats(userId, daysBack);

    if (dailyStats.length < 2) {
      return 0;
    }

    const firstHalf = dailyStats.slice(0, Math.floor(dailyStats.length / 2)).reduce((sum, s) => sum + s.completionRate, 0) / Math.ceil(dailyStats.length / 2);
    const secondHalf = dailyStats.slice(Math.floor(dailyStats.length / 2)).reduce((sum, s) => sum + s.completionRate, 0) / Math.floor(dailyStats.length / 2);

    return secondHalf - firstHalf;
  }

  async getGoalAnalytics(userId: string, daysBack: number = 30): Promise<GoalAnalytics> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    const { data: goals } = await supabase
      .from('goal_planning_state')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', startDate.toISOString());

    if (!goals || goals.length === 0) {
      return {
        totalGoals: 0,
        completedGoals: 0,
        completionRate: 0,
        avgTimeToComplete: 0,
        inProgressCount: 0,
        abandonedCount: 0,
      };
    }

    const completed = goals.filter(g => g.pipeline_state === 'completed');
    const inProgress = goals.filter(g => g.pipeline_state === 'in_progress');
    const abandoned = goals.filter(g => g.pipeline_state === 'abandoned');

    let totalTimeToComplete = 0;
    let completedCount = 0;

    for (const goal of completed) {
      if (goal.goal_set_at && goal.completed_at) {
        const time = new Date(goal.completed_at).getTime() - new Date(goal.goal_set_at).getTime();
        totalTimeToComplete += time;
        completedCount++;
      }
    }

    return {
      totalGoals: goals.length,
      completedGoals: completed.length,
      completionRate: goals.length > 0 ? (completed.length / goals.length) * 100 : 0,
      avgTimeToComplete: completedCount > 0 ? totalTimeToComplete / completedCount / (1000 * 60 * 60) : 0,
      inProgressCount: inProgress.length,
      abandonedCount: abandoned.length,
    };
  }

  async getEstimationAccuracy(userId: string, daysBack: number = 30, limit: number = 10): Promise<EstimationAccuracy[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - daysBack);

    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('user_id', userId)
      .eq('completed', true)
      .gte('completed_at', startDate.toISOString())
      .order('completed_at', { ascending: false })
      .limit(limit);

    if (!tasks) return [];

    const accuracies = tasks
      .filter(t => t.estimated_duration && t.actual_duration)
      .map(t => {
        const estimated = t.estimated_duration || 0;
        const actual = t.actual_duration || 0;
        const accuracy = estimated > 0 ? Math.min(100, (Math.min(estimated, actual) / Math.max(estimated, actual)) * 100) : 0;

        return {
          taskTitle: t.title,
          estimated,
          actual,
          accuracy,
          trend: 'stable' as const,
        };
      });

    return accuracies.sort((a, b) => a.accuracy - b.accuracy);
  }

  async getSessionPerformance(userId: string, sessionId: string): Promise<SessionPerformance | null> {
    const { data: session } = await supabase
      .from('sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!session) return null;

    const { count: violationCount } = await supabase
      .from('strict_focus_violations')
      .select('*', { count: 'exact', head: true })
      .eq('session_id', sessionId);

    const focusDuration = session.actual_duration || session.planned_duration || 0;
    const efficiency = session.completed ? 100 : Math.max(0, (focusDuration / (session.planned_duration || 1)) * 100);
    let quality: SessionPerformance['quality'] = 'fair';

    if (efficiency >= 95) quality = 'excellent';
    else if (efficiency >= 85) quality = 'good';
    else if (efficiency >= 70) quality = 'fair';
    else quality = 'poor';

    return {
      sessionId,
      focusDuration,
      breakDuration: 0,
      tasksCompleted: session.task_id ? 1 : 0,
      focusViolations: violationCount || 0,
      efficiency,
      quality,
    };
  }


  async getProductivityMetrics(userId: string, daysBack: number = 30): Promise<ProductivityMetrics> {
    const dailyStats = await this.getDailyStats(userId, daysBack);
    const goalAnalytics = await this.getGoalAnalytics(userId, daysBack);
    const workStyle = await this.buildWorkStyleProfile(userId);

    if (dailyStats.length === 0) {
      return {
        overallScore: 0,
        consistency: 0,
        efficiency: 0,
        focus: 0,
        trend: 'stable',
        recommendations: [],
      };
    }

    const completionRates = dailyStats.map(s => s.completionRate);
    const avgCompletion = completionRates.reduce((a, b) => a + b, 0) / completionRates.length;
    const consistency = 100 - (this.calculateStandardDeviation(completionRates) * 100);

    const totalFocusMinutes = dailyStats.reduce((sum, s) => sum + s.totalFocusMinutes, 0);
    const avgMinutesPerDay = totalFocusMinutes / dailyStats.length;
    const efficiency = Math.min(100, (avgMinutesPerDay / 120) * 100);

    const focusScore = avgCompletion * 100;

    const trendValue = await this.getProductivityTrend(userId, daysBack);
    const trend = trendValue > 0 ? 'improving' : 'declining';

    const recommendations: string[] = [];
    if (consistency < 60) recommendations.push('Try to maintain more consistent daily habits');
    if (efficiency < 50) recommendations.push('Increase your daily focus time gradually');
    if (workStyle.fatigueLevel === 'high') recommendations.push('Take more breaks and lighter tasks');
    if (dailyStats[dailyStats.length - 1]?.completionRate < 0.5) recommendations.push('Your recent completion rate is declining, consider simpler tasks');

    return {
      overallScore: (consistency + efficiency + focusScore) / 3,
      consistency,
      efficiency,
      focus: focusScore,
      trend,
      recommendations,
    };
  }

  async getStrengthsAndWeaknesses(userId: string, daysBack: number = 30): Promise<StrengthsAndWeaknesses> {
    const taskStats = await this.getTaskStatsByTag(userId, daysBack);
    const timeSlots = await this.getTimeSlotStats(userId, daysBack);
    const goalAnalytics = await this.getGoalAnalytics(userId, daysBack);

    const strengths: { category: string; score: number }[] = [];
    const weaknesses: { category: string; score: number }[] = [];

    for (const tag of taskStats) {
      if (tag.tag && tag.completionRate > 0.75) {
        strengths.push({ category: tag.tag, score: tag.completionRate });
      } else if (tag.tag && tag.completionRate < 0.5) {
        weaknesses.push({ category: tag.tag, score: tag.completionRate });
      }
    }

    if (goalAnalytics.completionRate > 70) {
      strengths.push({ category: 'Goal Completion', score: goalAnalytics.completionRate });
    } else if (goalAnalytics.completionRate < 30) {
      weaknesses.push({ category: 'Goal Completion', score: goalAnalytics.completionRate });
    }

    const sortedTimeSlots = timeSlots.sort((a, b) => b.avgCompletionRate - a.avgCompletionRate);
    if (sortedTimeSlots[0]) {
      strengths.push({ category: `Peak Hours (${sortedTimeSlots[0].hour}:00)`, score: sortedTimeSlots[0].avgCompletionRate * 100 });
    }

    const improvements: string[] = [];
    if (weaknesses.length > 0) {
      improvements.push(`Focus on improving: ${weaknesses[0].category}`);
    }
    if (strengths.length > 0) {
      improvements.push(`Leverage your strength in: ${strengths[0].category}`);
    }

    return {
      strengths: strengths.sort((a, b) => b.score - a.score),
      weaknesses: weaknesses.sort((a, b) => a.score - b.score),
      improvements,
    };
  }

  private calculateStandardDeviation(values: number[]): number {
    if (values.length === 0) return 0;

    const mean = values.reduce((a, b) => a + b) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;

    return Math.sqrt(variance);
  }
}

export const analyticsService = new AnalyticsService();
