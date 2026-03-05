import { useEffect, useState, useMemo } from 'react';
import { TrendingDown, BarChart3, AlertCircle, Lightbulb, Clock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { AdaptiveDurationService } from '../../services/AdaptiveDurationService';

interface AnalysisResult {
  topTasks: any[];
  averageAccuracy: number;
  mostVariable: any[];
  improvements: string[];
}

export function DurationAnalyticsPanel() {
  const { user } = useAuth();
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);

  const durationService = useMemo(
    () => (user ? new AdaptiveDurationService(user.id) : null),
    [user]
  );

  useEffect(() => {
    const loadAnalysis = async () => {
      if (!durationService) return;

      setLoading(true);
      try {
        const result = await durationService.generateDetailedAnalysis();
        setAnalysis(result);
      } catch (error) {
        console.error('Error loading analysis:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAnalysis();
  }, [durationService]);

  if (!analysis || loading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <p className="text-gray-500 text-sm">Loading analytics...</p>
      </div>
    );
  }

  if (analysis.topTasks.length === 0) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
        <BarChart3 size={32} className="mx-auto text-gray-400 mb-3" />
        <p className="text-gray-600 font-medium mb-1">No Analytics Yet</p>
        <p className="text-sm text-gray-500">Complete tasks to see duration recommendations and insights.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Duration Analytics</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={16} className="text-blue-600" />
              <p className="text-xs font-medium text-blue-900">Estimation Accuracy</p>
            </div>
            <p className="text-3xl font-bold text-blue-600">{Math.round(analysis.averageAccuracy * 100)}%</p>
            <p className="text-xs text-blue-700 mt-1">
              {analysis.averageAccuracy > 0.75
                ? 'Excellent - your estimates are very accurate'
                : analysis.averageAccuracy > 0.6
                  ? 'Good - room for improvement'
                  : 'Could be better - try breaking down tasks more'}
            </p>
          </div>

          <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 size={16} className="text-purple-600" />
              <p className="text-xs font-medium text-purple-900">Tasks Tracked</p>
            </div>
            <p className="text-3xl font-bold text-purple-600">{analysis.topTasks.length}</p>
            <p className="text-xs text-purple-700 mt-1">Different task types with history</p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="font-semibold text-gray-900 text-sm">Top Tasks</h4>
          {analysis.topTasks.map((task) => {
            const avgMinutes = Math.round(task.avgActualDuration / 60);
            const estMinutes = Math.round(task.avgEstimatedDuration / 60);
            const accuracy = Math.round(task.estimationAccuracy * 100);

            return (
              <div
                key={task.id}
                className="p-3 bg-gray-50 rounded-lg border border-gray-200 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">{task.taskTitle}</p>
                    <p className="text-xs text-gray-600 mt-1">
                      {task.completedCount} completions • Avg: {avgMinutes}m (estimated {estMinutes}m)
                    </p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium whitespace-nowrap ml-2 ${
                    accuracy > 80
                      ? 'bg-green-100 text-green-700'
                      : accuracy > 60
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {accuracy}% accurate
                  </span>
                </div>

                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      accuracy > 80 ? 'bg-green-500' : accuracy > 60 ? 'bg-blue-500' : 'bg-yellow-500'
                    }`}
                    style={{ width: `${Math.min(accuracy, 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {analysis.improvements.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Lightbulb size={20} className="text-yellow-600" />
            <h3 className="text-lg font-bold text-gray-900">Insights & Recommendations</h3>
          </div>

          <div className="space-y-3">
            {analysis.improvements.map((improvement, index) => (
              <div key={index} className="flex gap-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                <AlertCircle size={16} className="text-yellow-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-yellow-900">{improvement}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {analysis.mostVariable.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingDown size={20} className="text-orange-600" />
            <h3 className="text-lg font-bold text-gray-900">High Variability Tasks</h3>
          </div>

          <p className="text-sm text-gray-600 mb-4">
            These tasks have inconsistent durations. Try to identify blocking factors:
          </p>

          <div className="space-y-2">
            {analysis.mostVariable.map((task) => (
              <div key={task.id} className="p-3 bg-orange-50 rounded-lg border border-orange-200">
                <p className="font-medium text-gray-900 text-sm">{task.taskTitle}</p>
                <p className="text-xs text-orange-700 mt-1">
                  Range: {Math.round(task.minDuration / 60)}m - {Math.round(task.maxDuration / 60)}m
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
