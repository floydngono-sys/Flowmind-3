import { supabase } from '../lib/supabase';

export interface StrictFocusViolation {
  id?: string;
  user_id: string;
  session_id: string;
  violation_type: 'tab_switch' | 'blocked_site' | 'window_blur';
  blocked_domain?: string;
  violation_timestamp: Date;
  grace_period_exceeded: boolean;
  penalty_applied: boolean;
  penalty_seconds: number;
  duration_seconds: number;
  created_at?: Date;
}

export interface StrictModeUserSettings {
  strict_focus_enabled: boolean;
  strict_focus_grace_period_seconds: number;
  strict_focus_penalty_seconds: number;
  strict_focus_blocked_domains: string[];
  strict_focus_allow_emergency_exit: boolean;
}

export class StrictFocusDBService {
  async recordViolation(violation: Omit<StrictFocusViolation, 'id' | 'created_at'>): Promise<void> {
    const { error } = await supabase
      .from('strict_focus_violations')
      .insert({
        user_id: violation.user_id,
        session_id: violation.session_id,
        violation_type: violation.violation_type,
        blocked_domain: violation.blocked_domain,
        violation_timestamp: violation.violation_timestamp.toISOString(),
        grace_period_exceeded: violation.grace_period_exceeded,
        penalty_applied: violation.penalty_applied,
        penalty_seconds: violation.penalty_seconds,
        duration_seconds: violation.duration_seconds,
      });

    if (error) {
      console.error('Error recording focus violation:', error);
      throw error;
    }
  }

  async getUserStrictSettings(userId: string): Promise<StrictModeUserSettings | null> {
    const { data, error } = await supabase
      .from('user_settings')
      .select(
        'strict_focus_enabled, strict_focus_grace_period_seconds, strict_focus_penalty_seconds, strict_focus_blocked_domains, strict_focus_allow_emergency_exit'
      )
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error loading strict focus settings:', error);
      return null;
    }

    if (!data) {
      return null;
    }

    return {
      strict_focus_enabled: data.strict_focus_enabled ?? false,
      strict_focus_grace_period_seconds: data.strict_focus_grace_period_seconds ?? 10,
      strict_focus_penalty_seconds: data.strict_focus_penalty_seconds ?? 120,
      strict_focus_blocked_domains: Array.isArray(data.strict_focus_blocked_domains)
        ? data.strict_focus_blocked_domains
        : [],
      strict_focus_allow_emergency_exit: data.strict_focus_allow_emergency_exit ?? true,
    };
  }

  async updateUserStrictSettings(userId: string, settings: Partial<StrictModeUserSettings>): Promise<void> {
    const updateData: Record<string, unknown> = {};

    if (settings.strict_focus_enabled !== undefined) {
      updateData.strict_focus_enabled = settings.strict_focus_enabled;
    }
    if (settings.strict_focus_grace_period_seconds !== undefined) {
      updateData.strict_focus_grace_period_seconds = settings.strict_focus_grace_period_seconds;
    }
    if (settings.strict_focus_penalty_seconds !== undefined) {
      updateData.strict_focus_penalty_seconds = settings.strict_focus_penalty_seconds;
    }
    if (settings.strict_focus_blocked_domains !== undefined) {
      updateData.strict_focus_blocked_domains = settings.strict_focus_blocked_domains;
    }
    if (settings.strict_focus_allow_emergency_exit !== undefined) {
      updateData.strict_focus_allow_emergency_exit = settings.strict_focus_allow_emergency_exit;
    }

    const { error } = await supabase
      .from('user_settings')
      .update(updateData)
      .eq('user_id', userId);

    if (error) {
      console.error('Error updating strict focus settings:', error);
      throw error;
    }
  }

  async updateSessionViolationMetrics(
    sessionId: string,
    violationCount: number,
    totalPenalty: number
  ): Promise<void> {
    const { error } = await supabase
      .from('sessions')
      .update({
        focus_violations_count: violationCount,
        total_penalty_seconds: totalPenalty,
      })
      .eq('id', sessionId);

    if (error) {
      console.error('Error updating session violation metrics:', error);
      throw error;
    }
  }

  async getViolationHistory(userId: string, days: number = 7): Promise<StrictFocusViolation[]> {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabase
      .from('strict_focus_violations')
      .select('*')
      .eq('user_id', userId)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching violation history:', error);
      return [];
    }

    return data?.map((v) => ({
      id: v.id,
      user_id: v.user_id,
      session_id: v.session_id,
      violation_type: v.violation_type,
      blocked_domain: v.blocked_domain,
      violation_timestamp: new Date(v.violation_timestamp),
      grace_period_exceeded: v.grace_period_exceeded,
      penalty_applied: v.penalty_applied,
      penalty_seconds: v.penalty_seconds,
      duration_seconds: v.duration_seconds,
      created_at: new Date(v.created_at),
    })) || [];
  }

  async getSessionViolations(sessionId: string): Promise<StrictFocusViolation[]> {
    const { data, error } = await supabase
      .from('strict_focus_violations')
      .select('*')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching session violations:', error);
      return [];
    }

    return data?.map((v) => ({
      id: v.id,
      user_id: v.user_id,
      session_id: v.session_id,
      violation_type: v.violation_type,
      blocked_domain: v.blocked_domain,
      violation_timestamp: new Date(v.violation_timestamp),
      grace_period_exceeded: v.grace_period_exceeded,
      penalty_applied: v.penalty_applied,
      penalty_seconds: v.penalty_seconds,
      duration_seconds: v.duration_seconds,
      created_at: new Date(v.created_at),
    })) || [];
  }

  async getViolationStats(userId: string, days: number = 7): Promise<{
    totalViolations: number;
    totalPenalty: number;
    violationsByType: Record<string, number>;
    violationsByDay: Record<string, number>;
  }> {
    const violations = await this.getViolationHistory(userId, days);

    const stats = {
      totalViolations: violations.length,
      totalPenalty: violations.reduce((sum, v) => sum + v.penalty_seconds, 0),
      violationsByType: {} as Record<string, number>,
      violationsByDay: {} as Record<string, number>,
    };

    violations.forEach((v) => {
      stats.violationsByType[v.violation_type] = (stats.violationsByType[v.violation_type] || 0) + 1;

      const day = v.violation_timestamp.toISOString().split('T')[0];
      stats.violationsByDay[day] = (stats.violationsByDay[day] || 0) + 1;
    });

    return stats;
  }

  async syncLocalViolationsToDatabase(userId: string, violations: StrictFocusViolation[]): Promise<void> {
    if (violations.length === 0) {
      return;
    }

    const recordsToInsert = violations.map((v) => ({
      user_id: v.user_id,
      session_id: v.session_id,
      violation_type: v.violation_type,
      blocked_domain: v.blocked_domain,
      violation_timestamp: v.violation_timestamp.toISOString(),
      grace_period_exceeded: v.grace_period_exceeded,
      penalty_applied: v.penalty_applied,
      penalty_seconds: v.penalty_seconds,
      duration_seconds: v.duration_seconds,
    }));

    const { error } = await supabase.from('strict_focus_violations').insert(recordsToInsert);

    if (error) {
      console.error('Error syncing violations to database:', error);
      throw error;
    }
  }
}

export const strictFocusDBService = new StrictFocusDBService();
