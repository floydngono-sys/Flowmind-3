import { useState, useEffect, Fragment, useRef } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Clock, Sparkles, ChevronDown, Trash2, AlertTriangle, TrendingUp, Calendar, Zap, LayoutList } from 'lucide-react';
import { AIPlanModal } from '../AI/AIPlanModal';
import { ProgressPredictionPanel } from './ProgressPredictionPanel';
import { ConflictDetectionPanel } from './ConflictDetectionPanel';
import { SmartReschedulingPanel } from './SmartReschedulingPanel';
import { SmartTimeSuggestionsPanel } from './SmartTimeSuggestionsPanel';
import { DailyOptimizationPanel } from './DailyOptimizationPanel';

type AITab = 'prediction' | 'conflicts' | 'reschedule' | 'timeslots' | 'optimize';

interface Subtask {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  estimated_duration: number | null;
  actual_duration: number;
  status: string;
  micro_instructions: string | null;
}

interface GoalRow {
  id: string;
  goalName: string;
  priority: 'high' | 'medium' | 'low';
  totalDuration: number;
  category: string | null;
  status: string;
  subtasks: Subtask[];
  hasSubtasks: boolean;
  source: 'goal_planning_state' | 'tasks';
}

interface PlannerRow {
  type: 'goal' | 'subtask';
  goalId?: string;
  subtaskId?: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  duration: number;
  category: string | null;
  status: string;
}

export function Planner() {
  const { user } = useAuth();
  const [goals, setGoals] = useState<GoalRow[]>([]);
  const [rows, setRows] = useState<PlannerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAIModal, setShowAIModal] = useState(false);
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());
  const [selectedGoals, setSelectedGoals] = useState<Set<string>>(new Set());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'goal' | 'subtask' | 'all'; id: string } | null>(null);
  const [selectedTaskForPrediction, setSelectedTaskForPrediction] = useState<string | null>(null);
  const [selectedTaskTitle, setSelectedTaskTitle] = useState<string>('');
  const [activeAITab, setActiveAITab] = useState<AITab>('prediction');
  const checkAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user) {
      loadPlannerData();
    }
  }, [user]);

  useEffect(() => {
    if (checkAllRef.current) {
      const totalGoals = goals.length;
      checkAllRef.current.indeterminate =
        selectedGoals.size > 0 && selectedGoals.size < totalGoals;
    }
  }, [selectedGoals, goals]);

  const buildTableRows = () => {
    const tableRows: PlannerRow[] = [];

    goals.forEach((goal) => {
      tableRows.push({
        type: 'goal',
        goalId: goal.id,
        title: goal.goalName,
        priority: goal.priority,
        duration: goal.totalDuration,
        category: goal.category,
        status: goal.status,
      });

      if (expandedGoals.has(goal.id) && goal.hasSubtasks) {
        goal.subtasks.forEach((subtask) => {
          tableRows.push({
            type: 'subtask',
            goalId: goal.id,
            subtaskId: subtask.id,
            title: subtask.title,
            priority: subtask.priority,
            duration: subtask.estimated_duration ?? 0,
            category: null,
            status: subtask.status,
          });
        });
      }
    });

    setRows(tableRows);
  };

  useEffect(() => {
    buildTableRows();
  }, [goals, expandedGoals]);

  const clearAllPlannerData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      await Promise.all([
        supabase.from('tasks').delete().eq('user_id', user.id),
        supabase.from('goal_planning_state').delete().eq('user_id', user.id),
        supabase.from('ai_plans').delete().eq('user_id', user.id),
        supabase.from('focus_sessions').delete().eq('user_id', user.id),
        supabase.from('historical_task_patterns').delete().eq('user_id', user.id),
        supabase.from('planning_conversations').delete().eq('user_id', user.id),
        supabase.from('offline_queue').delete().eq('user_id', user.id),
        supabase.from('sync_logs').delete().eq('user_id', user.id),
        supabase.from('devices').delete().eq('user_id', user.id),
        supabase.from('sync_state').delete().eq('user_id', user.id),
        supabase.from('sync_history').delete().eq('user_id', user.id),
        supabase.from('device_sync_queue').delete().eq('user_id', user.id),
        supabase.from('sync_conflicts').delete().eq('user_id', user.id),
        supabase.from('device_sync_status').delete().eq('user_id', user.id),
      ]);

      if (typeof localStorage !== 'undefined') {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && (key.includes('task') || key.includes('goal') || key.includes('sync') || key.includes('device'))) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
      }

      setGoals([]);
      setRows([]);
      setSelectedGoals(new Set());
      setExpandedGoals(new Set());

      await loadPlannerData();
    } catch (error) {
      console.error('Error clearing planner data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPlannerData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const [goalPlanningResult, taskGoalsResult] = await Promise.all([
        supabase
          .from('goal_planning_state')
          .select('id, goal_title, pipeline_state, category, priority')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('tasks')
          .select('id, title, priority, estimated_duration, actual_duration, status, category, completed')
          .eq('user_id', user.id)
          .eq('is_goal', true)
          .eq('completed', false)
          .order('order_index', { ascending: true }),
      ]);

      const newGoals: GoalRow[] = [];

      if (goalPlanningResult.data) {
        for (const goal of goalPlanningResult.data) {
          const { data: subtasksData } = await supabase
            .from('tasks')
            .select('id, title, priority, estimated_duration, actual_duration, status, micro_instructions')
            .eq('goal_planning_state_id', goal.id)
            .order('subtask_order_in_goal', { ascending: true });

          const subtasks: Subtask[] = (subtasksData || []).map(t => ({
            id: t.id,
            title: t.title,
            priority: t.priority || 'medium',
            estimated_duration: t.estimated_duration,
            actual_duration: t.actual_duration || 0,
            status: t.status || 'not_started',
            micro_instructions: t.micro_instructions,
          }));

          const totalDuration = subtasks.reduce(
            (sum, s) => sum + (s.estimated_duration ?? 0),
            0
          );

          newGoals.push({
            id: goal.id,
            goalName: goal.goal_title || 'Unnamed Goal',
            priority: goal.priority || 'medium',
            totalDuration,
            category: goal.category || null,
            status: formatStatus(goal.pipeline_state),
            subtasks,
            hasSubtasks: subtasks.length > 0,
            source: 'goal_planning_state',
          });
        }
      }

      if (taskGoalsResult.data) {
        for (const goal of taskGoalsResult.data) {
          const { data: subtasksData } = await supabase
            .from('tasks')
            .select('id, title, priority, estimated_duration, actual_duration, status, micro_instructions')
            .eq('goal_parent_id', goal.id)
            .eq('user_id', user.id)
            .order('order_index', { ascending: true });

          const subtasks: Subtask[] = (subtasksData || []).map(t => ({
            id: t.id,
            title: t.title,
            priority: t.priority || 'medium',
            estimated_duration: t.estimated_duration,
            actual_duration: t.actual_duration || 0,
            status: t.status || 'not_started',
            micro_instructions: t.micro_instructions,
          }));

          const totalDuration = subtasks.reduce((sum, s) => sum + (s.estimated_duration ?? 0), 0);

          const taskStatus = goal.status === 'completed' || goal.completed
            ? 'Completed'
            : goal.status === 'started'
            ? 'In Progress'
            : 'Not Started';

          newGoals.push({
            id: goal.id,
            goalName: goal.title || 'Unnamed Goal',
            priority: goal.priority || 'medium',
            totalDuration,
            category: goal.category || null,
            status: taskStatus,
            subtasks,
            hasSubtasks: subtasks.length > 0,
            source: 'tasks',
          });
        }
      }

      setGoals(newGoals);
      setSelectedGoals(new Set());
    } catch (error) {
      console.error('Error loading planner data:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatStatus = (status: string) => {
    const statusMap: { [key: string]: string } = {
      'goal_set': 'Goal Set',
      'decomposing': 'Decomposing',
      'decomposed': 'Decomposed',
      'sessions_created': 'Ready',
      'in_progress': 'In Progress',
      'completed': 'Completed',
      'abandoned': 'Abandoned',
    };
    return statusMap[status] || status;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'In Progress': return 'bg-blue-100 text-blue-800';
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'Ready': return 'bg-amber-100 text-amber-800';
      case 'Decomposing': return 'bg-yellow-100 text-yellow-800';
      case 'Decomposed': return 'bg-cyan-100 text-cyan-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getSubtaskStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'border-green-500 bg-green-50';
      case 'started': return 'border-blue-500 bg-blue-50';
      default: return 'border-gray-300 bg-white';
    }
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

  const selectAllGoals = () => {
    setSelectedGoals(new Set(goals.map(g => g.id)));
  };

  const deselectAllGoals = () => setSelectedGoals(new Set());

  const handleDeleteGoal = (goalId: string) => {
    setDeleteTarget({ type: 'goal', id: goalId });
    setShowDeleteConfirm(true);
  };

  const handleDeleteSubtask = (subtaskId: string) => {
    setDeleteTarget({ type: 'subtask', id: subtaskId });
    setShowDeleteConfirm(true);
  };

  const handleDeleteSelected = () => {
    setDeleteTarget({ type: 'goal', id: 'multiple' });
    setShowDeleteConfirm(true);
  };

  const handleClearAllData = () => {
    setDeleteTarget({ type: 'all', id: 'all' });
    setShowDeleteConfirm(true);
  };

  const deleteGoalById = async (goalId: string) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;

    if (goal.source === 'goal_planning_state') {
      const { data: tasksData } = await supabase
        .from('tasks')
        .select('id')
        .eq('goal_planning_state_id', goalId);

      if (tasksData && tasksData.length > 0) {
        await supabase.from('tasks').delete().in('id', tasksData.map(t => t.id));
      }

      await supabase.from('goal_planning_state').delete().eq('id', goalId);
    } else {
      const { data: tasksData } = await supabase
        .from('tasks')
        .select('id')
        .eq('goal_parent_id', goalId);

      if (tasksData && tasksData.length > 0) {
        await supabase.from('tasks').delete().in('id', tasksData.map(t => t.id));
      }

      await supabase.from('tasks').delete().eq('id', goalId);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;

    try {
      if (deleteTarget.type === 'all') {
        await clearAllPlannerData();
      } else if (deleteTarget.type === 'subtask') {
        const { error } = await supabase.from('tasks').delete().eq('id', deleteTarget.id);
        if (error) throw error;

        setGoals(prev => {
          const updated = prev.map(goal => {
            const filtered = goal.subtasks.filter(s => s.id !== deleteTarget.id);
            const newTotalDuration = filtered.reduce((sum, s) => sum + (s.estimated_duration ?? 0), 0);
            return { ...goal, subtasks: filtered, hasSubtasks: filtered.length > 0, totalDuration: newTotalDuration };
          });
          return updated;
        });
      } else if (deleteTarget.id === 'multiple') {
        for (const goalId of Array.from(selectedGoals)) {
          await deleteGoalById(goalId);
        }
        setGoals(prev => prev.filter(g => !selectedGoals.has(g.id)));
        setSelectedGoals(new Set());
      } else {
        await deleteGoalById(deleteTarget.id);
        setGoals(prev => {
          const filtered = prev.filter(g => g.id !== deleteTarget.id);
          return filtered;
        });
      }

      setShowDeleteConfirm(false);
      setDeleteTarget(null);
    } catch (error) {
      console.error('Error deleting:', error);
      setShowDeleteConfirm(false);
      setDeleteTarget(null);
    }
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setDeleteTarget(null);
  };

  const getDeleteMessage = () => {
    if (!deleteTarget) return '';
    if (deleteTarget.type === 'all') {
      return 'Are you sure you want to PERMANENTLY DELETE ALL DATA? This will clear all goals, tasks, sessions, plans, and sync data. This action CANNOT be undone!';
    } else if (deleteTarget.type === 'subtask') {
      return 'Are you sure you want to delete this subtask? This action cannot be undone.';
    } else if (deleteTarget.id === 'multiple') {
      return `Are you sure you want to delete ${selectedGoals.size} selected goal${selectedGoals.size > 1 ? 's' : ''}? This will permanently delete all tasks associated with ${selectedGoals.size > 1 ? 'these goals' : 'this goal'}. This action cannot be undone.`;
    } else {
      return 'Are you sure you want to delete this goal? This will permanently delete all subtasks associated with this goal. This action cannot be undone.';
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      {showAIModal && (
        <AIPlanModal
          onClose={() => setShowAIModal(false)}
          onPlanCreated={() => {
            setShowAIModal(false);
            loadPlannerData();
          }}
        />
      )}

      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Planner</h2>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <Clock size={18} />
            <span>{goals.length} goals</span>
          </div>
          <button
            onClick={() => setShowAIModal(true)}
            className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white px-4 py-2 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 transition-all"
          >
            <Sparkles size={20} />
            AI Planner
          </button>
        </div>
      </div>

      {selectedGoals.size > 0 && (
        <div className="mb-4 flex items-center gap-3">
          <button
            onClick={handleDeleteSelected}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
          >
            <Trash2 size={16} />
            Delete Selected ({selectedGoals.size})
          </button>
          <button
            onClick={handleClearAllData}
            className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-colors"
          >
            <AlertTriangle size={16} />
            Clear All Data
          </button>
        </div>
      )}

      {!selectedGoals.size && goals.length > 0 && (
        <div className="mb-4">
          <button
            onClick={handleClearAllData}
            className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg transition-colors"
          >
            <AlertTriangle size={16} />
            Clear All Data
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2">
          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                  <input
                    type="checkbox"
                    ref={checkAllRef}
                    checked={selectedGoals.size > 0 && selectedGoals.size === goals.length}
                    onChange={() => {
                      if (selectedGoals.size === goals.length) {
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
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Duration</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                    Loading planner data...
                  </td>
                </tr>
              ) : goals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                    No goals yet. Create a goal to get started!
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  row.type === 'goal' ? (
                    <tr key={row.goalId} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={selectedGoals.has(row.goalId || '')}
                          onChange={() => toggleGoalSelection(row.goalId || '')}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {goals.find(g => g.id === row.goalId)?.hasSubtasks && (
                            <button
                              onClick={() => toggleGoalExpand(row.goalId || '')}
                              className="p-1 hover:bg-gray-100 rounded transition-colors"
                              title={expandedGoals.has(row.goalId || '') ? 'Collapse' : 'Expand'}
                            >
                              <ChevronDown
                                size={18}
                                className={`text-gray-600 transition-transform ${
                                  expandedGoals.has(row.goalId || '') ? 'rotate-0' : '-rotate-90'
                                }`}
                              />
                            </button>
                          )}
                          <span className="text-sm font-medium text-gray-900">{row.title}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getPriorityColor(row.priority)}`}>
                          {row.priority.charAt(0).toUpperCase() + row.priority.slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {row.duration}m
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {row.category ? (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {row.category}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(row.status)}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setSelectedTaskForPrediction(row.goalId || null);
                              setSelectedTaskTitle(row.title);
                            }}
                            className="p-1.5 text-gray-800 hover:text-blue-600 transition-colors"
                            title="View predictions"
                          >
                            <Sparkles size={16} />
                          </button>
                          <button
                            onClick={() => handleDeleteGoal(row.goalId || '')}
                            className="p-1.5 text-gray-800 hover:text-red-600 transition-colors"
                            title="Delete goal"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={row.subtaskId} className="bg-gray-50 hover:bg-gray-100 transition-colors">
                      <td colSpan={7} className="px-6 py-4">
                        <div className="p-4 bg-white border border-gray-200 rounded-lg">
                          <div className="flex items-center gap-3 mb-3">
                            <div className={`w-6 h-6 border-2 rounded-full flex-shrink-0 ${getSubtaskStatusColor(row.status)}`} />
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-gray-700 ${row.status === 'completed' ? 'line-through text-gray-500' : ''}`}>
                                  {row.title}
                                </span>
                                <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${getPriorityColor(row.priority)}`}>
                                  {row.priority.charAt(0).toUpperCase() + row.priority.slice(1)}
                                </span>
                              </div>
                              <div className="flex items-center gap-4 text-sm text-gray-600">
                                <span>
                                  <span className="font-medium">Duration:</span> {row.duration}m
                                </span>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeleteSubtask(row.subtaskId || '')}
                              className="p-1.5 text-gray-800 hover:text-red-600 transition-colors"
                              title="Delete subtask"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-600">Status:</span>
                            <div className="flex gap-2">
                              {(['not_started', 'started', 'completed'] as const).map((s) => (
                                <button
                                  key={s}
                                  disabled
                                  className={`px-3 py-1 text-xs font-medium rounded-full border transition-all ${
                                    s === row.status
                                      ? s === 'completed'
                                        ? 'bg-green-100 text-green-700 border-green-300'
                                        : s === 'started'
                                        ? 'bg-blue-100 text-blue-700 border-blue-300'
                                        : 'bg-gray-100 text-gray-700 border-gray-300'
                                      : 'bg-white text-gray-400 border-gray-200 opacity-50'
                                  }`}
                                >
                                  {s === 'not_started' ? 'Not Started' : s.charAt(0).toUpperCase() + s.slice(1)}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                ))
              )}
            </tbody>
          </table>
        </div>
          </div>
        </div>

        <div className="lg:col-span-1 flex flex-col gap-0">
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            <div className="bg-gray-50 border-b border-gray-200 px-2 py-2">
              <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
                <button
                  onClick={() => setActiveAITab('prediction')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    activeAITab === 'prediction'
                      ? 'bg-white text-blue-700 shadow-sm border border-gray-200'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  Prediction
                </button>
                <button
                  onClick={() => setActiveAITab('conflicts')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    activeAITab === 'conflicts'
                      ? 'bg-white text-orange-700 shadow-sm border border-gray-200'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Conflicts
                </button>
                <button
                  onClick={() => setActiveAITab('reschedule')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    activeAITab === 'reschedule'
                      ? 'bg-white text-blue-700 shadow-sm border border-gray-200'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  Reschedule
                </button>
                <button
                  onClick={() => setActiveAITab('timeslots')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    activeAITab === 'timeslots'
                      ? 'bg-white text-yellow-700 shadow-sm border border-gray-200'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  Time Slots
                </button>
                <button
                  onClick={() => setActiveAITab('optimize')}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0 ${
                    activeAITab === 'optimize'
                      ? 'bg-white text-green-700 shadow-sm border border-gray-200'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  Optimize
                </button>
              </div>
            </div>

            <div className="border-0">
              {activeAITab === 'prediction' && (
                <ProgressPredictionPanel
                  taskId={selectedTaskForPrediction}
                  taskTitle={selectedTaskTitle}
                />
              )}
              {activeAITab === 'conflicts' && <ConflictDetectionPanel />}
              {activeAITab === 'reschedule' && <SmartReschedulingPanel />}
              {activeAITab === 'timeslots' && (
                <SmartTimeSuggestionsPanel
                  tasks={goals.map(g => ({
                    id: g.id,
                    title: g.goalName,
                    estimated_duration: g.totalDuration ? g.totalDuration * 60 : null,
                    priority: g.priority,
                  }))}
                />
              )}
              {activeAITab === 'optimize' && <DailyOptimizationPanel />}
            </div>
          </div>
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className={`p-2 rounded-full ${deleteTarget?.type === 'all' ? 'bg-orange-100' : 'bg-red-100'}`}>
                {deleteTarget?.type === 'all' ? (
                  <AlertTriangle size={24} className="text-orange-600" />
                ) : (
                  <Trash2 size={24} className="text-red-600" />
                )}
              </div>
              <h3 className="text-lg font-semibold text-gray-900">
                {deleteTarget?.type === 'all' ? 'Clear All Data' : 'Confirm Deletion'}
              </h3>
            </div>
            <p className={`mb-6 ${deleteTarget?.type === 'all' ? 'text-orange-700 font-semibold' : 'text-gray-600'}`}>
              {getDeleteMessage()}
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
                className={`px-4 py-2 text-white rounded-lg transition-colors ${
                  deleteTarget?.type === 'all'
                    ? 'bg-orange-600 hover:bg-orange-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {deleteTarget?.type === 'all' ? 'Clear Everything' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
