import { useState, useEffect } from 'react';
import { Plus, X, Clock, Pencil, Save, ChevronDown, Wand as Wand2, Trash2, Play, Sparkles, Plus as PlusIcon } from 'lucide-react';
import { supabase, Task } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useFeatureGate } from '../../hooks/useFeatureGate';
import { useSubscriptionTier } from '../../hooks/useSubscriptionTier';
import { aiService } from '../../services/AIService';
import { TaskItemCard } from './TaskItemCard';
import { AutoDecompositionModal } from '../AI/AutoDecompositionModal';
import { AIPlanModal } from '../AI/AIPlanModal';
import { AddSubtaskModal } from '../Goals/AddSubtaskModal';

interface TaskListProps {
  onStartTask: (taskId: string, taskTitle: string, duration: number, remainingSeconds?: number) => void;
}

type TaskWithGoal = Task & {
  ai_plans?: {
    goal_name: string | null;
    goal_text: string;
    id?: string;
  } | null;
};

export function TaskList({ onStartTask }: TaskListProps) {
  const { user } = useAuth();
  const { hasAccess: hasAutoDecompAccess } = useFeatureGate('autoDecomposition');
  const { isPro } = useSubscriptionTier();
  const [tasks, setTasks] = useState<TaskWithGoal[]>([]);
  const [goals, setGoals] = useState<Array<{ id: string; goal_name: string | null; goal_text: string }>>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDuration, setNewTaskDuration] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [newTaskCategory, setNewTaskCategory] = useState('');
  const [newTaskDeadline, setNewTaskDeadline] = useState('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [showAddTask, setShowAddTask] = useState(false);
  const [showDecompositionModal, setShowDecompositionModal] = useState(false);
  const [showAIPlanModal, setShowAIPlanModal] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editPriority, setEditPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editingGoalName, setEditingGoalName] = useState('');
  const [editingGoalPriority, setEditingGoalPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [editingGoalDuration, setEditingGoalDuration] = useState('');
  const [selectedGoals, setSelectedGoals] = useState<Set<string>>(new Set());
  const [isParsing, setIsParsing] = useState(false);
  const [parsedTasks, setParsedTasks] = useState<Array<{ title: string; estimated_duration?: number }>>([]);
  const [showParsedTasks, setShowParsedTasks] = useState(false);
  const [showAddSubtaskModal, setShowAddSubtaskModal] = useState(false);
  const [selectedGoalForSubtask, setSelectedGoalForSubtask] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (user) {
      loadTasks();
      loadGoals();
      loadCategories();
    }
  }, [user]);

  const loadTasks = async () => {
    if (!user) return;

    const [activeGoalsResult, completedSubtasksResult] = await Promise.all([
      supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('completed', false)
        .order('order_index', { ascending: true }),
      supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .eq('completed', true)
        .not('goal_parent_id', 'is', null)
        .eq('is_goal', false)
        .order('order_index', { ascending: true }),
    ]);

    if (activeGoalsResult.error) {
      console.error('Error loading tasks:', activeGoalsResult.error);
      return;
    }

    const activeGoalIds = new Set(
      (activeGoalsResult.data || []).filter(t => t.is_goal).map(t => t.id)
    );

    const completedSubtasksUnderActiveGoals = (completedSubtasksResult.data || []).filter(
      t => t.goal_parent_id && activeGoalIds.has(t.goal_parent_id)
    );

    const allTasks = [
      ...(activeGoalsResult.data || []),
      ...completedSubtasksUnderActiveGoals,
    ];

    setTasks(allTasks);
    setExpandedGoals(new Set());
  };

  const loadGoals = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('ai_plans')
      .select('id, goal_name, goal_text')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading goals:', error);
      return;
    }

    setGoals(data || []);
  };

  const loadCategories = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from('tasks')
      .select('category')
      .eq('user_id', user.id)
      .not('category', 'is', null)
      .order('category', { ascending: true });

    if (error) {
      console.error('Error loading categories:', error);
      return;
    }

    const uniqueCategories = [...new Set(data?.map(t => t.category).filter(Boolean) || [])];
    setCategories(uniqueCategories);
  };

  const toggleGoalExpand = (goalId: string) => {
    const newExpanded = new Set(expandedGoals);
    if (newExpanded.has(goalId)) {
      newExpanded.delete(goalId);
    } else {
      newExpanded.add(goalId);
    }
    setExpandedGoals(newExpanded);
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
    const { grouped, goals } = groupTasksByGoal();
    const allGoalIds = [
      ...grouped.map(g => g.goalId),
      ...goals.map(g => g.id)
    ];
    setSelectedGoals(new Set(allGoalIds));
  };

  const deselectAllGoals = () => setSelectedGoals(new Set());

  const startEditingGoal = (goal: any) => {
    setEditingGoalId(goal.id);
    setEditingGoalName(goal.title || '');
    setEditingGoalPriority(goal.priority || 'medium');
    setEditingGoalDuration(goal.estimated_duration?.toString() || '');
  };

  const saveGoalEdit = async (goalId: string) => {
    if (!editingGoalName.trim()) return;

    const duration = editingGoalDuration ? parseInt(editingGoalDuration) : null;

    const { error } = await supabase
      .from('tasks')
      .update({
        title: editingGoalName.trim(),
        priority: editingGoalPriority,
        estimated_duration: duration,
      })
      .eq('id', goalId);

    if (error) {
      console.error('Error updating goal:', error);
      return;
    }

    setEditingGoalId(null);
    setEditingGoalName('');
    setEditingGoalPriority('medium');
    setEditingGoalDuration('');
    loadTasks();
  };

  const cancelEditingGoal = () => {
    setEditingGoalId(null);
    setEditingGoalName('');
    setEditingGoalPriority('medium');
    setEditingGoalDuration('');
  };


  const parseTasksFromText = async () => {
    if (!user || !newTaskTitle.trim() || !hasAutoDecompAccess) return;

    setIsParsing(true);
    try {
      const parsed = await aiService.parseTaskFromText(newTaskTitle.trim());
      setParsedTasks(parsed);
      setShowParsedTasks(true);
    } catch (error) {
      console.error('Error parsing tasks:', error);
      alert('Failed to parse tasks. Please try again.');
    } finally {
      setIsParsing(false);
    }
  };

  const addParsedTasks = async () => {
    if (!user || parsedTasks.length === 0) return;

    const maxOrder = tasks.length > 0 ? Math.max(...tasks.map(t => t.order_index)) : 0;

    for (let i = 0; i < parsedTasks.length; i++) {
      const parsedTask = parsedTasks[i];
      const { error } = await supabase
        .from('tasks')
        .insert({
          user_id: user.id,
          title: parsedTask.title,
          estimated_duration: parsedTask.estimated_duration,
          order_index: maxOrder + 1 + i,
          priority: 'medium',
          category: null,
        });

      if (error) {
        console.error('Error adding parsed task:', error);
      }
    }

    setNewTaskTitle('');
    setNewTaskDuration('');
    setParsedTasks([]);
    setShowParsedTasks(false);
    setShowAddTask(false);
    loadTasks();
  };

  const addTask = async () => {
    if (!user || !newTaskTitle.trim()) return;

    const maxOrder = tasks.length > 0 ? Math.max(...tasks.map(t => t.order_index)) : 0;
    const duration = newTaskDuration ? parseInt(newTaskDuration) : undefined;
    const finalCategory = newTaskCategory === '__new__' ? newCategoryName : newTaskCategory;

    const { error } = await supabase
      .from('tasks')
      .insert({
        user_id: user.id,
        title: newTaskTitle.trim(),
        estimated_duration: duration,
        order_index: maxOrder + 1,
        priority: newTaskPriority,
        category: finalCategory || null,
        is_goal: true,
        deadline: newTaskDeadline ? new Date(newTaskDeadline).toISOString() : null,
      });

    if (error) {
      console.error('Error adding task:', error);
      return;
    }

    setNewTaskTitle('');
    setNewTaskDuration('');
    setNewTaskPriority('medium');
    setNewTaskDeadline('');
    setNewTaskCategory('');
    setNewCategoryName('');
    setShowAddTask(false);
    loadTasks();
    loadGoals();
    loadCategories();
  };

  const checkAndAutoCompleteGoal = async (goalId: string) => {
    const { data: subtasks, error } = await supabase
      .from('tasks')
      .select('id, completed')
      .eq('goal_parent_id', goalId)
      .eq('user_id', user!.id);

    if (error || !subtasks || subtasks.length === 0) return;

    const allCompleted = subtasks.every(t => t.completed);
    if (allCompleted) {
      await supabase
        .from('tasks')
        .update({
          completed: true,
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', goalId);
    }
  };

  const updateTaskStatus = async (taskId: string, status: 'not_started' | 'started' | 'paused' | 'completed') => {
    await supabase
      .from('tasks')
      .update({
        status,
        completed: status === 'completed',
        in_progress: status === 'started',
        completed_at: status === 'completed' ? new Date().toISOString() : null,
      })
      .eq('id', taskId);

    if (status === 'completed') {
      const updatedTask = tasks.find(t => t.id === taskId);
      if (updatedTask?.goal_parent_id) {
        await checkAndAutoCompleteGoal(updatedTask.goal_parent_id);
      }
    }

    loadTasks();
  };

  const completeTask = async (taskId: string) => {
    await supabase
      .from('tasks')
      .update({
        completed: true,
        status: 'completed',
        completed_at: new Date().toISOString(),
      })
      .eq('id', taskId);

    const updatedTask = tasks.find(t => t.id === taskId);
    if (updatedTask?.goal_parent_id) {
      await checkAndAutoCompleteGoal(updatedTask.goal_parent_id);
    }

    loadTasks();
  };

  const deleteTask = async (taskId: string) => {
    await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId);

    loadTasks();
  };

  const startTaskSession = async (task: Task) => {
    const durationInSeconds = task.estimated_duration ? task.estimated_duration * 60 : 1500;
    const remainingSeconds = (task.status === 'started' || task.status === 'paused') && task.remaining_seconds
      ? task.remaining_seconds
      : durationInSeconds;

    console.log('Starting task session:', {
      taskId: task.id,
      title: task.title,
      status: task.status,
      estimatedDuration: task.estimated_duration,
      durationInSeconds,
      taskRemainingSeconds: task.remaining_seconds,
      calculatedRemainingSeconds: remainingSeconds
    });

    onStartTask(task.id, task.title, durationInSeconds, remainingSeconds);
  };

  const startEditingTask = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDuration(task.estimated_duration?.toString() || '');
    setEditPriority(task.priority);
  };

  const cancelEditing = () => {
    setEditingTaskId(null);
    setEditTitle('');
    setEditDuration('');
    setEditPriority('medium');
  };

  const saveTaskEdit = async (taskId: string) => {
    if (!editTitle.trim()) return;

    const duration = editDuration ? parseInt(editDuration) : null;

    const { error } = await supabase
      .from('tasks')
      .update({
        title: editTitle.trim(),
        estimated_duration: duration,
        priority: editPriority,
      })
      .eq('id', taskId);

    if (error) {
      console.error('Error updating task:', error);
      return;
    }

    setEditingTaskId(null);
    setEditTitle('');
    setEditDuration('');
    loadTasks();
  };

  const getPriorityOrder = (priority: string) => {
    switch (priority) {
      case 'high':
        return 0;
      case 'medium':
        return 1;
      case 'low':
        return 2;
      default:
        return 1;
    }
  };

  const sortByPriority = (taskList: TaskWithGoal[]) => {
    return [...taskList].sort((a, b) => getPriorityOrder(a.priority) - getPriorityOrder(b.priority));
  };

  const getGoalSummary = (tasks: TaskWithGoal[]) => {
    const highestPriority = tasks.reduce((highest, task) => {
      const currentPriorityOrder = getPriorityOrder(task.priority);
      const highestPriorityOrder = getPriorityOrder(highest.priority);
      return currentPriorityOrder < highestPriorityOrder ? task : highest;
    }, tasks[0]);

    const totalDuration = tasks.reduce((sum, task) => sum + (task.estimated_duration || 0), 0);

    const statuses = tasks.map(t => t.status);
    let overallStatus = 'not_started';
    if (statuses.includes('started')) overallStatus = 'started';
    else if (statuses.includes('paused')) overallStatus = 'paused';
    else if (statuses.every(s => s === 'completed')) overallStatus = 'completed';

    return {
      priority: highestPriority.priority,
      duration: totalDuration,
      status: overallStatus,
    };
  };

  const groupTasksByGoal = () => {
    const grouped: { [key: string]: { goalId: string; goal: string; category?: string; tasks: TaskWithGoal[]; allSubtasks: TaskWithGoal[]; summary: ReturnType<typeof getGoalSummary> } } = {};
    const sessionsGroup: TaskWithGoal[] = [];

    const activeGoalIds = new Set(
      tasks.filter(t => t.is_goal && !t.completed).map(t => t.id)
    );

    tasks.forEach((task) => {
      if (task.goal_parent_id && !task.is_goal) {
        if (!activeGoalIds.has(task.goal_parent_id)) return;

        const goalKey = task.goal_parent_id;
        const goalTask = tasks.find(t => t.id === task.goal_parent_id)!;

        if (!grouped[goalKey]) {
          grouped[goalKey] = {
            goalId: task.goal_parent_id,
            goal: goalTask.title,
            category: goalTask.category,
            tasks: [],
            allSubtasks: [],
            summary: { priority: 'medium', duration: 0, status: 'not_started' },
          };
        }

        grouped[goalKey].allSubtasks.push(task);
        grouped[goalKey].tasks.push(task);
      } else if (!task.is_goal) {
        sessionsGroup.push(task);
      }
    });

    const sortedGrouped = Object.values(grouped).map(group => {
      const activeSorted = sortByPriority(group.tasks);
      const sourceTasks = group.allSubtasks.length > 0 ? group.allSubtasks : activeSorted;
      return {
        ...group,
        tasks: activeSorted,
        summary: getGoalSummary(sourceTasks.length > 0 ? sourceTasks : [tasks.find(t => t.id === group.goalId)!]),
      };
    });

    const groupedGoalIds = new Set(sortedGrouped.map(g => g.goalId));
    const standaloneGoals = tasks.filter(t => t.is_goal && !t.completed && !groupedGoalIds.has(t.id));

    return { grouped: sortedGrouped, sessions: sortByPriority(sessionsGroup), goals: standaloneGoals };
  };

  const deleteGoal = async (goalId: string) => {
    if (!confirm('Are you sure you want to delete this goal?')) return;

    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', goalId);

    if (error) {
      console.error('Error deleting goal:', error);
      return;
    }

    loadTasks();
  };

  const confirmDeleteSelectedGoals = async () => {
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
    setShowDeleteConfirm(false);
    loadTasks();
  };

  const startFirstGoalTask = async (group: any) => {
    if (group.tasks.length > 0) {
      await startTaskSession(group.tasks[0]);
    }
  };

  const renderTask = (task: TaskWithGoal) => (
    <TaskItemCard
      key={task.id}
      task={task}
      isEditing={editingTaskId === task.id}
      editTitle={editTitle}
      editDuration={editDuration}
      editPriority={editPriority}
      onEditStart={startEditingTask}
      onEditCancel={cancelEditing}
      onEditSave={saveTaskEdit}
      onTitleChange={setEditTitle}
      onDurationChange={setEditDuration}
      onPriorityChange={setEditPriority}
      onComplete={completeTask}
      onDelete={deleteTask}
      onStartSession={startTaskSession}
      onStatusChange={updateTaskStatus}
      userId={user?.id || ''}
    />
  );

  return (
    <div className="max-w-6xl mx-auto p-6">
      {showAIPlanModal && (
        <AIPlanModal
          onClose={() => setShowAIPlanModal(false)}
          onPlanCreated={() => {
            setShowAIPlanModal(false);
            loadTasks();
            loadGoals();
          }}
        />
      )}

      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Today's Goals</h2>
          <div className="flex gap-3">
            <button
              onClick={() => setShowAIPlanModal(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-2 rounded-lg font-medium hover:from-purple-700 hover:to-pink-700 transition-colors"
            >
              <Sparkles size={20} />
              AI Decomposer
            </button>
            <button
              onClick={() => setShowAddTask(true)}
              className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              <Plus size={20} />
              Add Goal
            </button>
          </div>
        </div>
        {selectedGoals.size > 0 && (
          <button
            onClick={() => setShowDeleteConfirm(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
          >
            <Trash2 size={16} />
            Delete Selected ({selectedGoals.size})
          </button>
        )}
      </div>

      {showAddTask && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-gray-900">Create New Goal</h2>
              <button
                onClick={() => {
                  setShowAddTask(false);
                  setNewTaskTitle('');
                  setNewTaskDuration('');
                  setNewTaskPriority('medium');
                  setNewTaskDeadline('');
                  setNewTaskCategory('');
                  setNewCategoryName('');
                  setShowParsedTasks(false);
                }}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addTask()}
              placeholder="What do you want to work on?"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-4 text-base"
              autoFocus
            />
            <div className="space-y-3 mb-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Duration (min)</label>
                <div className="flex items-center gap-3">
                  <Clock size={18} className="text-gray-400" />
                  <input
                    type="number"
                    value={newTaskDuration}
                    onChange={(e) => setNewTaskDuration(e.target.value)}
                    placeholder="Duration"
                    min="1"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Priority</label>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as 'high' | 'medium' | 'low')}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Category</label>
                <select
                  value={newTaskCategory}
                  onChange={(e) => {
                    setNewTaskCategory(e.target.value);
                    if (e.target.value !== '__new__') {
                      setNewCategoryName('');
                    }
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Select a category</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="__new__">+ Create new category</option>
                </select>
              </div>
              {newTaskCategory === '__new__' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">New Category Name</label>
                  <input
                    type="text"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Enter category name"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Deadline (optional)</label>
                <input
                  type="datetime-local"
                  value={newTaskDeadline}
                  onChange={(e) => setNewTaskDeadline(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            {showParsedTasks && parsedTasks.length > 0 && (
              <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 className="font-semibold text-gray-900 mb-3">AI Parsed Goals</h4>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {parsedTasks.map((task, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 bg-white rounded border border-blue-100">
                      <span className="flex-1">
                        <span className="font-medium text-gray-900">{task.title}</span>
                        {task.estimated_duration && (
                          <span className="ml-2 text-sm text-gray-600">({task.estimated_duration}m)</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                onClick={addTask}
                className="w-full px-4 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors"
              >
                Add
              </button>
              {hasAutoDecompAccess && (
                <button
                  onClick={parseTasksFromText}
                  disabled={!newTaskTitle.trim() || isParsing}
                  className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-semibold rounded-lg hover:from-cyan-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  <Wand2 size={18} />
                  {isParsing ? 'Parsing...' : 'Parse with AI'}
                </button>
              )}
              <button
                onClick={() => {
                  setShowAddTask(false);
                  setNewTaskTitle('');
                  setNewTaskDuration('');
                  setNewTaskPriority('medium');
                  setNewTaskDeadline('');
                  setNewTaskCategory('');
                  setNewCategoryName('');
                  setShowParsedTasks(false);
                }}
                className="w-full px-4 py-3 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>

              {showParsedTasks && parsedTasks.length > 0 && (
                <button
                  onClick={addParsedTasks}
                  className="w-full px-4 py-3 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors mt-2"
                >
                  Add All Parsed Goals
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {tasks.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p>No tasks yet. Add one to get started!</p>
          </div>
        ) : (
          <>
            {(() => {
              const { grouped, sessions, goals } = groupTasksByGoal();
              return (
                <>
                  {(grouped.length > 0 || sessions.length > 0 || goals.length > 0) && (
                    <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                                <input
                                  type="checkbox"
                                  checked={selectedGoals.size > 0 && selectedGoals.size === (groupTasksByGoal().grouped.length + groupTasksByGoal().goals.length)}
                                  ref={input => {
                                    if (input) {
                                      const { grouped, goals } = groupTasksByGoal();
                                      input.indeterminate = selectedGoals.size > 0 && selectedGoals.size < grouped.length + goals.length;
                                    }
                                  }}
                                  onChange={() => {
                                    const { grouped, goals } = groupTasksByGoal();
                                    const totalGoals = grouped.length + goals.length;
                                    if (selectedGoals.size === totalGoals) {
                                      deselectAllGoals();
                                    } else {
                                      selectAllGoals();
                                    }
                                  }}
                                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                />
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Goal Name
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Priority
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Duration
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Remaining
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Status
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Category
                              </th>
                              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {goals.map((goal) => (
                              <tr key={goal.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <input
                                    type="checkbox"
                                    checked={selectedGoals.has(goal.id)}
                                    onChange={() => toggleGoalSelection(goal.id)}
                                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                  />
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="flex items-center gap-2">
                                    {editingGoalId === goal.id ? (
                                      <input
                                        type="text"
                                        value={editingGoalName}
                                        onChange={(e) => setEditingGoalName(e.target.value)}
                                        onKeyPress={(e) => e.key === 'Enter' && saveGoalEdit(goal.id)}
                                        className="flex-1 px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                                        autoFocus
                                      />
                                    ) : (
                                      <span className="text-sm font-medium text-gray-900">{goal.title}</span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  {editingGoalId === goal.id ? (
                                    <select
                                      value={editingGoalPriority}
                                      onChange={(e) => setEditingGoalPriority(e.target.value as 'high' | 'medium' | 'low')}
                                      className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    >
                                      <option value="high">High</option>
                                      <option value="medium">Medium</option>
                                      <option value="low">Low</option>
                                    </select>
                                  ) : (
                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                      goal.priority === 'high' ? 'bg-red-100 text-red-800' :
                                      goal.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                      'bg-green-100 text-green-800'
                                    }`}>
                                      {goal.priority.charAt(0).toUpperCase() + goal.priority.slice(1)}
                                    </span>
                                  )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {editingGoalId === goal.id ? (
                                    <input
                                      type="number"
                                      value={editingGoalDuration}
                                      onChange={(e) => setEditingGoalDuration(e.target.value)}
                                      placeholder="Duration (min)"
                                      min="1"
                                      className="w-20 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                  ) : (
                                    <span>{goal.estimated_duration ? `${goal.estimated_duration}m` : '-'}</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                  {goal.remaining_seconds ? `${Math.ceil(goal.remaining_seconds / 60)}m` : '-'}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                    goal.status === 'started' ? 'bg-blue-100 text-blue-800' :
                                    goal.status === 'paused' ? 'bg-orange-100 text-orange-800' :
                                    goal.status === 'completed' ? 'bg-green-100 text-green-800' :
                                    'bg-gray-100 text-gray-800'
                                  }`}>
                                    {goal.status.charAt(0).toUpperCase() + goal.status.slice(1)}
                                  </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  {goal.category ? (
                                    <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                      {goal.category}
                                    </span>
                                  ) : (
                                    <span className="text-xs text-gray-400">-</span>
                                  )}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                  <div className="flex items-center gap-2">
                                    {editingGoalId === goal.id ? (
                                      <>
                                        <button
                                          onClick={() => saveGoalEdit(goal.id)}
                                          className="px-3 py-1 text-xs font-medium bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                                        >
                                          Save
                                        </button>
                                        <button
                                          onClick={cancelEditingGoal}
                                          className="px-3 py-1 text-xs font-medium bg-gray-400 text-white rounded hover:bg-gray-500 transition-colors"
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          onClick={() => startTaskSession(goal)}
                                          className="p-1.5 text-gray-800 hover:text-green-600 transition-colors"
                                          title="Start goal"
                                        >
                                          <Play size={16} />
                                        </button>
                                        <button
                                          onClick={() => startEditingGoal(goal)}
                                          className="p-1.5 text-gray-800 hover:text-blue-600 transition-colors"
                                          title="Edit goal"
                                        >
                                          <Pencil size={16} />
                                        </button>
                                        <button
                                          onClick={() => {
                                            setSelectedGoalForSubtask(goal.id);
                                            setShowAddSubtaskModal(true);
                                          }}
                                          className="p-1.5 text-gray-800 hover:text-blue-600 transition-colors"
                                          title="Add subtask"
                                        >
                                          <Plus size={16} />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                            {grouped.map((group, index) => (
                              <>
                                <tr key={`goal-${index}`} className="hover:bg-gray-50 transition-colors">
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <input
                                      type="checkbox"
                                      checked={selectedGoals.has(group.goalId)}
                                      onChange={() => toggleGoalSelection(group.goalId)}
                                      className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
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
                                      {editingGoalId === group.goalId ? (
                                        <input
                                          type="text"
                                          value={editingGoalName}
                                          onChange={(e) => setEditingGoalName(e.target.value)}
                                          onKeyPress={(e) => e.key === 'Enter' && saveGoalEdit(group.goalId)}
                                          className="flex-1 px-3 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                                          autoFocus
                                        />
                                      ) : (
                                        <span className="text-sm font-medium text-gray-900">{group.goal}</span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    {editingGoalId === group.goalId ? (
                                      <select
                                        value={editingGoalPriority}
                                        onChange={(e) => setEditingGoalPriority(e.target.value as 'high' | 'medium' | 'low')}
                                        className="px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                      >
                                        <option value="high">High</option>
                                        <option value="medium">Medium</option>
                                        <option value="low">Low</option>
                                      </select>
                                    ) : (
                                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                        group.summary.priority === 'high' ? 'bg-red-100 text-red-800' :
                                        group.summary.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                        'bg-green-100 text-green-800'
                                      }`}>
                                        {group.summary.priority.charAt(0).toUpperCase() + group.summary.priority.slice(1)}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                    {editingGoalId === group.goalId ? (
                                      <input
                                        type="number"
                                        value={editingGoalDuration}
                                        onChange={(e) => setEditingGoalDuration(e.target.value)}
                                        placeholder="Duration (min)"
                                        min="1"
                                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                      />
                                    ) : (
                                      <span>{group.summary.duration}m</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                    {(() => {
                                      const totalRemaining = group.allSubtasks.reduce((sum, task) => sum + (task.remaining_seconds || 0), 0);
                                      return totalRemaining > 0 ? `${Math.ceil(totalRemaining / 60)}m` : '-';
                                    })()}
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                      group.summary.status === 'started' ? 'bg-blue-100 text-blue-800' :
                                      group.summary.status === 'paused' ? 'bg-orange-100 text-orange-800' :
                                      group.summary.status === 'completed' ? 'bg-green-100 text-green-800' :
                                      'bg-gray-100 text-gray-800'
                                    }`}>
                                      {group.summary.status.charAt(0).toUpperCase() + group.summary.status.slice(1)}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    {group.category ? (
                                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                        {group.category}
                                      </span>
                                    ) : (
                                      <span className="text-xs text-gray-400">-</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                      {editingGoalId === group.goalId ? (
                                        <>
                                          <button
                                            onClick={() => saveGoalEdit(group.goalId)}
                                            className="px-3 py-1 text-xs font-medium bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                                          >
                                            Save
                                          </button>
                                          <button
                                            onClick={cancelEditingGoal}
                                            className="px-3 py-1 text-xs font-medium bg-gray-400 text-white rounded hover:bg-gray-500 transition-colors"
                                          >
                                            Cancel
                                          </button>
                                        </>
                                      ) : (
                                        <>
                                          <button
                                            onClick={() => startFirstGoalTask(group)}
                                            className="p-1.5 text-gray-800 hover:text-green-600 transition-colors"
                                            title="Start task"
                                          >
                                            <Play size={16} />
                                          </button>
                                          <button
                                            onClick={() => startEditingGoal(tasks.find(t => t.id === group.goalId) || {})}
                                            className="p-1.5 text-gray-800 hover:text-blue-600 transition-colors"
                                            title="Edit goal"
                                          >
                                            <Pencil size={16} />
                                          </button>
                                          <button
                                            onClick={() => {
                                              setSelectedGoalForSubtask(group.goalId);
                                              setShowAddSubtaskModal(true);
                                            }}
                                            className="p-1.5 text-gray-800 hover:text-blue-600 transition-colors"
                                            title="Add subtask"
                                          >
                                            <Plus size={16} />
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                                {expandedGoals.has(group.goalId) && (
                                  <tr key={`tasks-${index}`} className="bg-gray-50 border-b border-gray-200">
                                    <td colSpan={8} className="px-6 py-4">
                                      <div className="space-y-2">
                                        {group.tasks.map((task) => (
                                          task.completed ? (
                                            <div key={task.id} className="p-4 bg-white border border-gray-200 rounded-lg opacity-75">
                                              <div className="flex items-center gap-3 mb-3">
                                                <div className="w-6 h-6 border-2 border-green-500 rounded-full bg-green-50 flex-shrink-0" />
                                                <div className="flex-1">
                                                  <div className="flex items-center gap-2 mb-1">
                                                    <span className="text-gray-600 line-through">{task.title}</span>
                                                    <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${
                                                      task.priority === 'high' ? 'bg-red-100 text-red-700' :
                                                      task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                                                      'bg-green-100 text-green-700'
                                                    }`}>
                                                      {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                                                    </span>
                                                  </div>
                                                  {task.estimated_duration && (
                                                    <div className="flex items-center gap-4 text-sm text-gray-600">
                                                      <div className="flex items-center gap-1">
                                                        <span className="font-medium">Duration:</span>
                                                        <span>{task.estimated_duration}m</span>
                                                      </div>
                                                      <div className="flex items-center gap-1">
                                                        <span className="font-medium">Remaining:</span>
                                                        <span>-</span>
                                                      </div>
                                                    </div>
                                                  )}
                                                </div>
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <span className="text-sm text-gray-600">Status:</span>
                                                <div className="flex gap-2">
                                                  {['not_started', 'started', 'paused', 'completed'].map((status) => (
                                                    <button
                                                      key={status}
                                                      disabled
                                                      className={`px-3 py-1 text-xs font-medium rounded-full border transition-all ${
                                                        status === 'completed'
                                                          ? 'bg-green-100 text-green-700 border-green-300'
                                                          : 'bg-white text-gray-400 border-gray-200 opacity-50'
                                                      }`}
                                                    >
                                                      {status === 'not_started'
                                                        ? 'Not Started'
                                                        : status === 'completed'
                                                          ? 'Completed'
                                                          : status.charAt(0).toUpperCase() + status.slice(1)}
                                                    </button>
                                                  ))}
                                                </div>
                                              </div>
                                            </div>
                                          ) : renderTask(task)
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </>
                            ))}
                            {sessions.length > 0 && (
                              <>
                                {sessions.map((task) => (
                                  <tr key={task.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-6 py-4 whitespace-nowrap">
                                      <span className="text-sm font-medium text-gray-900">{task.title}</span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                        task.priority === 'high' ? 'bg-red-100 text-red-800' :
                                        task.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                        'bg-green-100 text-green-800'
                                      }`}>
                                        {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                      {task.estimated_duration ? `${task.estimated_duration}m` : '-'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                      {task.remaining_seconds ? `${Math.ceil(task.remaining_seconds / 60)}m` : '-'}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                        task.status === 'started' ? 'bg-blue-100 text-blue-800' :
                                        task.status === 'paused' ? 'bg-orange-100 text-orange-800' :
                                        task.status === 'completed' ? 'bg-green-100 text-green-800' :
                                        'bg-gray-100 text-gray-800'
                                      }`}>
                                        {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
                                      </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                      {task.category ? (
                                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                          {task.category}
                                        </span>
                                      ) : (
                                        <span className="text-xs text-gray-400">-</span>
                                      )}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                      <div className="flex items-center gap-2">
                                        <button
                                          onClick={() => startTaskSession(task)}
                                          className="p-1.5 text-gray-800 hover:text-green-600 transition-colors"
                                          title="Start task"
                                        >
                                          <Play size={16} />
                                        </button>
                                        <button
                                          onClick={() => startEditingTask(task)}
                                          className="p-1.5 text-gray-800 hover:text-blue-600 transition-colors"
                                          title="Edit task"
                                        >
                                          <Pencil size={16} />
                                        </button>
                                        <button
                                          onClick={() => deleteTask(task.id)}
                                          className="p-1.5 text-gray-800 hover:text-red-600 transition-colors"
                                          title="Delete task"
                                        >
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </>
        )}
      </div>

      {selectedGoalForSubtask && (
        <AddSubtaskModal
          goalId={selectedGoalForSubtask}
          isOpen={showAddSubtaskModal}
          onClose={() => {
            setShowAddSubtaskModal(false);
            setSelectedGoalForSubtask(null);
          }}
          onSubtaskAdded={() => {
            loadTasks();
          }}
        />
      )}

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
              Are you sure you want to delete {selectedGoals.size} selected goal{selectedGoals.size > 1 ? 's' : ''}? This will permanently delete all tasks associated with {selectedGoals.size > 1 ? 'these goals' : 'this goal'}. This action cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteSelectedGoals}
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
