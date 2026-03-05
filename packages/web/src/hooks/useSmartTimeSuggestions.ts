import { useState, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  smartTimeSuggestionService,
  TimeSuggestion,
} from '../services/SmartTimeSuggestionService';

interface TaskForSuggestion {
  id: string;
  title: string;
  estimated_duration: number | null;
  priority: string;
  category?: string;
}

export function useSmartTimeSuggestions() {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<TimeSuggestion[]>([]);
  const [insights, setInsights] = useState<{
    bestHour: number;
    bestDay: string;
    peakEnergy: string;
    consistencyScore: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generateSuggestions = useCallback(async (tasks: TaskForSuggestion[]) => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const result = await smartTimeSuggestionService.generateSuggestions(user.id, tasks);
      setSuggestions(result);
    } catch (err) {
      setError('Failed to generate time suggestions');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadExistingSuggestions = useCallback(async (taskId?: string) => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await smartTimeSuggestionService.getSuggestionsForUser(user.id, taskId);
      setSuggestions(data);
    } catch {
      setError('Failed to load suggestions');
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadInsights = useCallback(async () => {
    if (!user) return;
    try {
      const data = await smartTimeSuggestionService.getPatternInsights(user.id);
      setInsights(data);
    } catch {
      setError('Failed to load insights');
    }
  }, [user]);

  const acceptSuggestion = useCallback(async (suggestionId: string) => {
    await smartTimeSuggestionService.acceptSuggestion(suggestionId);
    setSuggestions(prev => prev.filter(s => s.id !== suggestionId));
  }, []);

  const dismissSuggestion = useCallback(async (suggestionId: string) => {
    await smartTimeSuggestionService.dismissSuggestion(suggestionId);
    setSuggestions(prev => prev.filter(s => s.id !== suggestionId));
  }, []);

  return {
    suggestions,
    insights,
    loading,
    error,
    generateSuggestions,
    loadExistingSuggestions,
    loadInsights,
    acceptSuggestion,
    dismissSuggestion,
  };
}
