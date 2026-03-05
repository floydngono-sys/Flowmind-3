import { useCallback, useEffect, useState, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useFeatureGate } from './useFeatureGate';
import { aiService } from '../services/AIService';
import { AdaptiveDurationService } from '../services/AdaptiveDurationService';

export interface DurationSuggestion {
  recommendedDuration: number;
  confidence: number;
  reasoning: string;
  predictionId?: string;
}

export function useAdaptiveDuration(taskTitle: string | undefined) {
  const { user } = useAuth();
  const { hasAccess: isProUser } = useFeatureGate('adaptiveDurations');
  const [suggestion, setSuggestion] = useState<DurationSuggestion | null>(null);
  const [loading, setLoading] = useState(false);

  const durationService = useMemo(
    () => (user ? new AdaptiveDurationService(user.id) : null),
    [user]
  );

  const getRecommendation = useCallback(async () => {
    if (!user || !taskTitle || !isProUser || !durationService) {
      setSuggestion(null);
      return;
    }

    setLoading(true);
    try {
      const analytics = await durationService.getTaskDurationAnalytics(taskTitle);

      if (!analytics || analytics.completedCount === 0) {
        setSuggestion(null);
        setLoading(false);
        return;
      }

      const recommendedDuration = durationService.calculateRecommendedDuration(analytics);
      const confidence = durationService.calculateConfidence(analytics);
      const reasoning = durationService.generateReasoningString(analytics, confidence, recommendedDuration);

      const prediction = await durationService.savePrediction(
        taskTitle,
        recommendedDuration,
        confidence,
        reasoning,
        {
          completedCount: analytics.completedCount,
          avgActualDuration: analytics.avgActualDuration,
          avgEstimatedDuration: analytics.avgEstimatedDuration,
          stdDeviation: analytics.stdDeviation,
        }
      );

      setSuggestion({
        recommendedDuration,
        confidence,
        reasoning,
        predictionId: prediction?.id,
      });
    } catch (error) {
      console.error('Error getting adaptive duration:', error);
      setSuggestion(null);
    } finally {
      setLoading(false);
    }
  }, [user, taskTitle, isProUser, durationService]);

  useEffect(() => {
    if (taskTitle && isProUser) {
      getRecommendation();
    }
  }, [taskTitle, isProUser, getRecommendation]);

  const recordFeedback = useCallback(
    async (actualDuration: number, taskId?: string) => {
      if (!suggestion?.predictionId || !durationService) return;

      const feedbackType =
        Math.abs(actualDuration - suggestion.recommendedDuration) / suggestion.recommendedDuration < 0.1
          ? 'accurate'
          : actualDuration > suggestion.recommendedDuration
            ? 'too_optimistic'
            : 'too_pessimistic';

      await durationService.recordFeedback(actualDuration, suggestion.predictionId, taskId, feedbackType);
    },
    [suggestion, durationService]
  );

  return { suggestion, loading, isProUser, recordFeedback };
}
