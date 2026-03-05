import { useState } from 'react';
import { Calendar, RefreshCw, Check, X, Clock, TrendingUp, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { useSmartRescheduling } from '../../hooks/useSmartRescheduling';
import { RescheduleSuggestion, RescheduleOption } from '../../services/SmartReschedulingService';

export function SmartReschedulingPanel() {
  const { suggestions, loading, scanForNeeds, applyReschedule, dismissSuggestion } = useSmartRescheduling();
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState<string | null>(null);
  const [hasScanned, setHasScanned] = useState(false);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set());

  const handleScan = async () => {
    await scanForNeeds();
    setHasScanned(true);
  };

  const getSuggestionKey = (s: RescheduleSuggestion) => `${s.taskId || ''}-${s.goalId || ''}`;

  const toggleExpand = (key: string) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const handleApply = async (suggestion: RescheduleSuggestion, option: RescheduleOption) => {
    const key = getSuggestionKey(suggestion);
    setApplying(key);
    try {
      await applyReschedule(
        suggestion.taskId,
        suggestion.goalId,
        suggestion.taskTitle,
        option.date,
        suggestion.reason,
        suggestion.aiReasoning,
        suggestion.currentDate
      );
      setAppliedIds(prev => new Set(prev).add(key));
    } finally {
      setApplying(null);
    }
  };

  const getUrgencyStyles = (urgency: string) => {
    switch (urgency) {
      case 'critical': return { bg: 'bg-red-50 border-red-200', badge: 'bg-red-100 text-red-800' };
      case 'high': return { bg: 'bg-orange-50 border-orange-200', badge: 'bg-orange-100 text-orange-800' };
      case 'medium': return { bg: 'bg-yellow-50 border-yellow-200', badge: 'bg-yellow-100 text-yellow-800' };
      default: return { bg: 'bg-blue-50 border-blue-200', badge: 'bg-blue-100 text-blue-800' };
    }
  };

  const getWorkloadBadge = (workload: string) => {
    switch (workload) {
      case 'light': return 'bg-green-100 text-green-800';
      case 'moderate': return 'bg-yellow-100 text-yellow-800';
      case 'heavy': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 py-4 bg-gradient-to-r from-blue-50 to-cyan-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Calendar className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Smart Rescheduling</h3>
              <p className="text-xs text-gray-500 mt-0.5">One-click AI-powered reschedule</p>
            </div>
          </div>
          <button
            onClick={handleScan}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Scanning...' : 'Scan'}
          </button>
        </div>
      </div>

      <div className="p-4">
        {!hasScanned && !loading && (
          <div className="text-center py-6">
            <Calendar className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-gray-500">Scan for overdue and at-risk tasks</p>
            <p className="text-xs text-gray-400 mt-1">AI suggests optimal reschedule dates</p>
          </div>
        )}

        {loading && (
          <div className="text-center py-6">
            <RefreshCw className="w-8 h-8 mx-auto mb-3 text-blue-500 animate-spin" />
            <p className="text-sm text-gray-600">Finding tasks that need rescheduling...</p>
          </div>
        )}

        {hasScanned && !loading && suggestions.length === 0 && (
          <div className="flex items-center gap-3 p-4 bg-green-50 rounded-lg border border-green-200">
            <Check className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-900">All on track</p>
              <p className="text-xs text-green-700 mt-0.5">No tasks need rescheduling right now.</p>
            </div>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-3">
            {suggestions.map(suggestion => {
              const key = getSuggestionKey(suggestion);
              const isExpanded = expanded.has(key);
              const isApplying = applying === key;
              const isApplied = appliedIds.has(key);
              const styles = getUrgencyStyles(suggestion.urgency);
              const bestOption = suggestion.options[0];

              if (isApplied) return null;

              return (
                <div key={key} className={`border rounded-lg overflow-hidden ${styles.bg}`}>
                  <div
                    className="flex items-start gap-3 p-3 cursor-pointer"
                    onClick={() => toggleExpand(key)}
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-orange-600" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={`text-xs font-semibold px-1.5 py-0.5 rounded uppercase tracking-wide ${styles.badge}`}>
                          {suggestion.urgency}
                        </span>
                        <span className="text-xs text-gray-600 capitalize">{suggestion.reason.replace(/_/g, ' ')}</span>
                      </div>
                      <p className="text-sm font-medium text-gray-900 leading-snug truncate">{suggestion.taskTitle}</p>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={e => { e.stopPropagation(); dismissSuggestion(suggestion.taskId, suggestion.goalId); }}
                        className="p-1 hover:bg-white rounded transition-colors"
                      >
                        <X className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                      {isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                    </div>
                  </div>

                  {bestOption && !isExpanded && (
                    <div className="px-3 pb-3 flex items-center gap-2">
                      <div className="flex-1 text-xs text-gray-600">
                        <Clock className="w-3 h-3 inline mr-1" />
                        Best: <span className="font-medium text-gray-900">{formatDate(bestOption.date)}</span>
                      </div>
                      <button
                        onClick={e => { e.stopPropagation(); handleApply(suggestion, bestOption); }}
                        disabled={isApplying}
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors disabled:opacity-50"
                      >
                        {isApplying ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                        Apply
                      </button>
                    </div>
                  )}

                  {isExpanded && (
                    <div className="px-3 pb-3 border-t border-current border-opacity-10">
                      <p className="text-sm text-gray-700 mt-2 mb-3 leading-relaxed">{suggestion.aiReasoning}</p>

                      <p className="text-xs font-semibold text-gray-700 mb-2">Suggested Dates</p>
                      <div className="space-y-2">
                        {suggestion.options.map((opt, i) => (
                          <div
                            key={i}
                            className={`flex items-center gap-3 p-2.5 rounded-lg border ${
                              opt.isOptimal
                                ? 'bg-blue-50 border-blue-200'
                                : 'bg-white border-gray-200'
                            }`}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="text-sm font-medium text-gray-900">{formatDate(opt.date)}</span>
                                {opt.isOptimal && (
                                  <span className="text-xs font-semibold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">Best</span>
                                )}
                                <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${getWorkloadBadge(opt.workload)}`}>
                                  {opt.workload}
                                </span>
                              </div>
                              <p className="text-xs text-gray-500 leading-snug">{opt.reason}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="text-right">
                                <div className="text-sm font-bold text-gray-900">{opt.confidence}%</div>
                                <div className="text-xs text-gray-500">fit</div>
                              </div>
                              <button
                                onClick={() => handleApply(suggestion, opt)}
                                disabled={isApplying}
                                className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50"
                              >
                                {isApplying ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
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
