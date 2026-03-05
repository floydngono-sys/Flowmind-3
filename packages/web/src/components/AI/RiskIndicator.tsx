import { AlertTriangle, AlertCircle, CheckCircle, Lightbulb } from 'lucide-react';

interface Risk {
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  mitigation: string;
}

interface RiskIndicatorProps {
  risks: Risk[];
  overallRiskLevel: 'low' | 'medium' | 'high';
}

export function RiskIndicator({ risks, overallRiskLevel }: RiskIndicatorProps) {
  const getRiskIcon = (severity: string) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle size={20} className="text-red-600" />;
      case 'medium':
        return <AlertCircle size={20} className="text-yellow-600" />;
      default:
        return <CheckCircle size={20} className="text-green-600" />;
    }
  };

  const getRiskBg = (severity: string) => {
    switch (severity) {
      case 'high':
        return 'bg-red-50 border-red-200';
      case 'medium':
        return 'bg-yellow-50 border-yellow-200';
      default:
        return 'bg-green-50 border-green-200';
    }
  };

  const getRiskLevelColor = () => {
    switch (overallRiskLevel) {
      case 'high':
        return 'text-red-600';
      case 'medium':
        return 'text-yellow-600';
      default:
        return 'text-green-600';
    }
  };

  const getRiskLevelBg = () => {
    switch (overallRiskLevel) {
      case 'high':
        return 'bg-red-50';
      case 'medium':
        return 'bg-yellow-50';
      default:
        return 'bg-green-50';
    }
  };

  if (risks.length === 0 && overallRiskLevel === 'low') {
    return (
      <div className={`p-4 rounded-lg border ${getRiskLevelBg()} border-green-200`}>
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle size={20} className="text-green-600" />
          <p className="font-semibold text-green-900">No significant risks identified</p>
        </div>
        <p className="text-sm text-green-700">This decomposition looks solid and ready to execute.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold text-gray-900">Risk Assessment</h3>
        <div className={`px-3 py-1 rounded-full text-sm font-semibold ${getRiskLevelColor()}`}>
          {overallRiskLevel === 'high' && 'High Risk'}
          {overallRiskLevel === 'medium' && 'Medium Risk'}
          {overallRiskLevel === 'low' && 'Low Risk'}
        </div>
      </div>

      {risks.length > 0 && (
        <div className="space-y-2">
          {risks.map((risk, index) => (
            <div key={index} className={`p-4 rounded-lg border ${getRiskBg(risk.severity)}`}>
              <div className="flex gap-3">
                <div className="flex-shrink-0 mt-0.5">{getRiskIcon(risk.severity)}</div>
                <div className="flex-1">
                  <p className="font-semibold text-gray-900">{risk.title}</p>
                  <p className="text-sm text-gray-700 mt-1">{risk.description}</p>

                  <div className="mt-2 p-2 bg-white bg-opacity-50 rounded flex gap-2">
                    <Lightbulb size={16} className="text-blue-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Mitigation:</span> {risk.mitigation}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {overallRiskLevel === 'high' && (
        <div className="p-3 bg-red-100 border border-red-300 rounded-lg">
          <p className="text-sm font-semibold text-red-900">
            Consider breaking down this goal further or seeking expert guidance before starting.
          </p>
        </div>
      )}
    </div>
  );
}
