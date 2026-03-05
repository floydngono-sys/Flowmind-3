import { Sparkles, TrendingDown, TrendingUp, Zap, AlertCircle } from 'lucide-react';
import { DurationSuggestion } from '../../hooks/useAdaptiveDuration';

interface DurationRecommendationCardProps {
  suggestion: DurationSuggestion;
  loading?: boolean;
  onApply?: (duration: number) => void;
  currentDuration?: number;
}

export function DurationRecommendationCard({
  suggestion,
  loading = false,
  onApply,
  currentDuration,
}: DurationRecommendationCardProps) {
  if (!suggestion || loading) {
    return null;
  }

  const minutes = Math.round(suggestion.recommendedDuration / 60);
  const isDifferent = currentDuration && Math.abs(currentDuration - suggestion.recommendedDuration) > 60;
  const isOptimistic = currentDuration && currentDuration > suggestion.recommendedDuration * 1.2;
  const isPessimistic = currentDuration && currentDuration < suggestion.recommendedDuration * 0.8;

  return (
    <div className="border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-lg p-4">
      <div className="flex items-start gap-3 mb-3">
        <div className="p-2 bg-blue-100 rounded-lg">
          <Sparkles size={18} className="text-blue-600" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 text-sm">AI Duration Recommendation</h3>
          <p className="text-xs text-gray-600 mt-1">{suggestion.reasoning}</p>
        </div>
      </div>

      <div className="flex items-end gap-4 mb-3">
        <div>
          <p className="text-xs text-gray-600 font-medium mb-1">Recommended Duration</p>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-blue-600">{minutes}</span>
            <span className="text-sm text-gray-600">minutes</span>
          </div>
        </div>

        <div>
          <p className="text-xs text-gray-600 font-medium mb-1">Confidence</p>
          <div className="flex items-center gap-1">
            <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  suggestion.confidence > 0.8
                    ? 'bg-green-500'
                    : suggestion.confidence > 0.6
                      ? 'bg-blue-500'
                      : 'bg-yellow-500'
                }`}
                style={{ width: `${suggestion.confidence * 100}%` }}
              />
            </div>
            <span className="text-xs font-medium text-gray-700">{Math.round(suggestion.confidence * 100)}%</span>
          </div>
        </div>
      </div>

      {currentDuration && isDifferent && (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg mb-3 ${
          isOptimistic ? 'bg-yellow-50 border border-yellow-200' : 'bg-green-50 border border-green-200'
        }`}>
          {isOptimistic ? (
            <>
              <AlertCircle size={16} className="text-yellow-600" />
              <p className="text-xs text-yellow-700">
                Your estimate is <strong>optimistic</strong> - consider adding time for unexpected issues
              </p>
            </>
          ) : isPessimistic ? (
            <>
              <TrendingDown size={16} className="text-green-600" />
              <p className="text-xs text-green-700">
                Your estimate seems <strong>conservative</strong> - you might finish earlier
              </p>
            </>
          ) : null}
        </div>
      )}

      {onApply && (
        <button
          onClick={() => onApply(suggestion.recommendedDuration)}
          className="w-full px-3 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
        >
          <Zap size={16} />
          Apply Recommendation
        </button>
      )}
    </div>
  );
}
