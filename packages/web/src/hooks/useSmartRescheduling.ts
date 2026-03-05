import { useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  smartReschedulingService,
  RescheduleSuggestion,
  RescheduleReason,
  ReschedulingResult,
} from '../services/SmartReschedulingService';

export function useSmartRescheduling() {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<RescheduleSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<ReschedulingResult | null>(null);

  const scanForNeeds = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const result = await smartReschedulingService.scanForReschedulingNeeds(user.id);
      setSuggestions(result);
    } catch (err) {
      setError('Failed to scan for rescheduling needs');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const applyReschedule = useCallback(
    async (
      taskId: string | null,
      goalId: string | null,
      taskTitle: string,
      newDate: string,
      reason: RescheduleReason,
      aiReasoning: string,
      previousDate?: string | null
    ) => {
      if (!user) return null;
      setLoading(true);
      try {
        const result = await smartReschedulingService.applyReschedule(
          user.id, taskId, goalId, taskTitle, newDate, reason, aiReasoning, previousDate
        );
        setLastResult(result);
        setSuggestions(prev =>
          prev.filter(s => !(s.taskId === taskId && s.goalId === goalId))
        );
        return result;
      } catch (err) {
        setError('Failed to apply rescheduling');
        return null;
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  const dismissSuggestion = useCallback((taskId: string | null, goalId: string | null) => {
    setSuggestions(prev =>
      prev.filter(s => !(s.taskId === taskId && s.goalId === goalId))
    );
  }, []);

  return {
    suggestions,
    loading,
    error,
    lastResult,
    scanForNeeds,
    applyReschedule,
    dismissSuggestion,
  };
}
