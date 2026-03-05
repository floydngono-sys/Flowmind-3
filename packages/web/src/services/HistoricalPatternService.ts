import { supabase } from '../lib/supabase';

interface TaskData {
  id: string;
  title: string;
  category: string | null;
  estimated_duration: number | null;
  actual_duration: number;
  completed: boolean;
  status: string;
  created_at: string;
  completed_at: string | null;
}

class HistoricalPatternService {
  async calculateAndStorePatterns(userId: string): Promise<void> {
    try {
      const { data: completedTasks, error } = await supabase
        .from('tasks')
        .select('id, title, category, estimated_duration, actual_duration, completed, status, created_at, completed_at')
        .eq('user_id', userId)
        .eq('completed', true);

      if (error || !completedTasks) {
        console.error('Error fetching completed tasks:', error);
        return;
      }

      const patternsByCategory = this.groupTasksByCategory(completedTasks);

      for (const [category, tasks] of Object.entries(patternsByCategory)) {
        await this.updatePatternForCategory(userId, category, tasks);
      }
    } catch (error) {
      console.error('Error calculating patterns:', error);
    }
  }

  private groupTasksByCategory(tasks: TaskData[]): Record<string, TaskData[]> {
    const grouped: Record<string, TaskData[]> = {};

    tasks.forEach(task => {
      const category = task.category || 'uncategorized';
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(task);
    });

    return grouped;
  }

  private async updatePatternForCategory(
    userId: string,
    category: string,
    tasks: TaskData[]
  ): Promise<void> {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.completed).length;
    const completionRate = (completedTasks / totalTasks) * 100;

    const tasksWithEstimates = tasks.filter(t => t.estimated_duration && t.estimated_duration > 0);
    const avgEstimatedDuration = tasksWithEstimates.length > 0
      ? tasksWithEstimates.reduce((sum, t) => sum + (t.estimated_duration || 0), 0) / tasksWithEstimates.length
      : 0;

    const avgActualDuration = tasks.length > 0
      ? tasks.reduce((sum, t) => sum + (t.actual_duration || 0), 0) / tasks.length
      : 0;

    const durationAccuracy = avgEstimatedDuration > 0
      ? (avgActualDuration / avgEstimatedDuration) * 100
      : 100;

    const deadlineMisses = tasks.filter(t => {
      if (!t.completed_at || !t.created_at) return false;
      const created = new Date(t.created_at).getTime();
      const completed = new Date(t.completed_at).getTime();
      const daysDiff = Math.floor((completed - created) / (1000 * 60 * 60 * 24));
      return daysDiff > 7;
    });

    const typicalDeadlineMissDays = deadlineMisses.length > 0
      ? Math.floor(deadlineMisses.reduce((sum, t) => {
          const created = new Date(t.created_at).getTime();
          const completed = new Date(t.completed_at!).getTime();
          return sum + Math.floor((completed - created) / (1000 * 60 * 60 * 24));
        }, 0) / deadlineMisses.length)
      : 0;

    const commonBlockers = this.identifyCommonBlockers(tasks);
    const successFactors = this.identifySuccessFactors(tasks);

    const { error } = await supabase
      .from('historical_task_patterns')
      .upsert({
        user_id: userId,
        pattern_key: category.toLowerCase(),
        category: category,
        task_title_pattern: this.extractCommonPattern(tasks.map(t => t.title)),
        total_tasks: totalTasks,
        completed_tasks: completedTasks,
        completion_rate: completionRate,
        avg_estimated_duration: Math.round(avgEstimatedDuration),
        avg_actual_duration: Math.round(avgActualDuration),
        duration_accuracy: durationAccuracy,
        common_blockers: commonBlockers,
        success_factors: successFactors,
        typical_deadline_miss_days: typicalDeadlineMissDays,
        last_updated: new Date().toISOString()
      }, {
        onConflict: 'user_id,pattern_key'
      });

    if (error) {
      console.error(`Error updating pattern for category ${category}:`, error);
    }
  }

  private identifyCommonBlockers(tasks: TaskData[]): any[] {
    const blockers = [];

    const longTasks = tasks.filter(t => {
      const estimated = t.estimated_duration || 0;
      const actual = t.actual_duration || 0;
      return actual > estimated * 1.5;
    });

    if (longTasks.length > tasks.length * 0.3) {
      blockers.push({
        type: 'time_underestimation',
        frequency: (longTasks.length / tasks.length) * 100,
        description: 'Tasks frequently take longer than estimated'
      });
    }

    const delayedTasks = tasks.filter(t => {
      if (!t.completed_at || !t.created_at) return false;
      const daysDiff = Math.floor((new Date(t.completed_at).getTime() - new Date(t.created_at).getTime()) / (1000 * 60 * 60 * 24));
      return daysDiff > 14;
    });

    if (delayedTasks.length > tasks.length * 0.2) {
      blockers.push({
        type: 'procrastination',
        frequency: (delayedTasks.length / tasks.length) * 100,
        description: 'Tasks often sit incomplete for extended periods'
      });
    }

    return blockers;
  }

  private identifySuccessFactors(tasks: TaskData[]): any[] {
    const factors = [];

    const quickCompletes = tasks.filter(t => {
      if (!t.completed_at || !t.created_at) return false;
      const daysDiff = Math.floor((new Date(t.completed_at).getTime() - new Date(t.created_at).getTime()) / (1000 * 60 * 60 * 24));
      return daysDiff <= 2;
    });

    if (quickCompletes.length > tasks.length * 0.5) {
      factors.push({
        type: 'quick_completion',
        frequency: (quickCompletes.length / tasks.length) * 100,
        description: 'Tasks in this category are often completed quickly'
      });
    }

    const accurateEstimates = tasks.filter(t => {
      if (!t.estimated_duration || t.estimated_duration === 0) return false;
      const accuracy = Math.abs(1 - (t.actual_duration / t.estimated_duration));
      return accuracy < 0.2;
    });

    if (accurateEstimates.length > tasks.length * 0.6) {
      factors.push({
        type: 'accurate_estimation',
        frequency: (accurateEstimates.length / tasks.length) * 100,
        description: 'Duration estimates are typically accurate'
      });
    }

    return factors;
  }

  private extractCommonPattern(titles: string[]): string {
    if (titles.length === 0) return '';

    const words = titles.flatMap(t => t.toLowerCase().split(/\s+/));
    const wordFreq: Record<string, number> = {};

    words.forEach(word => {
      if (word.length > 3) {
        wordFreq[word] = (wordFreq[word] || 0) + 1;
      }
    });

    const sortedWords = Object.entries(wordFreq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([word]) => word);

    return sortedWords.join(', ') || titles[0];
  }

  async getCategoryStats(userId: string): Promise<{
    totalCategories: number;
    totalCompletedTasks: number;
    averageCompletionRate: number;
    categories: Array<{
      category: string;
      totalTasks: number;
      completionRate: number;
      avgDuration: number;
      durationAccuracy: number;
    }>;
  }> {
    const { data: patterns, error } = await supabase
      .from('historical_task_patterns')
      .select('*')
      .eq('user_id', userId)
      .order('total_tasks', { ascending: false });

    if (error || !patterns) {
      return {
        totalCategories: 0,
        totalCompletedTasks: 0,
        averageCompletionRate: 0,
        categories: []
      };
    }

    const totalCompletedTasks = patterns.reduce((sum, p) => sum + p.completed_tasks, 0);
    const totalTasks = patterns.reduce((sum, p) => sum + p.total_tasks, 0);
    const averageCompletionRate = totalTasks > 0 ? (totalCompletedTasks / totalTasks) * 100 : 0;

    const categories = patterns.map(p => ({
      category: p.category || 'Uncategorized',
      totalTasks: p.total_tasks,
      completionRate: p.completion_rate,
      avgDuration: p.avg_actual_duration,
      durationAccuracy: p.duration_accuracy
    }));

    return {
      totalCategories: patterns.length,
      totalCompletedTasks,
      averageCompletionRate,
      categories
    };
  }
}

export const historicalPatternService = new HistoricalPatternService();
