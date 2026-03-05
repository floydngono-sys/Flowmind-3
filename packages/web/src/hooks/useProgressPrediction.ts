import { useState, useEffect, useCallback } from 'react';
import { progressPredictionService, PredictionResult } from '../services/ProgressPredictionService';
import { useAuth } from '../contexts/AuthContext';

export function useProgressPrediction(taskId: string | null | undefined) {
  const { user } = useAuth();
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPrediction = useCallback(async () => {
    if (!taskId || !user) {
      setPrediction(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const existing = await progressPredictionService.getPredictionForTask(taskId);

      if (existing) {
        const predictionAge = Date.now() - new Date(existing.prediction.created_at).getTime();
        const oneHour = 60 * 60 * 1000;

        if (predictionAge < oneHour) {
          setPrediction(existing);
          setLoading(false);
          return;
        }
      }

      const newPrediction = await progressPredictionService.generatePrediction(taskId, user.id);
      setPrediction(newPrediction);
    } catch (err) {
      console.error('Error loading prediction:', err);
      setError('Failed to load progress prediction');
    } finally {
      setLoading(false);
    }
  }, [taskId, user]);

  const refreshPrediction = useCallback(async () => {
    if (!taskId || !user) return;

    setLoading(true);
    setError(null);

    try {
      const newPrediction = await progressPredictionService.refreshPrediction(taskId, user.id);
      setPrediction(newPrediction);
    } catch (err) {
      console.error('Error refreshing prediction:', err);
      setError('Failed to refresh prediction');
    } finally {
      setLoading(false);
    }
  }, [taskId, user]);

  useEffect(() => {
    loadPrediction();
  }, [loadPrediction]);

  return {
    prediction,
    loading,
    error,
    refreshPrediction
  };
}
