import { supabase } from '../lib/supabase';

export interface ProductivityPattern {
  id: string;
  user_id: string;
  hour_of_day: number;
  day_of_week: number;
  avg_focus_score: number;
  avg_session_duration_minutes: number;
  total_sessions: number;
  completion_rate: number;
  energy_level: 'low' | 'medium' | 'high' | 'peak';
  last_updated: string;
  created_at: string;
}

export interface TimeSuggestion {
  id: string;
  task_id: string | null;
  goal_planning_state_id: string | null;
  task_title: string;
  suggested_start: string;
  suggested_end: string;
  duration_minutes: number;
  confidence_score: number;
  reasoning: string | null;
  energy_match: 'low' | 'medium' | 'high' | 'peak';
  productivity_score: number;
  conflict_free: boolean;
  alternatives: AlternativeSlot[];
  accepted: boolean | null;
}

export interface AlternativeSlot {
  start: string;
  end: string;
  score: number;
  energy: string;
  label: string;
}

export interface TimeBlock {
  startHour: number;
  endHour: number;
  label: string;
  energyLevel: 'low' | 'medium' | 'high' | 'peak';
  defaultScore: number;
}

const TIME_BLOCKS: TimeBlock[] = [
  { startHour: 6, endHour: 9, label: 'Early Morning', energyLevel: 'medium', defaultScore: 65 },
  { startHour: 9, endHour: 12, label: 'Morning Peak', energyLevel: 'peak', defaultScore: 90 },
  { startHour: 12, endHour: 14, label: 'Early Afternoon', energyLevel: 'medium', defaultScore: 60 },
  { startHour: 14, endHour: 17, label: 'Afternoon', energyLevel: 'high', defaultScore: 75 },
  { startHour: 17, endHour: 19, label: 'Late Afternoon', energyLevel: 'medium', defaultScore: 65 },
  { startHour: 19, endHour: 22, label: 'Evening', energyLevel: 'low', defaultScore: 50 },
];

class SmartTimeSuggestionService {
  async generateSuggestions(
    userId: string,
    tasks: Array<{ id: string; title: string; estimated_duration: number | null; priority: string; category?: string }>
  ): Promise<TimeSuggestion[]> {
    const patterns = await this.getUserPatterns(userId);
    const existingBlocks = await this.getExistingBlocks(userId);
    const suggestions: TimeSuggestion[] = [];

    for (const task of tasks.slice(0, 5)) {
      if (!task.estimated_duration) continue;
      const durationMinutes = Math.ceil(task.estimated_duration / 60);
      const suggestion = await this.buildSuggestion(
        userId, task, durationMinutes, patterns, existingBlocks
      );
      if (suggestion) suggestions.push(suggestion);
    }

    return suggestions;
  }

  private async getUserPatterns(userId: string): Promise<ProductivityPattern[]> {
    const { data } = await supabase
      .from('productivity_patterns')
      .select('*')
      .eq('user_id', userId);

    return data || [];
  }

  private async getExistingBlocks(userId: string): Promise<Array<{ start: number; end: number }>> {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const twoWeeks = new Date();
    twoWeeks.setDate(twoWeeks.getDate() + 14);

    const { data } = await supabase
      .from('schedule_blocks')
      .select('scheduled_start, scheduled_end')
      .eq('user_id', userId)
      .eq('status', 'scheduled')
      .gte('scheduled_start', tomorrow.toISOString())
      .lte('scheduled_start', twoWeeks.toISOString());

    return (data || []).map(b => ({
      start: new Date(b.scheduled_start).getTime(),
      end: new Date(b.scheduled_end).getTime(),
    }));
  }

  private async buildSuggestion(
    userId: string,
    task: { id: string; title: string; estimated_duration: number | null; priority: string },
    durationMinutes: number,
    patterns: ProductivityPattern[],
    existingBlocks: Array<{ start: number; end: number }>
  ): Promise<TimeSuggestion | null> {
    const scoredSlots = this.scoreTimeSlots(durationMinutes, patterns, existingBlocks, task.priority);
    if (scoredSlots.length === 0) return null;

    const best = scoredSlots[0];
    const alternatives: AlternativeSlot[] = scoredSlots.slice(1, 4).map(slot => ({
      start: new Date(slot.start).toISOString(),
      end: new Date(slot.end).toISOString(),
      score: slot.score,
      energy: slot.energyLevel,
      label: slot.label,
    }));

    const { data: saved } = await supabase
      .from('time_suggestions')
      .insert({
        user_id: userId,
        task_id: task.id,
        task_title: task.title,
        suggested_start: new Date(best.start).toISOString(),
        suggested_end: new Date(best.end).toISOString(),
        duration_minutes: durationMinutes,
        confidence_score: best.score,
        reasoning: this.generateReasoning(best, task.priority),
        energy_match: best.energyLevel,
        productivity_score: best.score,
        conflict_free: best.conflictFree,
        alternatives,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .select()
      .single();

    if (!saved) return null;

    return {
      ...saved,
      alternatives: saved.alternatives || [],
    };
  }

  private scoreTimeSlots(
    durationMinutes: number,
    patterns: ProductivityPattern[],
    existingBlocks: Array<{ start: number; end: number }>,
    priority: string
  ): Array<{ start: number; end: number; score: number; energyLevel: 'low' | 'medium' | 'high' | 'peak'; label: string; conflictFree: boolean }> {
    const slots: Array<{ start: number; end: number; score: number; energyLevel: 'low' | 'medium' | 'high' | 'peak'; label: string; conflictFree: boolean }> = [];
    const now = Date.now();
    const durationMs = durationMinutes * 60000;

    for (let dayOffset = 1; dayOffset <= 7; dayOffset++) {
      const date = new Date();
      date.setDate(date.getDate() + dayOffset);
      const dayOfWeek = date.getDay();

      if (dayOfWeek === 0 || dayOfWeek === 6) continue;

      for (const block of TIME_BLOCKS) {
        const slotStart = new Date(date);
        slotStart.setHours(block.startHour, 0, 0, 0);
        const slotEnd = new Date(slotStart.getTime() + durationMs);

        if (slotEnd.getHours() > block.endHour) continue;

        const slotStartMs = slotStart.getTime();
        const slotEndMs = slotEnd.getTime();

        if (slotStartMs <= now) continue;

        const conflictFree = !existingBlocks.some(
          b => slotStartMs < b.end && slotEndMs > b.start
        );

        const pattern = patterns.find(
          p => p.hour_of_day === block.startHour && p.day_of_week === dayOfWeek
        );

        let score = block.defaultScore;
        if (pattern && pattern.total_sessions >= 3) {
          score = (
            pattern.avg_focus_score * 0.4 +
            pattern.completion_rate * 0.4 +
            block.defaultScore * 0.2
          );
        }

        if (priority === 'high') {
          if (block.energyLevel === 'peak') score += 10;
          else if (block.energyLevel === 'high') score += 5;
        }

        if (!conflictFree) score -= 20;

        slots.push({
          start: slotStartMs,
          end: slotEndMs,
          score: Math.round(Math.min(100, Math.max(0, score))),
          energyLevel: pattern ? pattern.energy_level : block.energyLevel,
          label: block.label,
          conflictFree,
        });
      }
    }

    return slots.sort((a, b) => b.score - a.score);
  }

  private generateReasoning(
    slot: { score: number; energyLevel: string; label: string; conflictFree: boolean },
    priority: string
  ): string {
    const parts: string[] = [];

    if (slot.energyLevel === 'peak') {
      parts.push('Your energy levels are typically at their peak during this time block.');
    } else if (slot.energyLevel === 'high') {
      parts.push('Your focus levels are strong during this period.');
    } else {
      parts.push(`The ${slot.label} slot aligns with a moderate energy window.`);
    }

    if (slot.conflictFree) {
      parts.push('This slot has no existing scheduling conflicts.');
    }

    if (priority === 'high') {
      parts.push('Since this is a high-priority task, scheduling it during peak productivity is especially important.');
    }

    parts.push(`Confidence score: ${slot.score}% based on your historical patterns.`);

    return parts.join(' ');
  }

  async learnFromSession(
    userId: string,
    hourOfDay: number,
    dayOfWeek: number,
    focusScore: number,
    sessionDurationMinutes: number,
    completed: boolean
  ): Promise<void> {
    const { data: existing } = await supabase
      .from('productivity_patterns')
      .select('*')
      .eq('user_id', userId)
      .eq('hour_of_day', hourOfDay)
      .eq('day_of_week', dayOfWeek)
      .maybeSingle();

    if (existing) {
      const totalSessions = existing.total_sessions + 1;
      const newAvgFocus = (existing.avg_focus_score * existing.total_sessions + focusScore) / totalSessions;
      const newAvgDuration = (existing.avg_session_duration_minutes * existing.total_sessions + sessionDurationMinutes) / totalSessions;
      const completedCount = Math.round(existing.completion_rate * existing.total_sessions / 100) + (completed ? 1 : 0);
      const newCompletionRate = (completedCount / totalSessions) * 100;

      let energyLevel: 'low' | 'medium' | 'high' | 'peak' = 'medium';
      if (newAvgFocus >= 85) energyLevel = 'peak';
      else if (newAvgFocus >= 70) energyLevel = 'high';
      else if (newAvgFocus < 50) energyLevel = 'low';

      await supabase
        .from('productivity_patterns')
        .update({
          avg_focus_score: Math.round(newAvgFocus * 100) / 100,
          avg_session_duration_minutes: Math.round(newAvgDuration * 100) / 100,
          total_sessions: totalSessions,
          completion_rate: Math.round(newCompletionRate * 100) / 100,
          energy_level: energyLevel,
          last_updated: new Date().toISOString(),
        })
        .eq('id', existing.id);
    } else {
      const energyLevel: 'low' | 'medium' | 'high' | 'peak' =
        focusScore >= 85 ? 'peak' : focusScore >= 70 ? 'high' : focusScore < 50 ? 'low' : 'medium';

      await supabase.from('productivity_patterns').insert({
        user_id: userId,
        hour_of_day: hourOfDay,
        day_of_week: dayOfWeek,
        avg_focus_score: focusScore,
        avg_session_duration_minutes: sessionDurationMinutes,
        total_sessions: 1,
        completion_rate: completed ? 100 : 0,
        energy_level: energyLevel,
      });
    }
  }

  async getPatternInsights(userId: string): Promise<{
    bestHour: number;
    bestDay: string;
    peakEnergy: string;
    consistencyScore: number;
  }> {
    const patterns = await this.getUserPatterns(userId);
    if (patterns.length === 0) {
      return { bestHour: 9, bestDay: 'Monday', peakEnergy: 'Morning Peak (9am-12pm)', consistencyScore: 0 };
    }

    const best = patterns.sort((a, b) => b.avg_focus_score - a.avg_focus_score)[0];
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const totalSessions = patterns.reduce((sum, p) => sum + p.total_sessions, 0);
    const consistencyScore = Math.min(100, Math.round((totalSessions / 30) * 100));

    const matchingBlock = TIME_BLOCKS.find(
      b => best.hour_of_day >= b.startHour && best.hour_of_day < b.endHour
    );

    return {
      bestHour: best.hour_of_day,
      bestDay: days[best.day_of_week],
      peakEnergy: matchingBlock?.label || 'Morning',
      consistencyScore,
    };
  }

  async acceptSuggestion(suggestionId: string): Promise<void> {
    await supabase
      .from('time_suggestions')
      .update({ accepted: true, accepted_at: new Date().toISOString() })
      .eq('id', suggestionId);
  }

  async dismissSuggestion(suggestionId: string): Promise<void> {
    await supabase
      .from('time_suggestions')
      .update({ accepted: false })
      .eq('id', suggestionId);
  }

  async getSuggestionsForUser(userId: string, taskId?: string): Promise<TimeSuggestion[]> {
    let query = supabase
      .from('time_suggestions')
      .select('*')
      .eq('user_id', userId)
      .is('accepted', null)
      .gte('expires_at', new Date().toISOString())
      .order('productivity_score', { ascending: false })
      .limit(10);

    if (taskId) {
      query = query.eq('task_id', taskId);
    }

    const { data } = await query;
    return (data || []).map(s => ({ ...s, alternatives: s.alternatives || [] }));
  }
}

export const smartTimeSuggestionService = new SmartTimeSuggestionService();
