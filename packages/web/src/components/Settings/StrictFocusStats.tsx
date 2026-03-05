import { useEffect, useState } from 'react';
import { AlertCircle, TrendingDown, Clock, Activity } from 'lucide-react';
import { useStrictFocusMode } from '../../hooks/useStrictFocusMode';

export function StrictFocusStats() {
  const { stats, violations, loading } = useStrictFocusMode();
  const [bestDay, setBestDay] = useState<string | null>(null);
  const [worstDay, setWorstDay] = useState<string | null>(null);

  useEffect(() => {
    if (stats?.violationsByDay) {
      const days = Object.entries(stats.violationsByDay);
      if (days.length > 0) {
        const sorted = days.sort((a, b) => a[1] - b[1]);
        setBestDay(sorted[0][0]);
        setWorstDay(sorted[sorted.length - 1][0]);
      }
    }
  }, [stats]);

  if (loading) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <p className="text-gray-500">Loading statistics...</p>
      </div>
    );
  }

  if (!stats || violations.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <div className="flex items-center gap-3 text-gray-600">
          <AlertCircle size={20} />
          <p className="text-sm">No violations recorded yet. Keep up the focus!</p>
        </div>
      </div>
    );
  }

  const penaltyMinutes = Math.floor(stats.totalPenalty / 60);
  const penaltySeconds = stats.totalPenalty % 60;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Total Violations (7 days)</p>
              <p className="text-3xl font-bold text-gray-900">{stats.totalViolations}</p>
            </div>
            <AlertCircle className="text-red-500" size={24} />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">Total Penalty Applied</p>
              <p className="text-3xl font-bold text-gray-900">
                {penaltyMinutes}m {penaltySeconds}s
              </p>
            </div>
            <Clock className="text-orange-500" size={24} />
          </div>
        </div>
      </div>

      {stats.violationsByType && Object.keys(stats.violationsByType).length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h4 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Activity size={18} />
            Violations by Type (7 days)
          </h4>
          <div className="space-y-3">
            {Object.entries(stats.violationsByType).map(([type, count]) => (
              <div key={type} className="flex items-center justify-between">
                <span className="text-sm text-gray-600 capitalize">
                  {type === 'tab_switch' ? 'Tab Switches' : type === 'blocked_site' ? 'Blocked Sites' : 'Window Blur'}
                </span>
                <span className="text-sm font-semibold text-gray-900">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {bestDay && worstDay && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-green-50 border border-green-200 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-green-700 mb-1">Best Day</p>
                <p className="text-lg font-bold text-green-900">
                  {new Date(bestDay).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </p>
                <p className="text-xs text-green-600 mt-1">
                  {stats.violationsByDay[bestDay] || 0} violations
                </p>
              </div>
              <TrendingDown className="text-green-500" size={24} />
            </div>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-xl p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-red-700 mb-1">Worst Day</p>
                <p className="text-lg font-bold text-red-900">
                  {new Date(worstDay).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </p>
                <p className="text-xs text-red-600 mt-1">
                  {stats.violationsByDay[worstDay] || 0} violations
                </p>
              </div>
              <AlertCircle className="text-red-500" size={24} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
