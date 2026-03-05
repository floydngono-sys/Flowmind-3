import { useGoalProgress } from '../../hooks/useGoalProgress';
import { TrendingUp, Clock, Zap, AlertCircle, CheckCircle } from 'lucide-react';

interface ProgressDashboardProps {
  goalId: string | null;
  compact?: boolean;
}

export function ProgressDashboard({ goalId, compact = false }: ProgressDashboardProps) {
  const { metrics, pomodoroStats, loading, progress, daysRemaining, isOverdue } = useGoalProgress(goalId);

  if (loading || !metrics || !pomodoroStats) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <p className="text-gray-500 text-sm">Loading progress metrics...</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-900">Progress</h3>
          <span className="text-2xl font-bold text-blue-600">{progress}%</span>
        </div>

        <div className="w-full bg-gray-200 rounded-full h-2 mb-3">
          <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-gray-600">Tasks</p>
            <p className="font-bold text-gray-900">
              {metrics.subtasksCompleted}/{metrics.subtasksTotal}
            </p>
          </div>
          <div>
            <p className="text-gray-600">Pomodoros</p>
            <p className="font-bold text-gray-900">
              {metrics.sessionsCompleted}/{metrics.sessionsPlanned}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-6">Progress Overview</h3>

        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Completion</span>
            <span className="text-sm font-bold text-gray-900">{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-4">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 h-4 rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-blue-50 rounded-lg p-4 flex items-start gap-3">
            <CheckCircle size={20} className="text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-blue-600 font-medium">Subtasks Completed</p>
              <p className="text-2xl font-bold text-blue-900 mt-1">
                {metrics.subtasksCompleted} / {metrics.subtasksTotal}
              </p>
            </div>
          </div>

          <div className="bg-amber-50 rounded-lg p-4 flex items-start gap-3">
            <Zap size={20} className="text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-xs text-amber-600 font-medium">Pomodoros Completed</p>
              <p className="text-2xl font-bold text-amber-900 mt-1">
                {metrics.sessionsCompleted} / {metrics.sessionsPlanned}
              </p>
            </div>
          </div>
        </div>

        {metrics.currentSubtask && (
          <div className="mt-6 p-4 border border-gray-200 rounded-lg bg-gray-50">
            <p className="text-xs text-gray-600 font-medium mb-2">Current Subtask</p>
            <p className="font-semibold text-gray-900">
              {metrics.currentSubtask.order}. {metrics.currentSubtask.title}
            </p>
            <p className="text-xs text-gray-600 mt-2">
              {metrics.currentSubtask.order} of {metrics.currentSubtask.total}
            </p>
          </div>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Time Metrics</h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-green-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={16} className="text-green-600" />
              <p className="text-xs text-green-600 font-medium">Time Spent</p>
            </div>
            <p className="text-2xl font-bold text-green-900">{metrics.actualTimeSpent}m</p>
          </div>

          <div className="bg-orange-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={16} className="text-orange-600" />
              <p className="text-xs text-orange-600 font-medium">Remaining</p>
            </div>
            <p className="text-2xl font-bold text-orange-900">{metrics.estimatedTimeRemaining}m</p>
          </div>

          <div className="bg-cyan-50 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock size={16} className="text-cyan-600" />
              <p className="text-xs text-cyan-600 font-medium">Avg per Pomodoro</p>
            </div>
            <p className="text-2xl font-bold text-cyan-900">{pomodoroStats.averageCompletionTime}m</p>
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Pomodoro Stats</h3>

        <div className="space-y-3">
          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-700">Total Pomodoros</span>
            <span className="font-bold text-gray-900">{pomodoroStats.totalPlanned}</span>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-700">Completed</span>
            <span className="font-bold text-gray-900">{pomodoroStats.totalCompleted}</span>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-700">Completion Rate</span>
            <span className="font-bold text-gray-900">{pomodoroStats.completionRate}%</span>
          </div>
        </div>
      </div>

      {daysRemaining !== null && (
        <div
          className={`rounded-xl p-4 flex items-center gap-3 border ${
            isOverdue ? 'bg-red-50 border-red-200' : 'bg-blue-50 border-blue-200'
          }`}
        >
          <AlertCircle size={20} className={isOverdue ? 'text-red-600' : 'text-blue-600'} />
          <div>
            <p className={`text-sm font-medium ${isOverdue ? 'text-red-700' : 'text-blue-700'}`}>
              {isOverdue ? `${Math.abs(daysRemaining)} days overdue` : `${daysRemaining} days remaining`}
            </p>
            <p className={`text-xs ${isOverdue ? 'text-red-600' : 'text-blue-600'}`}>
              {isOverdue ? 'Consider rescheduling your goal.' : 'Keep up the pace to meet your target!'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
