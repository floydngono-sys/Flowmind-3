import { useState, useEffect } from 'react';
import { Clock, ChevronDown, Trash2, TrendingUp, BarChart3, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { historicalPatternService } from '../../services/HistoricalPatternService';

type CompletedTask = {
  id: string;
  title: string;
  actual_duration: number;
  estimated_duration: number | null;
  remaining_seconds: number | null;
  completed_at: string;
  updated_at: string;
  plan_id: string | null;
  priority: 'high' | 'medium' | 'low';
  category: string | null;
  goal_parent_id: string | null;
  is_goal: boolean;
  status: string;
  ai_plans: {
    goal_name: string | null;
    goal_text: string;
  }[];
};

type TaskSessions = {
  [taskId: string]: number;
};

type TaskFocusStats = {
  [taskId: string]: {
    totalSessions: number;
    totalMinutes: number;
  };
};

type GoalGroup = {
  goalId: string;
  goal: string;
  category?: string | null;
  priority: 'high' | 'medium' | 'low';
  totalDuration: number;
  totalSessions: number;
  totalFocusMinutes: number;
  goalTask: CompletedTask;
  subtasks: CompletedTask[];
};

export function SessionHistory() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<CompletedTask[]>([]);
  const [taskSessions, setTaskSessions] = useState<TaskSessions>({});
  const [taskFocusStats, setTaskFocusStats] = useState<TaskFocusStats>({});
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());
  const [selectedGoals, setSelectedGoals] = useState<Set<string>>(new Set());
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteType, setDeleteType] = useState<'goals' | 'sessions'>('goals');
  const [categoryStats, setCategoryStats] = useState<any>(null);
  const [calculatingPatterns, setCalculatingPatterns] = useState(false);

  useEffect(() => {
    if (user) {
      loadCompletedTasks();
      loadCategoryStats();
    }
  }, [user]);

  const loadCompletedTasks = async () => {
    if (!user) return;

    const selectFields = `
      id,
      title,
      actual_duration,
      estimated_duration,
      remaining_seconds,
      completed_at,
      updated_at,
      plan_id,
      priority,
      category,
      goal_parent_id,
      is_goal,
      status,
      ai_plans (
        goal_name,
        goal_text
      )
    `;

    const topLevelResult = await supabase
      .from('tasks')
      .select(selectFields)
      .eq('user_id', user.id)
      .eq('completed', true)
      .is('goal_parent_id', null)
      .order('completed_at', { ascending: false });

    if (topLevelResult.error) {
      console.error('Error loading completed tasks:', topLevelResult.error);
      return;
    }

    const completedGoalIds = (topLevelResult.data || [])
      .filter(t => t.is_goal)
      .map(t => t.id);

    let allSubtasks: CompletedTask[] = [];
    if (completedGoalIds.length > 0) {
      const subtasksResult = await supabase
        .from('tasks')
        .select(selectFields)
        .eq('user_id', user.id)
        .in('goal_parent_id', completedGoalIds)
        .eq('is_goal', false)
        .order('order_index', { ascending: true });

      if (!subtasksResult.error) {
        allSubtasks = subtasksResult.data || [];
      }
    }

    const allTasks = [...(topLevelResult.data || []), ...allSubtasks];
    setTasks(allTasks);

    await loadTaskFocusStats(allTasks, user.id);
    setExpandedGoals(new Set());
    setSelectedGoals(new Set());
    setSelectedSessions(new Set());
  };

  const loadCategoryStats = async () => {
    if (!user) return;
    const stats = await historicalPatternService.getCategoryStats(user.id);
    setCategoryStats(stats);
  };

  const calculatePatterns = async () => {
    if (!user) return;
    setCalculatingPatterns(true);
    await historicalPatternService.calculateAndStorePatterns(user.id);
    await loadCategoryStats();
    setCalculatingPatterns(false);
  };

  const loadTaskFocusStats = async (tasksToLoad: CompletedTask[], userId: string) => {
    const taskIds = tasksToLoad.map(t => t.id);
    if (taskIds.length === 0) {
      setTaskSessions({});
      setTaskFocusStats({});
      return;
    }

    const { data, error } = await supabase
      .from('focus_sessions')
      .select('task_id, COUNT(*) as session_count, SUM(focus_minutes) as total_minutes')
      .eq('user_id', userId)
      .in('task_id', taskIds)
      .group_by('task_id');

    if (error) {
      console.error('Error loading task focus stats:', error);
      setTaskSessions({});
      setTaskFocusStats({});
      return;
    }

    const sessionMap: TaskSessions = {};
    const statsMap: TaskFocusStats = {};
    (data || []).forEach((row: any) => {
      if (row.task_id) {
        const count = row.session_count || 0;
        const minutes = row.total_minutes || 0;
        sessionMap[row.task_id] = count;
        statsMap[row.task_id] = {
          totalSessions: count,
          totalMinutes: minutes,
        };
      }
    });

    setTaskSessions(sessionMap);
    setTaskFocusStats(statsMap);
  };

  const groupTasksByGoal = (): { grouped: GoalGroup[]; goalsWithoutSubtasks: CompletedTask[]; sessions: CompletedTask[] } => {
    const groupMap: { [key: string]: GoalGroup } = {};
    const sessionsGroup: CompletedTask[] = [];
    const goalsWithoutSubtasksGroup: CompletedTask[] = [];
    const assignedSubtaskIds = new Set<string>();

    tasks.forEach((task) => {
      if (!task.goal_parent_id && task.is_goal) {
        const goalKey = task.id;
        if (!groupMap[goalKey]) {
          groupMap[goalKey] = {
            goalId: task.id,
            goal: task.title,
            category: task.category,
            priority: task.priority,
            totalDuration: 0,
            totalSessions: taskSessions[task.id] || 0,
            totalFocusMinutes: taskFocusStats[task.id]?.totalMinutes || 0,
            goalTask: task,
            subtasks: [],
          };
        }
      }
    });

    tasks.forEach((task) => {
      if (task.goal_parent_id && !task.is_goal) {
        const goalKey = task.goal_parent_id;
        if (groupMap[goalKey]) {
          groupMap[goalKey].subtasks.push(task);
          groupMap[goalKey].totalDuration += task.actual_duration || 0;
          groupMap[goalKey].totalSessions += taskSessions[task.id] || 0;
          groupMap[goalKey].totalFocusMinutes += taskFocusStats[task.id]?.totalMinutes || 0;
          assignedSubtaskIds.add(task.id);
        }
      }
    });

    tasks.forEach((task) => {
      if (!task.goal_parent_id && !task.is_goal && !assignedSubtaskIds.has(task.id)) {
        sessionsGroup.push(task);
      }
    });

    const grouped: GoalGroup[] = [];
    Object.values(groupMap).forEach((group) => {
      if (group.subtasks.length > 0) {
        grouped.push(group);
      } else {
        goalsWithoutSubtasksGroup.push(group.goalTask);
      }
    });

    const groupedGoalIds = new Set(Object.keys(groupMap));
    tasks.forEach((task) => {
      if (task.is_goal && !groupedGoalIds.has(task.id) && !assignedSubtaskIds.has(task.id)) {
        goalsWithoutSubtasksGroup.push(task);
      }
    });

    return { grouped, goalsWithoutSubtasks: goalsWithoutSubtasksGroup, sessions: sessionsGroup };
  };

  const toggleGoalExpand = (goalId: string) => {
    setExpandedGoals(prev => {
      const next = new Set(prev);
      if (next.has(goalId)) next.delete(goalId);
      else next.add(goalId);
      return next;
    });
  };

  const toggleGoalSelection = (goalId: string) => {
    setSelectedGoals(prev => {
      const next = new Set(prev);
      if (next.has(goalId)) next.delete(goalId);
      else next.add(goalId);
      return next;
    });
  };

  const toggleSessionSelection = (taskId: string) => {
    setSelectedSessions(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const selectAllGoals = () => {
    const { grouped, goalsWithoutSubtasks } = groupTasksByGoal();
    const allGoalIds = [
      ...grouped.map(g => g.goalId),
      ...goalsWithoutSubtasks.map(g => g.id)
    ];
    setSelectedGoals(new Set(allGoalIds));
  };

  const deselectAllGoals = () => setSelectedGoals(new Set());

  const selectAllSessions = () => {
    const { sessions } = groupTasksByGoal();
    setSelectedSessions(new Set(sessions.map(t => t.id)));
  };

  const deselectAllSessions = () => setSelectedSessions(new Set());

  const handleDeleteClick = (type: 'goals' | 'sessions') => {
    setDeleteType(type);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    if (deleteType === 'goals' && selectedGoals.size > 0) {
      for (const goalId of Array.from(selectedGoals)) {
        const subtaskIds = tasks
          .filter(t => t.goal_parent_id === goalId)
          .map(t => t.id);

        if (subtaskIds.length > 0) {
          await supabase.from('tasks').delete().in('id', subtaskIds);
        }

        await supabase.from('tasks').delete().eq('id', goalId);
      }

      setSelectedGoals(new Set());
    } else if (deleteType === 'sessions' && selectedSessions.size > 0) {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .in('id', Array.from(selectedSessions));

      if (error) console.error('Error deleting sessions:', error);
      setSelectedSessions(new Set());
    }

    setShowDeleteConfirm(false);
    await loadCompletedTasks();
  };

  const cancelDelete = () => setShowDeleteConfirm(false);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-700';
      case 'medium': return 'bg-yellow-100 text-yellow-700';
      case 'low': return 'bg-green-100 text-green-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const getAvgFocusMinutes = (taskId: string): number => {
    const stats = taskFocusStats[taskId];
    if (!stats || stats.totalSessions === 0) return 0;
    return Math.round((stats.totalMinutes / stats.totalSessions) * 10) / 10;
  };

  const { grouped, goalsWithoutSubtasks, sessions } = groupTasksByGoal();
  const hasAnyTasks = tasks.length > 0;

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Completed Tasks</h2>
        <button
          onClick={calculatePatterns}
          disabled={calculatingPatterns}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg transition-colors"
        >
          <RefreshCw size={16} className={calculatingPatterns ? 'animate-spin' : ''} />
          {calculatingPatterns ? 'Calculating...' : 'Calculate Patterns'}
        </button>
      </div>

      {categoryStats && categoryStats.totalCategories > 0 && (
        <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-lg border-2 border-blue-200 p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-blue-100 rounded-lg">
                <BarChart3 className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Categories</p>
                <p className="text-2xl font-bold text-gray-900">{categoryStats.totalCategories}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg border-2 border-green-200 p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-green-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Completed Tasks</p>
                <p className="text-2xl font-bold text-gray-900">{categoryStats.totalCompletedTasks}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg border-2 border-purple-200 p-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Clock className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Avg Completion Rate</p>
                <p className="text-2xl font-bold text-gray-900">{categoryStats.averageCompletionRate.toFixed(0)}%</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {categoryStats && categoryStats.categories.length > 0 && (
        <div className="mb-6 bg-white rounded-lg border-2 border-gray-200 overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-gray-50 to-gray-100 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Category Performance</h3>
            <p className="text-sm text-gray-600 mt-1">Historical patterns used for AI predictions</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Tasks</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Completion Rate</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Avg Duration</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {categoryStats.categories.map((cat: any, idx: number) => (
                  <tr key={idx} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {cat.category}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                      {cat.totalTasks}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-[100px]">
                          <div
                            className={`h-2 rounded-full ${
                              cat.completionRate >= 75 ? 'bg-green-500' :
                              cat.completionRate >= 50 ? 'bg-yellow-500' :
                              'bg-red-500'
                            }`}
                            style={{ width: `${cat.completionRate}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium text-gray-900">{cat.completionRate.toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {Math.round(cat.avgDuration / 60)}m
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        cat.durationAccuracy >= 80 && cat.durationAccuracy <= 120 ? 'bg-green-100 text-green-800' :
                        cat.durationAccuracy >= 60 && cat.durationAccuracy <= 140 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {cat.durationAccuracy.toFixed(0)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {(grouped.length > 0 || goalsWithoutSubtasks.length > 0) && (
          <div>
            <div className="flex items-center justify-between mb-4">
              {selectedGoals.size > 0 && (
                <button
                  onClick={() => handleDeleteClick('goals')}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                >
                  <Trash2 size={16} />
                  Delete Selected ({selectedGoals.size})
                </button>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                        <input
                          type="checkbox"
                          checked={selectedGoals.size > 0 && selectedGoals.size === grouped.length + goalsWithoutSubtasks.length}
                          ref={input => {
                            if (input) {
                              input.indeterminate = selectedGoals.size > 0 && selectedGoals.size < grouped.length + goalsWithoutSubtasks.length;
                            }
                          }}
                          onChange={() => {
                            const totalGoals = grouped.length + goalsWithoutSubtasks.length;
                            if (selectedGoals.size === totalGoals) {
                              deselectAllGoals();
                            } else {
                              selectAllGoals();
                            }
                          }}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Goal Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Initial Duration</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actual Duration</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Sessions</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Avg Focus</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Completion Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {grouped.map((group) => (
                      <>
                        <tr key={`goal-${group.goalId}`} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={selectedGoals.has(group.goalId)}
                              onChange={() => toggleGoalSelection(group.goalId)}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => toggleGoalExpand(group.goalId)}
                                className="p-1 hover:bg-gray-100 rounded transition-colors"
                                title={expandedGoals.has(group.goalId) ? 'Collapse' : 'Expand'}
                              >
                                <ChevronDown
                                  size={18}
                                  className={`text-gray-600 transition-transform ${
                                    expandedGoals.has(group.goalId) ? 'rotate-0' : '-rotate-90'
                                  }`}
                                />
                              </button>
                              <span className="text-sm font-medium text-gray-900">{group.goal}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                              group.priority === 'high' ? 'bg-red-100 text-red-800' :
                              group.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-green-100 text-green-800'
                            }`}>
                              {group.priority.charAt(0).toUpperCase() + group.priority.slice(1)}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {group.goalTask.estimated_duration != null ? `${group.goalTask.estimated_duration}m` : '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {group.totalDuration}m
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                            {group.totalSessions}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                            {group.totalSessions > 0 ? `${Math.round((group.totalFocusMinutes / group.totalSessions) * 10) / 10}m` : '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {group.category ? (
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                                {group.category}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-400">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                            {formatDate(group.goalTask.completed_at || group.goalTask.updated_at)}
                          </td>
                        </tr>
                        {expandedGoals.has(group.goalId) && (
                          <tr key={`subtasks-${group.goalId}`} className="bg-gray-50 border-b border-gray-200">
                            <td colSpan={9} className="px-6 py-4">
                              <div className="space-y-3">
                                {group.subtasks.map((task) => (
                                  <div key={task.id} className="p-4 bg-white border border-gray-200 rounded-lg">
                                    <div className="flex items-center gap-3 mb-3">
                                      <div className="w-6 h-6 border-2 border-green-500 rounded-full bg-green-50 flex-shrink-0" />
                                      <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                          <span className="text-gray-500 line-through">{task.title}</span>
                                          <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getPriorityColor(task.priority)}`}>
                                            {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-4 text-sm text-gray-600">
                                          <span>
                                            <span className="font-medium">Duration:</span>{' '}
                                            {task.estimated_duration != null ? `${task.estimated_duration}m` : `${task.actual_duration}m`}
                                          </span>
                                          <span>
                                            <span className="font-medium">Sessions:</span>{' '}
                                            {taskSessions[task.id] || 0}
                                          </span>
                                          <span>
                                            <span className="font-medium">Avg Focus:</span>{' '}
                                            {getAvgFocusMinutes(task.id) > 0 ? `${getAvgFocusMinutes(task.id)}m` : '-'}
                                          </span>
                                          <span>
                                            <span className="font-medium">Remaining:</span>{' '}
                                            {task.remaining_seconds != null ? `${Math.ceil(task.remaining_seconds / 60)}m` : '-'}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm text-gray-600">Status:</span>
                                      <div className="flex gap-2">
                                        {(['not_started', 'started', 'paused', 'completed'] as const).map((s) => (
                                          <button
                                            key={s}
                                            disabled
                                            className={`px-3 py-1 text-xs font-medium rounded-full border transition-all ${
                                              s === 'completed'
                                                ? 'bg-green-100 text-green-700 border-green-300'
                                                : 'bg-white text-gray-400 border-gray-200 opacity-50'
                                            }`}
                                          >
                                            {s === 'not_started' ? 'Not Started' : s.charAt(0).toUpperCase() + s.slice(1)}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                    {goalsWithoutSubtasks.map((goal) => (
                      <tr key={`goal-no-subtasks-${goal.id}`} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={selectedGoals.has(goal.id)}
                            onChange={() => toggleGoalSelection(goal.id)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm font-medium text-gray-900">{goal.title}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            goal.priority === 'high' ? 'bg-red-100 text-red-800' :
                            goal.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-green-100 text-green-800'
                          }`}>
                            {goal.priority.charAt(0).toUpperCase() + goal.priority.slice(1)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {goal.estimated_duration != null ? `${goal.estimated_duration}m` : '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {goal.actual_duration}m
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                          {taskSessions[goal.id] || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 font-medium">
                          {getAvgFocusMinutes(goal.id) > 0 ? `${getAvgFocusMinutes(goal.id)}m` : '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {goal.category ? (
                            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-800">
                              {goal.category}
                            </span>
                          ) : (
                            <span className="text-xs text-gray-400">-</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                          {formatDate(goal.completed_at || goal.updated_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {sessions.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">Sessions</h3>
              {selectedSessions.size > 0 && (
                <button
                  onClick={() => handleDeleteClick('sessions')}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
                >
                  <Trash2 size={16} />
                  Delete Selected ({selectedSessions.size})
                </button>
              )}
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12"></th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Initial Duration</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actual Duration</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Completed</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {sessions.map((task) => (
                      <tr key={task.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={selectedSessions.has(task.id)}
                            onChange={() => toggleSessionSelection(task.id)}
                            className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm font-medium text-gray-900">{task.title}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs font-medium rounded-full capitalize ${getPriorityColor(task.priority)}`}>
                            {task.priority}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm text-gray-600">{task.category || '-'}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-sm text-gray-900">
                            <Clock size={14} className="text-gray-500" />
                            {task.estimated_duration != null ? `${task.estimated_duration}m` : '-'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1 text-sm text-gray-900">
                            <Clock size={14} className="text-gray-500" />
                            {task.actual_duration}m
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-600">
                            {formatDate(task.completed_at || task.updated_at)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-700">
                            Completed
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!hasAnyTasks && (
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12"></th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Duration</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date Completed</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
              </table>
            </div>
            <div className="text-center py-12 text-gray-500">
              <Clock size={48} className="mx-auto mb-4 text-gray-400" />
              <p>No completed tasks found</p>
            </div>
          </div>
        )}
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-100 rounded-full">
                <Trash2 size={24} className="text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900">Confirm Deletion</h3>
            </div>
            <p className="text-gray-600 mb-6">
              {deleteType === 'goals'
                ? `Are you sure you want to delete ${selectedGoals.size} selected goal${selectedGoals.size > 1 ? 's' : ''}? This will permanently delete all tasks associated with ${selectedGoals.size > 1 ? 'these goals' : 'this goal'}. This action cannot be undone.`
                : `Are you sure you want to delete ${selectedSessions.size} selected session${selectedSessions.size > 1 ? 's' : ''}? This action cannot be undone.`
              }
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
