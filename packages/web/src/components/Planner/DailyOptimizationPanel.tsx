import { useState } from 'react';
import { LayoutList, RefreshCw, ChevronDown, ChevronRight, Coffee, Target, Lightbulb, BarChart2, Calendar } from 'lucide-react';
import { useDailyOptimization } from '../../hooks/useDailyOptimization';
import { FocusBlock, BreakBlock, WeeklyPlanItem } from '../../services/DailyWeeklyOptimizationService';

type PlanView = 'daily' | 'weekly';

export function DailyOptimizationPanel() {
  const { dailyPlan, weeklyPlan, loading, generateDailyPlan, generateWeeklyPlan } = useDailyOptimization();
  const [view, setView] = useState<PlanView>('daily');
  const [hasGenerated, setHasGenerated] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [expandedDay, setExpandedDay] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (view === 'daily') {
      await generateDailyPlan();
    } else {
      await generateWeeklyPlan();
    }
    setHasGenerated(true);
  };

  const getLoadScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-700 bg-green-100';
    if (score >= 60) return 'text-yellow-700 bg-yellow-100';
    if (score >= 40) return 'text-orange-700 bg-orange-100';
    return 'text-red-700 bg-red-100';
  };

  const getLoadLabel = (score: number) => {
    if (score >= 80) return 'Light';
    if (score >= 60) return 'Balanced';
    if (score >= 40) return 'Heavy';
    return 'Overloaded';
  };

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  const getBlockTypeIcon = (type: string) => {
    switch (type) {
      case 'deep_work': return <Target className="w-3.5 h-3.5 text-blue-600" />;
      case 'shallow_work': return <LayoutList className="w-3.5 h-3.5 text-cyan-600" />;
      default: return <LayoutList className="w-3.5 h-3.5 text-gray-500" />;
    }
  };

  const getPriorityDot = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-500';
      case 'medium': return 'bg-yellow-500';
      default: return 'bg-green-500';
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
      <div className="px-5 py-4 bg-gradient-to-r from-green-50 to-teal-50 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <LayoutList className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Daily Optimization</h3>
              <p className="text-xs text-gray-500 mt-0.5">AI-suggested execution order</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-gray-100 rounded-lg p-0.5 text-xs">
              <button
                onClick={() => setView('daily')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  view === 'daily' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                }`}
              >
                Daily
              </button>
              <button
                onClick={() => setView('weekly')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  view === 'weekly' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'
                }`}
              >
                Weekly
              </button>
            </div>
            <button
              onClick={handleGenerate}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Optimizing...' : 'Optimize'}
            </button>
          </div>
        </div>
      </div>

      <div className="p-4">
        {!hasGenerated && !loading && (
          <div className="text-center py-6">
            <LayoutList className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-gray-500">Generate an optimized plan for today</p>
            <p className="text-xs text-gray-400 mt-1">AI orders tasks by priority, energy, and load balance</p>
          </div>
        )}

        {loading && (
          <div className="text-center py-6">
            <RefreshCw className="w-8 h-8 mx-auto mb-3 text-green-500 animate-spin" />
            <p className="text-sm text-gray-600">Optimizing your schedule...</p>
          </div>
        )}

        {view === 'daily' && dailyPlan && !loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-100 text-center">
                <p className="text-lg font-bold text-gray-900">
                  {Math.floor(dailyPlan.total_estimated_minutes / 60)}h{dailyPlan.total_estimated_minutes % 60}m
                </p>
                <p className="text-xs text-gray-500 mt-0.5">Total Work</p>
              </div>
              <div className="bg-gray-50 rounded-lg p-2.5 border border-gray-100 text-center">
                <p className="text-lg font-bold text-gray-900">{dailyPlan.ordered_task_ids.length}</p>
                <p className="text-xs text-gray-500 mt-0.5">Tasks</p>
              </div>
              <div className={`rounded-lg p-2.5 border text-center ${getLoadScoreColor(dailyPlan.load_balance_score)}`}>
                <p className="text-lg font-bold">{getLoadLabel(dailyPlan.load_balance_score)}</p>
                <p className="text-xs mt-0.5 opacity-75">Load</p>
              </div>
            </div>

            {dailyPlan.recommended_start_time && (
              <div className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  Recommended: <span className="font-medium text-gray-900">{dailyPlan.recommended_start_time}</span>
                  {' '}–{' '}
                  <span className="font-medium text-gray-900">{dailyPlan.recommended_end_time}</span>
                </span>
              </div>
            )}

            {dailyPlan.focus_blocks.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-700 mb-2">Focus Schedule</p>
                <div className="space-y-1.5">
                  {dailyPlan.focus_blocks.map((block, i) => (
                    <div key={i} className="flex items-center gap-2.5 p-2.5 bg-blue-50 border border-blue-100 rounded-lg">
                      {getBlockTypeIcon(block.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-900 truncate">{block.taskTitle}</p>
                        <p className="text-xs text-gray-500">{block.durationMinutes}m</p>
                      </div>
                      <span className="text-xs text-blue-700 font-medium flex-shrink-0">
                        {formatTime(block.start)}
                      </span>
                    </div>
                  ))}

                  {dailyPlan.break_blocks.filter(b => b.type !== 'lunch').map((block, i) => (
                    <div key={`break-${i}`} className="flex items-center gap-2.5 p-2 bg-gray-50 border border-gray-100 rounded-lg">
                      <Coffee className="w-3.5 h-3.5 text-gray-400" />
                      <div className="flex-1">
                        <p className="text-xs text-gray-600">{block.label}</p>
                      </div>
                      <span className="text-xs text-gray-500">{block.durationMinutes}m</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {dailyPlan.daily_tips.length > 0 && (
              <div>
                <button
                  onClick={() => setShowTips(!showTips)}
                  className="flex items-center gap-2 w-full text-xs font-semibold text-gray-700 mb-2"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-yellow-500" />
                  Daily Tips ({dailyPlan.daily_tips.length})
                  {showTips ? <ChevronDown className="w-3.5 h-3.5 ml-auto" /> : <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
                </button>
                {showTips && (
                  <div className="space-y-1.5">
                    {dailyPlan.daily_tips.map((tip, i) => (
                      <div key={i} className="flex items-start gap-2 p-2.5 bg-yellow-50 border border-yellow-100 rounded-lg">
                        <span className="text-yellow-600 font-bold text-xs mt-0.5">{i + 1}.</span>
                        <p className="text-xs text-gray-700 leading-relaxed">{tip}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {dailyPlan.optimization_reasoning && (
              <div className="bg-green-50 border border-green-100 rounded-lg p-3">
                <p className="text-xs text-green-800 leading-relaxed">{dailyPlan.optimization_reasoning}</p>
              </div>
            )}
          </div>
        )}

        {view === 'weekly' && weeklyPlan.length > 0 && !loading && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 mb-3">
              <BarChart2 className="w-4 h-4 text-green-600" />
              <p className="text-xs font-semibold text-gray-700">Next 5 Workdays</p>
            </div>

            {weeklyPlan.map((day) => (
              <div
                key={day.date}
                className="border border-gray-200 rounded-lg overflow-hidden"
              >
                <div
                  className="flex items-center gap-3 p-3 cursor-pointer hover:bg-gray-50"
                  onClick={() => setExpandedDay(expandedDay === day.date ? null : day.date)}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">{day.dayLabel}</span>
                      <span className="text-xs text-gray-400">{new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      {day.isOverloaded && (
                        <span className="text-xs font-medium bg-red-100 text-red-700 px-1.5 py-0.5 rounded">Overloaded</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-gray-500">{day.tasks.length} tasks</span>
                      <span className="text-xs text-gray-500">
                        {Math.floor(day.totalMinutes / 60)}h {day.totalMinutes % 60}m
                      </span>
                      <div className="flex-1 bg-gray-200 rounded-full h-1 max-w-16">
                        <div
                          className={`h-full rounded-full ${day.isOverloaded ? 'bg-red-500' : 'bg-green-500'}`}
                          style={{ width: `${Math.min(100, (day.totalMinutes / 480) * 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className={`text-xs font-semibold px-2 py-1 rounded ${getLoadScoreColor(day.loadScore)}`}>
                    {getLoadLabel(day.loadScore)}
                  </div>
                  {expandedDay === day.date ? (
                    <ChevronDown className="w-4 h-4 text-gray-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  )}
                </div>

                {expandedDay === day.date && (
                  <div className="px-3 pb-3 space-y-1.5 border-t border-gray-100">
                    {day.tasks.map(task => (
                      <div key={task.id} className="flex items-center gap-2 py-1.5">
                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getPriorityDot(task.priority)}`} />
                        <span className="text-xs text-gray-700 flex-1 truncate">{task.title}</span>
                        <span className="text-xs text-gray-400">{task.durationMinutes}m</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
