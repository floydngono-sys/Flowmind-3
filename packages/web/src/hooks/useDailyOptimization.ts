import { useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  dailyWeeklyOptimizationService,
  DailyOptimizationPlan,
  WeeklyPlanItem,
} from '../services/DailyWeeklyOptimizationService';

export function useDailyOptimization() {
  const { user } = useAuth();
  const [dailyPlan, setDailyPlan] = useState<DailyOptimizationPlan | null>(null);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlanItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateDailyPlan = useCallback(async (date?: Date) => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const plan = await dailyWeeklyOptimizationService.generateDailyPlan(user.id, date);
      setDailyPlan(plan);
    } catch {
      setError('Failed to generate daily plan');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const generateWeeklyPlan = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const plan = await dailyWeeklyOptimizationService.generateWeeklyPlan(user.id);
      setWeeklyPlan(plan);
    } catch {
      setError('Failed to generate weekly plan');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadLatestPlan = useCallback(async (planType: 'daily' | 'weekly' = 'daily') => {
    if (!user) return;
    setLoading(true);
    try {
      const plan = await dailyWeeklyOptimizationService.getLatestPlan(user.id, planType);
      if (plan) setDailyPlan(plan);
    } catch {
      setError('Failed to load plan');
    } finally {
      setLoading(false);
    }
  }, [user]);

  return {
    dailyPlan,
    weeklyPlan,
    loading,
    error,
    generateDailyPlan,
    generateWeeklyPlan,
    loadLatestPlan,
  };
}
