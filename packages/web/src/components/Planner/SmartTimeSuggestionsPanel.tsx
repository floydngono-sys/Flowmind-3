import { useState } from 'react';
import { Zap, RefreshCw, Check, X, Clock, TrendingUp, Sun, Sunset, Moon } from 'lucide-react';
import { useSmartTimeSuggestions } from '../../hooks/useSmartTimeSuggestions';
import { TimeSuggestion } from '../../services/SmartTimeSuggestionService';

interface SmartTimeSuggestionsPanelProps {
  tasks?: Array<{ id: string; title: string; estimated_duration: number | null; priority: string }>;
}

export function SmartTimeSuggestionsPanel({ tasks = [] }: SmartTimeSuggestionsPanelProps) {
  const {
    suggestions,
    insights,
    loading,
    generateSuggestions,
    loadInsights,
    acceptSuggestion,
    dismissSuggestion,
  } = useSmartTimeSuggestions();

  const [hasGenerated, setHasGenerated] = useState(false);

  const handleGenerate = async () => {
    await generateSuggestions(tasks);
    await loadInsights();
    setHasGenerated(true);
  };

  const getEnergyIcon = (energy: string) => {
    switch (energy) {
      case 'peak': return <Sun className="w-3.5 h-3.5 text-yellow-500" />;
      case 'high': return <Sun className="w-3.5 h-3.5 text-orange-500" />;
      case 'medium': return <Sunset className="w-3.5 h-3.5 text-blue-500" />;
      default: return <Moon className="w-3.5 h-3.5 text-gray-400" />;
    }
  };

  const getEnergyLabel = (energy: string) => {
    switch (energy) {
      case 'peak': return 'Peak Energy';
      case 'high': return 'High Focus';
      case 'medium': return 'Moderate';
      default: return 'Low Energy';
    }
  };

  const getEnergyBadge = (energy: string) => {
    switch (energy) {
      case 'peak': return 'bg-yellow-100 text-yellow-800';
      case 'high': return 'bg-orange-100 text-orange-800';
      case 'medium': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-700';
    if (score >= 60) return 'text-yellow-700';
    return 'text-red-700';
  };

  const formatSlotTime = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const dateLabel = startDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const timeLabel = `${startDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} – ${endDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
    return { dateLabel, timeLabel };
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 py-4 bg-gradient-to-r from-yellow-50 to-amber-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <Zap className="w-5 h-5 text-yellow-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Smart Time Suggestions</h3>
              <p className="text-xs text-gray-500 mt-0.5">Optimal blocks based on your patterns</p>
            </div>
          </div>
          <button
            onClick={handleGenerate}
            disabled={loading || tasks.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-yellow-600 hover:bg-yellow-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            <Zap className={`w-3.5 h-3.5 ${loading ? 'animate-pulse' : ''}`} />
            {loading ? 'Analyzing...' : 'Suggest'}
          </button>
        </div>
      </div>

      <div className="p-4">
        {!hasGenerated && !loading && (
          <div className="text-center py-6">
            <Zap className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-gray-500">Get optimal time block suggestions</p>
            <p className="text-xs text-gray-400 mt-1">
              {tasks.length > 0
                ? `${tasks.length} task${tasks.length > 1 ? 's' : ''} ready for analysis`
                : 'Select tasks in the Planner first'}
            </p>
          </div>
        )}

        {loading && (
          <div className="text-center py-6">
            <RefreshCw className="w-8 h-8 mx-auto mb-3 text-yellow-500 animate-spin" />
            <p className="text-sm text-gray-600">Analyzing your productivity patterns...</p>
          </div>
        )}

        {insights && (
          <div className="mb-4 grid grid-cols-2 gap-2">
            <div className="bg-yellow-50 rounded-lg p-2.5 border border-yellow-100">
              <p className="text-xs text-gray-500 mb-0.5">Peak Time</p>
              <p className="text-sm font-semibold text-gray-900">{insights.peakEnergy}</p>
            </div>
            <div className="bg-yellow-50 rounded-lg p-2.5 border border-yellow-100">
              <p className="text-xs text-gray-500 mb-0.5">Best Day</p>
              <p className="text-sm font-semibold text-gray-900">{insights.bestDay}</p>
            </div>
            <div className="col-span-2 bg-yellow-50 rounded-lg p-2.5 border border-yellow-100">
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-500">Scheduling Consistency</p>
                <p className="text-sm font-semibold text-gray-900">{insights.consistencyScore}%</p>
              </div>
              <div className="mt-1.5 bg-yellow-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-yellow-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${insights.consistencyScore}%` }}
                />
              </div>
              {insights.consistencyScore < 40 && (
                <p className="text-xs text-yellow-700 mt-1">Complete more sessions to improve suggestions</p>
              )}
            </div>
          </div>
        )}

        {hasGenerated && !loading && suggestions.length === 0 && (
          <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <TrendingUp className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-blue-900">No suggestions generated</p>
              <p className="text-xs text-blue-700 mt-0.5">Make sure tasks have estimated durations.</p>
            </div>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-3">
            {suggestions.map(s => {
              const { dateLabel, timeLabel } = formatSlotTime(s.suggested_start, s.suggested_end);

              return (
                <div key={s.id} className="border border-gray-200 rounded-lg overflow-hidden hover:border-yellow-300 transition-colors">
                  <div className="p-3">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-sm font-medium text-gray-900 flex-1 leading-snug">{s.task_title}</p>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => acceptSuggestion(s.id)}
                          className="p-1.5 bg-green-100 hover:bg-green-200 text-green-700 rounded-lg transition-colors"
                          title="Accept"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => dismissSuggestion(s.id)}
                          className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg transition-colors"
                          title="Dismiss"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 mb-2">
                      <div className="flex items-center gap-1 text-xs text-gray-600">
                        <Clock className="w-3 h-3" />
                        <span className="font-medium">{dateLabel}</span>
                      </div>
                      <span className="text-xs text-gray-400">{timeLabel}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`flex items-center gap-1 text-xs px-1.5 py-0.5 rounded font-medium ${getEnergyBadge(s.energy_match)}`}>
                        {getEnergyIcon(s.energy_match)}
                        {getEnergyLabel(s.energy_match)}
                      </span>
                      <span className="text-xs text-gray-500">{s.duration_minutes}m</span>
                      <span className={`text-xs font-semibold ml-auto ${getScoreColor(s.productivity_score)}`}>
                        {s.productivity_score.toFixed(0)}% match
                      </span>
                    </div>

                    {s.reasoning && (
                      <p className="text-xs text-gray-500 mt-2 leading-relaxed line-clamp-2">{s.reasoning}</p>
                    )}

                    {s.alternatives && s.alternatives.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-gray-100">
                        <p className="text-xs text-gray-500 mb-1">Alternatives:</p>
                        <div className="flex flex-wrap gap-1">
                          {s.alternatives.slice(0, 2).map((alt, i) => (
                            <span key={i} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                              {new Date(alt.start).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                              {' '}({alt.score}%)
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
