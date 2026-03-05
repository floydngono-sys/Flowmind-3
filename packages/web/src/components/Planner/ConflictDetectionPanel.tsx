import { useState } from 'react';
import { AlertTriangle, AlertCircle, CheckCircle, RefreshCw, X, ChevronDown, ChevronRight, Clock, Zap } from 'lucide-react';
import { useConflictDetection } from '../../hooks/useConflictDetection';
import { ScheduleConflict } from '../../services/ConflictDetectionService';

export function ConflictDetectionPanel() {
  const { conflicts, analysis, loading, scanConflicts, resolveConflict, dismissAll } = useConflictDetection();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [hasScanned, setHasScanned] = useState(false);

  const handleScan = async () => {
    await scanConflicts();
    setHasScanned(true);
  };

  const toggleExpand = (id: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const getSeverityStyles = (severity: string) => {
    switch (severity) {
      case 'critical': return { bg: 'bg-red-50 border-red-200', badge: 'bg-red-100 text-red-800', icon: 'text-red-600' };
      case 'high': return { bg: 'bg-orange-50 border-orange-200', badge: 'bg-orange-100 text-orange-800', icon: 'text-orange-600' };
      case 'medium': return { bg: 'bg-yellow-50 border-yellow-200', badge: 'bg-yellow-100 text-yellow-800', icon: 'text-yellow-600' };
      default: return { bg: 'bg-blue-50 border-blue-200', badge: 'bg-blue-100 text-blue-800', icon: 'text-blue-600' };
    }
  };

  const getConflictTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      overlap: 'Overlap',
      overload: 'Day Overload',
      unrealistic_duration: 'Estimate Issue',
      back_to_back: 'No Break',
      insufficient_break: 'Insufficient Break',
      deadline_risk: 'Deadline Risk',
    };
    return labels[type] || type;
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'critical': return 'text-red-700 bg-red-100';
      case 'high': return 'text-orange-700 bg-orange-100';
      case 'medium': return 'text-yellow-700 bg-yellow-100';
      default: return 'text-green-700 bg-green-100';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 py-4 bg-gradient-to-r from-orange-50 to-red-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Conflict Detection</h3>
              <p className="text-xs text-gray-500 mt-0.5">AI alerts for schedule issues</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {conflicts.length > 0 && (
              <button
                onClick={dismissAll}
                className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1 rounded"
              >
                Dismiss all
              </button>
            )}
            <button
              onClick={handleScan}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Scanning...' : 'Scan'}
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        {!hasScanned && !loading && (
          <div className="text-center py-6">
            <AlertCircle className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-gray-500">Click Scan to detect scheduling conflicts</p>
            <p className="text-xs text-gray-400 mt-1">Analyzes overlaps, overloads, and deadline risks</p>
          </div>
        )}

        {loading && (
          <div className="text-center py-6">
            <RefreshCw className="w-8 h-8 mx-auto mb-3 text-orange-500 animate-spin" />
            <p className="text-sm text-gray-600">Analyzing your schedule...</p>
          </div>
        )}

        {hasScanned && !loading && analysis && (
          <div className="mb-4">
            <div className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium ${getRiskColor(analysis.overallRisk)}`}>
              <span>{analysis.summary}</span>
              <span className="uppercase text-xs tracking-wide">{analysis.overallRisk} risk</span>
            </div>
          </div>
        )}

        {hasScanned && !loading && conflicts.length === 0 && (
          <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg border border-green-200">
            <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-900">No conflicts detected</p>
              <p className="text-xs text-green-700 mt-0.5">Your schedule looks healthy and balanced.</p>
            </div>
          </div>
        )}

        {conflicts.length > 0 && (
          <div className="space-y-3">
            {conflicts.map(conflict => {
              const styles = getSeverityStyles(conflict.severity);
              const isExpanded = expanded.has(conflict.id);

              return (
                <div
                  key={conflict.id}
                  className={`border rounded-lg overflow-hidden ${styles.bg}`}
                >
                  <div
                    className="flex items-start gap-3 p-3 cursor-pointer"
                    onClick={() => toggleExpand(conflict.id)}
                  >
                    <AlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${styles.icon}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`text-xs font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide ${styles.badge}`}>
                          {conflict.severity}
                        </span>
                        <span className="text-xs text-gray-600">{getConflictTypeLabel(conflict.conflict_type)}</span>
                      </div>
                      <p className="text-sm font-medium text-gray-900 leading-snug">{conflict.title}</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={e => { e.stopPropagation(); resolveConflict(conflict.id); }}
                        className="p-1 hover:bg-white rounded transition-colors"
                        title="Resolve"
                      >
                        <X className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-3 pb-3 border-t border-current border-opacity-10">
                      <p className="text-sm text-gray-700 mt-2 mb-3 leading-relaxed">{conflict.description}</p>

                      {conflict.suggestion && (
                        <div className="flex items-start gap-2 bg-white bg-opacity-60 rounded-lg p-3 mb-3">
                          <Zap className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-blue-900 mb-1">AI Suggestion</p>
                            <p className="text-xs text-blue-800 leading-relaxed">{conflict.suggestion}</p>
                          </div>
                        </div>
                      )}

                      {conflict.better_time_suggestions && conflict.better_time_suggestions.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-gray-700 mb-2">Better Time Options</p>
                          <div className="space-y-2">
                            {conflict.better_time_suggestions.slice(0, 2).map((option, i) => (
                              <div key={i} className="flex items-center gap-2 bg-white bg-opacity-60 rounded p-2">
                                <Clock className="w-3.5 h-3.5 text-gray-500" />
                                <div className="flex-1">
                                  <p className="text-xs font-medium text-gray-900">
                                    {new Date(option.start).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                                    {' '}at{' '}
                                    {new Date(option.start).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                  <p className="text-xs text-gray-500">{option.reason}</p>
                                </div>
                                <span className="text-xs font-bold text-green-700">{option.score}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <button
                        onClick={() => resolveConflict(conflict.id, 'Resolved via conflict panel')}
                        className="mt-3 w-full text-xs font-medium py-1.5 bg-white bg-opacity-80 hover:bg-opacity-100 text-gray-700 rounded-lg border border-current border-opacity-20 transition-colors"
                      >
                        Mark as Resolved
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
