import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { strictFocusDBService, StrictModeUserSettings, StrictFocusViolation } from '../services/StrictFocusDBService';
import { useFeatureGate } from './useFeatureGate';

export interface StrictFocusStats {
  totalViolations: number;
  totalPenalty: number;
  violationsByType: Record<string, number>;
  violationsByDay: Record<string, number>;
}

export function useStrictFocusMode() {
  const { user } = useAuth();
  const { hasAccess: strictModeEnabled } = useFeatureGate('strictFocusMode');
  const [settings, setSettings] = useState<StrictModeUserSettings | null>(null);
  const [violations, setViolations] = useState<StrictFocusViolation[]>([]);
  const [stats, setStats] = useState<StrictFocusStats | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSettings = useCallback(async () => {
    if (!user) return;
    try {
      const dbSettings = await strictFocusDBService.getUserStrictSettings(user.id);
      setSettings(dbSettings);
    } catch (error) {
      console.error('Error loading strict mode settings:', error);
    }
  }, [user]);

  const loadViolations = useCallback(async (days: number = 7) => {
    if (!user) return;
    try {
      const history = await strictFocusDBService.getViolationHistory(user.id, days);
      setViolations(history);
    } catch (error) {
      console.error('Error loading violation history:', error);
    }
  }, [user]);

  const loadStats = useCallback(async (days: number = 7) => {
    if (!user) return;
    try {
      const violationStats = await strictFocusDBService.getViolationStats(user.id, days);
      setStats(violationStats);
    } catch (error) {
      console.error('Error loading violation stats:', error);
    }
  }, [user]);

  useEffect(() => {
    if (user && strictModeEnabled) {
      setLoading(true);
      Promise.all([loadSettings(), loadViolations(), loadStats()]).finally(() => {
        setLoading(false);
      });
    } else {
      setLoading(false);
    }
  }, [user, strictModeEnabled, loadSettings, loadViolations, loadStats]);

  const updateSettings = useCallback(
    async (newSettings: Partial<StrictModeUserSettings>) => {
      if (!user) return;
      try {
        await strictFocusDBService.updateUserStrictSettings(user.id, newSettings);
        setSettings((prev) => (prev ? { ...prev, ...newSettings } : null));
      } catch (error) {
        console.error('Error updating strict mode settings:', error);
        throw error;
      }
    },
    [user]
  );

  const recordViolation = useCallback(
    async (violation: Omit<StrictFocusViolation, 'id' | 'created_at'>) => {
      if (!user) return;
      try {
        await strictFocusDBService.recordViolation(violation);
        await loadViolations();
        await loadStats();
      } catch (error) {
        console.error('Error recording violation:', error);
        throw error;
      }
    },
    [user, loadViolations, loadStats]
  );

  const updateSessionMetrics = useCallback(
    async (sessionId: string, violationCount: number, totalPenalty: number) => {
      try {
        await strictFocusDBService.updateSessionViolationMetrics(sessionId, violationCount, totalPenalty);
      } catch (error) {
        console.error('Error updating session metrics:', error);
        throw error;
      }
    },
    []
  );

  return {
    strictModeEnabled,
    settings,
    violations,
    stats,
    loading,
    updateSettings,
    recordViolation,
    updateSessionMetrics,
    refreshViolations: loadViolations,
    refreshStats: loadStats,
  };
}
