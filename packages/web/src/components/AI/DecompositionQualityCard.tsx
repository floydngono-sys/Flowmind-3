import { BarChart3, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface QualityMetrics {
  subtaskQuality: number;
  complexityAccuracy: number;
  durationAccuracy: number;
  dependencyAccuracy: number;
  overallScore: number;
}

interface DecompositionQualityCardProps {
  metrics: QualityMetrics;
  confidenceScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  subtaskCount: number;
}

export function DecompositionQualityCard({
  metrics,
  confidenceScore,
  riskLevel,
  subtaskCount,
}: DecompositionQualityCardProps) {
  const getQualityColor = (score: number) => {
    if (score >= 0.8) return 'text-green-600';
    if (score >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getQualityBg = (score: number) => {
    if (score >= 0.8) return 'bg-green-50';
    if (score >= 0.6) return 'bg-yellow-50';
    return 'bg-red-50';
  };

  const riskColors = {
    low: { text: 'text-green-600', bg: 'bg-green-50', label: 'Low Risk' },
    medium: { text: 'text-yellow-600', bg: 'bg-yellow-50', label: 'Medium Risk' },
    high: { text: 'text-red-600', bg: 'bg-red-50', label: 'High Risk' },
  };

  const risk = riskColors[riskLevel];

  return (
    <div className="w-full bg-white rounded-lg border border-gray-200 p-5 space-y-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="flex items-center gap-2 text-lg font-bold text-gray-900">
          <BarChart3 size={20} className="text-blue-600" />
          Decomposition Quality
        </h3>
        <div className={`px-3 py-1 rounded-full text-sm font-medium ${risk.bg} ${risk.text}`}>
          {risk.label}
        </div>
      </div>

      <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg">
        <div>
          <p className="text-sm text-gray-600 font-medium">Overall Quality Score</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{Math.round(metrics.overallScore * 100)}/100</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <div className="text-sm font-medium text-gray-600">Confidence</div>
          <div className="text-2xl font-bold text-indigo-600">{Math.round(confidenceScore * 100)}%</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Subtask Quality', score: metrics.subtaskQuality },
          { label: 'Complexity Accuracy', score: metrics.complexityAccuracy },
          { label: 'Duration Accuracy', score: metrics.durationAccuracy },
          { label: 'Dependency Accuracy', score: metrics.dependencyAccuracy },
        ].map((metric) => (
          <div key={metric.label} className={`p-3 rounded-lg ${getQualityBg(metric.score)}`}>
            <p className="text-xs text-gray-600 font-medium">{metric.label}</p>
            <p className={`text-lg font-bold mt-1 ${getQualityColor(metric.score)}`}>
              {Math.round(metric.score * 100)}%
            </p>
          </div>
        ))}
      </div>

      <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-900 font-medium">
          {subtaskCount} subtasks generated
          {subtaskCount >= 3 && subtaskCount <= 8 ? (
            <CheckCircle2 size={16} className="inline ml-2 text-green-600" />
          ) : subtaskCount < 3 ? (
            <span className="text-orange-600 ml-2">May be too few</span>
          ) : (
            <span className="text-orange-600 ml-2">May be too many</span>
          )}
        </p>
      </div>

      {riskLevel === 'high' && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex gap-3">
          <AlertTriangle size={18} className="text-red-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-red-900">Review Recommended</p>
            <p className="text-xs text-red-700 mt-1">This decomposition has high complexity. Consider breaking down further or seeking clarification.</p>
          </div>
        </div>
      )}
    </div>
  );
}
