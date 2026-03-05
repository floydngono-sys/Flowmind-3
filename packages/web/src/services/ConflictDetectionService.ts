import { supabase } from '../lib/supabase';

export interface ScheduleBlock {
  id: string;
  user_id: string;
  task_id: string | null;
  goal_planning_state_id: string | null;
  title: string;
  scheduled_start: string;
  scheduled_end: string;
  duration_minutes: number;
  status: 'scheduled' | 'in_progress' | 'completed' | 'skipped' | 'rescheduled';
  is_fixed: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ScheduleConflict {
  id: string;
  user_id: string;
  conflict_type: 'overlap' | 'overload' | 'unrealistic_duration' | 'back_to_back' | 'insufficient_break' | 'deadline_risk';
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  affected_block_ids: string[];
  affected_task_ids: string[];
  suggestion: string | null;
  better_time_suggestions: BetterTimeSuggestion[];
  auto_resolvable: boolean;
  resolved: boolean;
  resolved_at: string | null;
  resolution_notes: string | null;
  created_at: string;
}

export interface BetterTimeSuggestion {
  start: string;
  end: string;
  reason: string;
  score: number;
}

export interface ConflictAnalysis {
  conflicts: ScheduleConflict[];
  totalConflicts: number;
  criticalCount: number;
  hasOverloads: boolean;
  hasOverlaps: boolean;
  overallRisk: 'low' | 'medium' | 'high' | 'critical';
  summary: string;
}

interface TaskForSchedule {
  id: string;
  title: string;
  estimated_duration: number | null;
  status: string;
  priority: string;
}

class ConflictDetectionService {
  async detectConflicts(userId: string): Promise<ConflictAnalysis> {
    const { data: blocks } = await supabase
      .from('schedule_blocks')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'scheduled')
      .gte('scheduled_start', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
      .order('scheduled_start', { ascending: true });

    const { data: tasks } = await supabase
      .from('tasks')
      .select('id, title, estimated_duration, status, priority')
      .eq('user_id', userId)
      .neq('status', 'completed')
      .order('created_at', { ascending: false });

    const conflicts: ScheduleConflict[] = [];

    if (blocks && blocks.length > 0) {
      const overlapConflicts = await this.detectOverlaps(userId, blocks as ScheduleBlock[]);
      const overloadConflicts = await this.detectDailyOverloads(userId, blocks as ScheduleBlock[]);
      const breakConflicts = await this.detectInsufficientBreaks(userId, blocks as ScheduleBlock[]);
      conflicts.push(...overlapConflicts, ...overloadConflicts, ...breakConflicts);
    }

    if (tasks && tasks.length > 0) {
      const durationConflicts = await this.detectUnrealisticDurations(userId, tasks as TaskForSchedule[]);
      const deadlineConflicts = await this.detectDeadlineRisks(userId, tasks as TaskForSchedule[]);
      conflicts.push(...durationConflicts, ...deadlineConflicts);
    }

    for (const conflict of conflicts) {
      await supabase.from('schedule_conflicts').insert({
        user_id: userId,
        conflict_type: conflict.conflict_type,
        severity: conflict.severity,
        title: conflict.title,
        description: conflict.description,
        affected_block_ids: conflict.affected_block_ids,
        affected_task_ids: conflict.affected_task_ids,
        suggestion: conflict.suggestion,
        better_time_suggestions: conflict.better_time_suggestions,
        auto_resolvable: conflict.auto_resolvable,
        resolved: false,
      });
    }

    const criticalCount = conflicts.filter(c => c.severity === 'critical').length;
    const highCount = conflicts.filter(c => c.severity === 'high').length;
    const hasOverloads = conflicts.some(c => c.conflict_type === 'overload');
    const hasOverlaps = conflicts.some(c => c.conflict_type === 'overlap');

    let overallRisk: 'low' | 'medium' | 'high' | 'critical' = 'low';
    if (criticalCount > 0) overallRisk = 'critical';
    else if (highCount > 0) overallRisk = 'high';
    else if (conflicts.length > 2) overallRisk = 'medium';

    const summary = this.generateSummary(conflicts, overallRisk);

    return {
      conflicts,
      totalConflicts: conflicts.length,
      criticalCount,
      hasOverloads,
      hasOverlaps,
      overallRisk,
      summary,
    };
  }

  private async detectOverlaps(userId: string, blocks: ScheduleBlock[]): Promise<ScheduleConflict[]> {
    const conflicts: ScheduleConflict[] = [];

    for (let i = 0; i < blocks.length; i++) {
      for (let j = i + 1; j < blocks.length; j++) {
        const a = blocks[i];
        const b = blocks[j];
        const aStart = new Date(a.scheduled_start).getTime();
        const aEnd = new Date(a.scheduled_end).getTime();
        const bStart = new Date(b.scheduled_start).getTime();
        const bEnd = new Date(b.scheduled_end).getTime();

        if (aStart < bEnd && aEnd > bStart) {
          const overlapMinutes = Math.round((Math.min(aEnd, bEnd) - Math.max(aStart, bStart)) / 60000);
          conflicts.push({
            id: '',
            user_id: userId,
            conflict_type: 'overlap',
            severity: overlapMinutes > 30 ? 'high' : 'medium',
            title: 'Scheduling Conflict: Overlapping Tasks',
            description: `"${a.title}" and "${b.title}" overlap by ${overlapMinutes} minutes. You cannot work on both simultaneously.`,
            affected_block_ids: [a.id, b.id],
            affected_task_ids: [a.task_id || '', b.task_id || ''].filter(Boolean),
            suggestion: `Move "${b.title}" to start after "${a.title}" ends, or reduce the duration of one task.`,
            better_time_suggestions: this.generateBetterTimes(b, new Date(a.scheduled_end)),
            auto_resolvable: true,
            resolved: false,
            resolved_at: null,
            resolution_notes: null,
            created_at: new Date().toISOString(),
          });
        }
      }
    }

    return conflicts;
  }

  private async detectDailyOverloads(userId: string, blocks: ScheduleBlock[]): Promise<ScheduleConflict[]> {
    const conflicts: ScheduleConflict[] = [];
    const byDay: Record<string, ScheduleBlock[]> = {};

    for (const block of blocks) {
      const day = new Date(block.scheduled_start).toISOString().split('T')[0];
      if (!byDay[day]) byDay[day] = [];
      byDay[day].push(block);
    }

    for (const [day, dayBlocks] of Object.entries(byDay)) {
      const totalMinutes = dayBlocks.reduce((sum, b) => sum + b.duration_minutes, 0);
      if (totalMinutes > 480) {
        const overBy = totalMinutes - 480;
        const date = new Date(day);
        const dateStr = date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

        conflicts.push({
          id: '',
          user_id: userId,
          conflict_type: 'overload',
          severity: totalMinutes > 600 ? 'critical' : 'high',
          title: `Day Overloaded: ${dateStr}`,
          description: `You have ${Math.round(totalMinutes / 60)}h ${totalMinutes % 60}m of work scheduled on ${dateStr}, which is ${Math.round(overBy / 60)}h ${overBy % 60}m over a healthy 8-hour limit.`,
          affected_block_ids: dayBlocks.map(b => b.id),
          affected_task_ids: dayBlocks.map(b => b.task_id || '').filter(Boolean),
          suggestion: `Move ${Math.ceil(overBy / 60)} hour(s) of lower-priority tasks to the following day to maintain a sustainable pace.`,
          better_time_suggestions: [],
          auto_resolvable: true,
          resolved: false,
          resolved_at: null,
          resolution_notes: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    return conflicts;
  }

  private async detectInsufficientBreaks(userId: string, blocks: ScheduleBlock[]): Promise<ScheduleConflict[]> {
    const conflicts: ScheduleConflict[] = [];
    const sorted = [...blocks].sort(
      (a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime()
    );

    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      const currentEnd = new Date(current.scheduled_end).getTime();
      const nextStart = new Date(next.scheduled_start).getTime();
      const sameDay =
        new Date(current.scheduled_start).toDateString() ===
        new Date(next.scheduled_start).toDateString();
      const gapMinutes = (nextStart - currentEnd) / 60000;

      if (sameDay && gapMinutes >= 0 && gapMinutes < 10 && current.duration_minutes >= 45) {
        conflicts.push({
          id: '',
          user_id: userId,
          conflict_type: 'back_to_back',
          severity: 'medium',
          title: 'Back-to-Back Focus Sessions',
          description: `"${current.title}" and "${next.title}" have only ${Math.round(gapMinutes)} minutes between them. Working for extended periods without breaks reduces focus quality.`,
          affected_block_ids: [current.id, next.id],
          affected_task_ids: [current.task_id || '', next.task_id || ''].filter(Boolean),
          suggestion: 'Add at least a 10-minute break between focus sessions to maintain peak performance.',
          better_time_suggestions: this.generateBetterTimes(next, new Date(currentEnd + 10 * 60000)),
          auto_resolvable: true,
          resolved: false,
          resolved_at: null,
          resolution_notes: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    return conflicts;
  }

  private async detectUnrealisticDurations(userId: string, tasks: TaskForSchedule[]): Promise<ScheduleConflict[]> {
    const conflicts: ScheduleConflict[] = [];
    const { data: patterns } = await supabase
      .from('historical_task_patterns')
      .select('category, avg_actual_duration, avg_estimated_duration, duration_accuracy')
      .eq('user_id', userId);

    for (const task of tasks) {
      if (!task.estimated_duration || task.estimated_duration <= 0) continue;

      const estimatedMinutes = task.estimated_duration / 60;

      if (estimatedMinutes > 480) {
        conflicts.push({
          id: '',
          user_id: userId,
          conflict_type: 'unrealistic_duration',
          severity: 'high',
          title: 'Unrealistic Time Estimate',
          description: `"${task.title}" is estimated at ${Math.round(estimatedMinutes / 60)}h ${Math.round(estimatedMinutes % 60)}m, which is too long for a single work session. Tasks longer than 8 hours are rarely completed in one go.`,
          affected_block_ids: [],
          affected_task_ids: [task.id],
          suggestion: 'Break this task into 2-4 hour subtasks for better planning accuracy and completion rate.',
          better_time_suggestions: [],
          auto_resolvable: false,
          resolved: false,
          resolved_at: null,
          resolution_notes: null,
          created_at: new Date().toISOString(),
        });
      }

      if (patterns && task.estimated_duration) {
        for (const pattern of patterns) {
          if (pattern.duration_accuracy > 160) {
            const expectedActual = (task.estimated_duration * pattern.duration_accuracy) / 100;
            const overrunMinutes = Math.round((expectedActual - task.estimated_duration) / 60);
            if (overrunMinutes > 30) {
              conflicts.push({
                id: '',
                user_id: userId,
                conflict_type: 'unrealistic_duration',
                severity: 'medium',
                title: 'Time Estimation Pattern Detected',
                description: `Based on your history, similar tasks tend to take ${Math.round(pattern.duration_accuracy - 100)}% longer than estimated, adding ~${overrunMinutes} minutes to "${task.title}".`,
                affected_block_ids: [],
                affected_task_ids: [task.id],
                suggestion: `Consider allocating ${Math.round(expectedActual / 60)} minutes instead of ${Math.round(task.estimated_duration / 60)} minutes.`,
                better_time_suggestions: [],
                auto_resolvable: false,
                resolved: false,
                resolved_at: null,
                resolution_notes: null,
                created_at: new Date().toISOString(),
              });
              break;
            }
          }
        }
      }
    }

    return conflicts;
  }

  private async detectDeadlineRisks(userId: string, tasks: TaskForSchedule[]): Promise<ScheduleConflict[]> {
    const conflicts: ScheduleConflict[] = [];
    const { data: goals } = await supabase
      .from('goal_planning_state')
      .select('id, goal_title, target_date, pipeline_state, total_subtasks, completed_subtasks')
      .eq('user_id', userId)
      .not('target_date', 'is', null)
      .neq('pipeline_state', 'completed')
      .neq('pipeline_state', 'abandoned');

    if (!goals) return conflicts;

    const now = new Date();

    for (const goal of goals) {
      if (!goal.target_date) continue;
      const deadline = new Date(goal.target_date);
      const daysUntil = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      const remaining = goal.total_subtasks - goal.completed_subtasks;

      if (daysUntil < 0) {
        conflicts.push({
          id: '',
          user_id: userId,
          conflict_type: 'deadline_risk',
          severity: 'critical',
          title: `Overdue: "${goal.goal_title}"`,
          description: `This goal was due ${Math.abs(daysUntil)} day(s) ago and still has ${remaining} subtask(s) remaining.`,
          affected_block_ids: [],
          affected_task_ids: [],
          suggestion: 'Reschedule this goal immediately or break it into daily milestones.',
          better_time_suggestions: [],
          auto_resolvable: true,
          resolved: false,
          resolved_at: null,
          resolution_notes: null,
          created_at: new Date().toISOString(),
        });
      } else if (daysUntil <= 3 && remaining > 2) {
        conflicts.push({
          id: '',
          user_id: userId,
          conflict_type: 'deadline_risk',
          severity: 'high',
          title: `Deadline at Risk: "${goal.goal_title}"`,
          description: `${remaining} subtask(s) remain with only ${daysUntil} day(s) until the deadline. At the current pace, this may not be completed on time.`,
          affected_block_ids: [],
          affected_task_ids: [],
          suggestion: `Focus exclusively on this goal for the next ${daysUntil} days, or adjust the deadline.`,
          better_time_suggestions: [],
          auto_resolvable: true,
          resolved: false,
          resolved_at: null,
          resolution_notes: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    return conflicts;
  }

  private generateBetterTimes(block: ScheduleBlock, afterTime: Date): BetterTimeSuggestion[] {
    const suggestions: BetterTimeSuggestion[] = [];
    const duration = block.duration_minutes * 60000;

    const option1Start = new Date(afterTime.getTime() + 10 * 60000);
    suggestions.push({
      start: option1Start.toISOString(),
      end: new Date(option1Start.getTime() + duration).toISOString(),
      reason: 'Immediately after previous block with a 10-minute break',
      score: 85,
    });

    const tomorrow = new Date(afterTime);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    suggestions.push({
      start: tomorrow.toISOString(),
      end: new Date(tomorrow.getTime() + duration).toISOString(),
      reason: 'Fresh start tomorrow morning at peak focus hours',
      score: 90,
    });

    return suggestions;
  }

  async getUnresolvedConflicts(userId: string): Promise<ScheduleConflict[]> {
    const { data } = await supabase
      .from('schedule_conflicts')
      .select('*')
      .eq('user_id', userId)
      .eq('resolved', false)
      .order('created_at', { ascending: false })
      .limit(20);

    return (data || []).map(c => ({
      ...c,
      better_time_suggestions: c.better_time_suggestions || [],
    }));
  }

  async resolveConflict(conflictId: string, notes?: string): Promise<void> {
    await supabase
      .from('schedule_conflicts')
      .update({
        resolved: true,
        resolved_at: new Date().toISOString(),
        resolution_notes: notes || 'Manually resolved',
      })
      .eq('id', conflictId);
  }

  async dismissAll(userId: string): Promise<void> {
    await supabase
      .from('schedule_conflicts')
      .update({
        resolved: true,
        resolved_at: new Date().toISOString(),
        resolution_notes: 'Dismissed by user',
      })
      .eq('user_id', userId)
      .eq('resolved', false);
  }

  private generateSummary(conflicts: ScheduleConflict[], risk: string): string {
    if (conflicts.length === 0) return 'No conflicts detected. Your schedule looks healthy!';
    const critical = conflicts.filter(c => c.severity === 'critical').length;
    const high = conflicts.filter(c => c.severity === 'high').length;
    if (critical > 0) return `${critical} critical conflict${critical > 1 ? 's' : ''} require immediate attention.`;
    if (high > 0) return `${high} high-priority conflict${high > 1 ? 's' : ''} detected. Review and resolve soon.`;
    return `${conflicts.length} minor conflict${conflicts.length > 1 ? 's' : ''} found. Consider optimizing your schedule.`;
  }
}

export const conflictDetectionService = new ConflictDetectionService();
