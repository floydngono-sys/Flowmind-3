import { AlertTriangle, TrendingUp, TrendingDown, Calendar, RefreshCw, CheckCircle, AlertCircle, Info } from 'lucide-react';
import { useProgressPrediction } from '../../hooks/useProgressPrediction';
import { RiskFactor } from '../../services/ProgressPredictionService';

interface ProgressPredictionPanelProps {
  taskId: string | null;
  taskTitle?: string;
}

export function ProgressPredictionPanel({ taskId, taskTitle }: ProgressPredictionPanelProps) {
  const { prediction, loading, error, refreshPrediction } = useProgressPrediction(taskId);

  if (!taskId) {
    return (
      <div className="bg-white p-6">
        <div className="text-center text-gray-500">
          <TrendingUp className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p className="text-sm">Select a task to view progress predictions and risk analysis</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bg-white p-6">
        <div className="text-center text-gray-500">
          <RefreshCw className="w-8 h-8 mx-auto mb-3 text-blue-500 animate-spin" />
          <p className="text-sm">Analyzing task and generating predictions...</p>
        </div>
      </div>
    );
  }

  if (error || !prediction) {
    return (
      <div className="bg-white p-6">
        <div className="text-center text-gray-500">
          <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p className="text-sm mb-3">{error || 'No prediction data available'}</p>
          <button
            onClick={refreshPrediction}
            className="text-blue-600 hover:text-blue-700 text-sm font-medium"
          >
            Generate Prediction
          </button>
        </div>
      </div>
    );
  }

  const { prediction: pred, riskFactors, historicalContext } = prediction;
  const likelihood = pred.completion_likelihood;
  const confidence = pred.confidence_score;

  const getLikelihoodColor = (value: number) => {
    if (value >= 75) return 'text-green-600';
    if (value >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getLikelihoodBgColor = (value: number) => {
    if (value >= 75) return 'bg-green-50 border-green-200';
    if (value >= 50) return 'bg-yellow-50 border-yellow-200';
    return 'bg-red-50 border-red-200';
  };

  const getLikelihoodIcon = (value: number) => {
    if (value >= 75) return <TrendingUp className="w-5 h-5" />;
    if (value >= 50) return <TrendingUp className="w-5 h-5" />;
    return <TrendingDown className="w-5 h-5" />;
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300';
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-300';
      default: return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Not determined';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const highPriorityRisks = riskFactors.filter(r => r.severity === 'high' || r.severity === 'critical');
  const mediumLowRisks = riskFactors.filter(r => r.severity === 'medium' || r.severity === 'low');

  return (
    <div className="bg-white overflow-hidden">
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 px-6 py-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Progress Prediction</h3>
            {taskTitle && (
              <p className="text-sm text-gray-600 mt-1">{taskTitle}</p>
            )}
          </div>
          <button
            onClick={refreshPrediction}
            className="p-2 hover:bg-white rounded-lg transition-colors"
            title="Refresh prediction"
          >
            <RefreshCw className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        <div className={`rounded-lg border-2 p-4 ${getLikelihoodBgColor(likelihood)}`}>
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={getLikelihoodColor(likelihood)}>
                {getLikelihoodIcon(likelihood)}
              </div>
              <div>
                <h4 className="font-semibold text-gray-900">Completion Likelihood</h4>
                <p className="text-xs text-gray-600 mt-0.5">
                  Based on {pred.similar_tasks_analyzed} similar tasks
                </p>
              </div>
            </div>
            <div className="text-right">
              <div className={`text-3xl font-bold ${getLikelihoodColor(likelihood)}`}>
                {likelihood.toFixed(0)}%
              </div>
              <div className="text-xs text-gray-600 mt-1">
                {confidence.toFixed(0)}% confidence
              </div>
            </div>
          </div>

          {pred.prediction_reasoning && (
            <p className="text-sm text-gray-700 bg-white bg-opacity-50 rounded p-3">
              {pred.prediction_reasoning}
            </p>
          )}
        </div>

        {historicalContext && (
          <div className="bg-gray-50 rounded-lg border border-gray-200 p-4">
            <div className="flex items-center gap-2 mb-3">
              <Info className="w-4 h-4 text-blue-600" />
              <h4 className="font-semibold text-gray-900">Historical Context</h4>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-600">Category</p>
                <p className="font-medium text-gray-900">{historicalContext.category || 'Uncategorized'}</p>
              </div>
              <div>
                <p className="text-gray-600">Completion Rate</p>
                <p className="font-medium text-gray-900">{historicalContext.completion_rate.toFixed(0)}%</p>
              </div>
              <div>
                <p className="text-gray-600">Similar Tasks</p>
                <p className="font-medium text-gray-900">{historicalContext.total_tasks} total</p>
              </div>
              <div>
                <p className="text-gray-600">Avg Duration</p>
                <p className="font-medium text-gray-900">
                  {Math.round(historicalContext.avg_actual_duration / 60)} min
                </p>
              </div>
            </div>
          </div>
        )}

        {pred.predicted_completion_date && (
          <div className="bg-blue-50 rounded-lg border border-blue-200 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h4 className="font-semibold text-gray-900">Predicted Completion</h4>
            </div>
            <p className="text-lg font-medium text-blue-900">
              {formatDate(pred.predicted_completion_date)}
            </p>
            {pred.suggested_deadline_adjustment && (
              <p className="text-sm text-blue-700 mt-2">
                <span className="font-medium">Suggested adjustment:</span> Add {pred.suggested_deadline_adjustment} buffer time
              </p>
            )}
          </div>
        )}

        {riskFactors.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
              <h4 className="font-semibold text-gray-900">Risk Factors ({riskFactors.length})</h4>
            </div>

            <div className="space-y-3">
              {highPriorityRisks.length > 0 && (
                <div className="space-y-2">
                  {highPriorityRisks.map((risk) => (
                    <RiskFactorCard key={risk.id} risk={risk} />
                  ))}
                </div>
              )}

              {mediumLowRisks.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-900 font-medium list-none">
                    <span className="flex items-center gap-2">
                      <span className="transform transition-transform group-open:rotate-90">▶</span>
                      Show {mediumLowRisks.length} additional risk{mediumLowRisks.length !== 1 ? 's' : ''}
                    </span>
                  </summary>
                  <div className="mt-2 space-y-2">
                    {mediumLowRisks.map((risk) => (
                      <RiskFactorCard key={risk.id} risk={risk} />
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
        )}

        {riskFactors.length === 0 && (
          <div className="bg-green-50 rounded-lg border border-green-200 p-4">
            <div className="flex items-center gap-2 text-green-800">
              <CheckCircle className="w-5 h-5" />
              <p className="font-medium">No significant risk factors identified</p>
            </div>
            <p className="text-sm text-green-700 mt-2">
              This task has favorable conditions for completion on schedule.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function RiskFactorCard({ risk }: { risk: RiskFactor }) {
  return (
    <div className={`rounded-lg border p-3 ${getSeverityColor(risk.severity)}`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold uppercase tracking-wide">
              {risk.severity}
            </span>
            <span className="text-xs text-gray-600">•</span>
            <span className="text-xs text-gray-600 capitalize">
              {risk.factor_type.replace('_', ' ')}
            </span>
          </div>
          <h5 className="font-semibold text-sm mb-1">{risk.title}</h5>
          <p className="text-sm opacity-90">{risk.description}</p>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold">{risk.impact_score.toFixed(0)}</div>
          <div className="text-xs opacity-75">impact</div>
        </div>
      </div>

      {risk.mitigation_suggestion && risk.is_actionable && (
        <div className="mt-2 pt-2 border-t border-current border-opacity-20">
          <p className="text-xs font-medium mb-1">Mitigation:</p>
          <p className="text-xs opacity-90">{risk.mitigation_suggestion}</p>
        </div>
      )}
    </div>
  );
}

function getSeverityColor(severity: string) {
  switch (severity) {
    case 'critical': return 'bg-red-100 text-red-900 border-red-300';
    case 'high': return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'medium': return 'bg-yellow-100 text-yellow-900 border-yellow-300';
    case 'low': return 'bg-blue-100 text-blue-900 border-blue-300';
    default: return 'bg-gray-100 text-gray-900 border-gray-300';
  }
}
