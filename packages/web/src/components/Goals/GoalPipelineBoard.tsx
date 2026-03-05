import { useState, useEffect } from 'react';
import { CheckCircle, Circle, ChevronRight, Zap, AlertCircle, Calendar, Flag, Edit2, Save, X, Plus } from 'lucide-react';
import { useGoalPlanning } from '../../hooks/useGoalPlanning';
import { useGoalProgress } from '../../hooks/useGoalProgress';
import { supabase } from '../../lib/supabase';

interface Stage {
  id: string;
  name: string;
  description: string;
  icon: any;
  completed: boolean;
  current: boolean;
  action?: () => void;
}

export function GoalPipelineBoard() {
  const { activeGoal, loading: goalLoading, decomposeGoal, markGoalComplete } = useGoalPlanning();
  const { metrics, loading: metricsLoading } = useGoalProgress(activeGoal?.id || null);
  const [decomposing, setDecomposing] = useState(false);
  const [subtasks, setSubtasks] = useState<any[]>([]);
  const [expandedInstructions, setExpandedInstructions] = useState<string | null>(null);
  const [editingInstructionsId, setEditingInstructionsId] = useState<string | null>(null);
  const [editingInstructionsText, setEditingInstructionsText] = useState('');
  const [savingInstructions, setSavingInstructions] = useState(false);

  useEffect(() => {
    if (activeGoal?.plan_id) {
      loadSubtasks();
    }
  }, [activeGoal?.plan_id]);

  const loadSubtasks = async () => {
    if (!activeGoal?.id) return;
    const { data } = await supabase
      .from('tasks')
      .select('*')
      .eq('goal_planning_state_id', activeGoal.id)
      .order('subtask_order_in_goal', { ascending: true });
    setSubtasks(data || []);
  };

  const handleDecompose = async () => {
    setDecomposing(true);
    try {
      await decomposeGoal();
      await loadSubtasks();
    } catch (err) {
      console.error('Error decomposing goal:', err);
    } finally {
      setDecomposing(false);
    }
  };

  const startEditingInstructions = (taskId: string, currentInstructions: string) => {
    setEditingInstructionsId(taskId);
    setEditingInstructionsText(currentInstructions || '');
    setExpandedInstructions(taskId);
  };

  const saveInstructionsEdit = async (taskId: string) => {
    setSavingInstructions(true);
    try {
      const { error } = await supabase
        .from('tasks')
        .update({
          micro_instructions: editingInstructionsText.trim() || null,
          micro_instructions_editable: true,
        })
        .eq('id', taskId);

      if (error) throw error;

      setSubtasks(prev =>
        prev.map(task =>
          task.id === taskId
            ? { ...task, micro_instructions: editingInstructionsText.trim() || null }
            : task
        )
      );

      setEditingInstructionsId(null);
      setEditingInstructionsText('');
    } catch (err) {
      console.error('Error updating instructions:', err);
    } finally {
      setSavingInstructions(false);
    }
  };

  const cancelInstructionsEdit = () => {
    setEditingInstructionsId(null);
    setEditingInstructionsText('');
  };

  if (!activeGoal) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
          <Circle size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Goal</h3>
          <p className="text-gray-600">Create a goal to get started with the planning pipeline.</p>
        </div>
      </div>
    );
  }

  const stages: Stage[] = [
    {
      id: 'goal_set',
      name: 'Goal Set',
      description: 'Goal created',
      icon: Flag,
      completed: activeGoal.pipeline_state !== 'goal_set',
      current: activeGoal.pipeline_state === 'goal_set',
      action: activeGoal.pipeline_state === 'goal_set' ? handleDecompose : undefined,
    },
    {
      id: 'decomposed',
      name: 'Decomposed',
      description: 'AI breaks goal into subtasks',
      icon: Zap,
      completed: ['decomposed', 'sessions_created', 'in_progress', 'completed'].includes(activeGoal.pipeline_state),
      current: activeGoal.pipeline_state === 'decomposing' || activeGoal.pipeline_state === 'decomposed',
    },
    {
      id: 'sessions_created',
      name: 'Sessions Ready',
      description: 'Pomodoro sessions prepared',
      icon: CheckCircle,
      completed: ['sessions_created', 'in_progress', 'completed'].includes(activeGoal.pipeline_state),
      current: activeGoal.pipeline_state === 'sessions_created',
    },
    {
      id: 'in_progress',
      name: 'In Progress',
      description: 'Complete pomodoro sessions',
      icon: CheckCircle,
      completed: activeGoal.pipeline_state === 'completed',
      current: activeGoal.pipeline_state === 'in_progress',
    },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-2">{activeGoal.goal_title}</h2>
        <div className="flex items-center gap-6 text-sm text-gray-600">
          {activeGoal.target_date && (
            <div className="flex items-center gap-2">
              <Calendar size={16} />
              Target: {new Date(activeGoal.target_date).toLocaleDateString()}
            </div>
          )}
          <div className="flex items-center gap-2">
            <Flag size={16} />
            Priority: {activeGoal.priority}
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6 mb-8">
        <div className="flex items-center justify-between mb-8">
          {stages.map((stage, index) => {
            const StageIcon = stage.icon;
            return (
              <div key={stage.id} className="flex items-center flex-1">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-all ${
                      stage.completed ? 'bg-green-100' : stage.current ? 'bg-blue-100 ring-2 ring-blue-300' : 'bg-gray-100'
                    }`}
                  >
                    <StageIcon
                      size={24}
                      className={stage.completed ? 'text-green-600' : stage.current ? 'text-blue-600' : 'text-gray-400'}
                    />
                  </div>
                  <p className="text-sm font-medium text-gray-900 text-center">{stage.name}</p>
                  <p className="text-xs text-gray-500 text-center mt-1">{stage.description}</p>

                  {stage.action && (
                    <button
                      onClick={stage.action}
                      disabled={decomposing}
                      className="mt-3 px-4 py-2 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {decomposing ? 'Decomposing...' : 'Decompose'}
                    </button>
                  )}
                </div>

                {index < stages.length - 1 && (
                  <ChevronRight size={24} className="mx-4 text-gray-300" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {metrics && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 mb-8">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Progress</h3>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Overall Completion</span>
              <span className="text-sm font-bold text-gray-900">{metrics.completionPercentage}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3">
              <div
                className="bg-gradient-to-r from-blue-500 to-blue-600 h-3 rounded-full transition-all duration-500"
                style={{ width: `${metrics.completionPercentage}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-xs text-gray-600 mb-1">Subtasks Completed</p>
              <p className="text-2xl font-bold text-gray-900">
                {metrics.subtasksCompleted}/{metrics.subtasksTotal}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-xs text-gray-600 mb-1">Pomodoros Completed</p>
              <p className="text-2xl font-bold text-gray-900">
                {metrics.sessionsCompleted}/{metrics.sessionsPlanned}
              </p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-xs text-gray-600 mb-1">Time Spent</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.actualTimeSpent}m</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-xs text-gray-600 mb-1">Time Remaining</p>
              <p className="text-2xl font-bold text-gray-900">{metrics.estimatedTimeRemaining}m</p>
            </div>
          </div>

          {metrics.daysRemaining !== null && (
            <div className={`mt-4 p-3 rounded-lg flex items-center gap-2 ${metrics.isOverdue ? 'bg-red-50' : 'bg-blue-50'}`}>
              <AlertCircle size={18} className={metrics.isOverdue ? 'text-red-600' : 'text-blue-600'} />
              <span className={`text-sm font-medium ${metrics.isOverdue ? 'text-red-700' : 'text-blue-700'}`}>
                {metrics.isOverdue
                  ? `Goal is ${Math.abs(metrics.daysRemaining)} days overdue`
                  : `${metrics.daysRemaining} days remaining`}
              </span>
            </div>
          )}
        </div>
      )}

      {subtasks.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-6">
          <h3 className="text-lg font-bold text-gray-900 mb-4">Subtasks</h3>

          <div className="space-y-3">
            {subtasks.map((task, index) => (
              <div key={task.id} className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
                <div className="flex-shrink-0 pt-1">
                  {task.completed ? (
                    <CheckCircle size={20} className="text-green-600" />
                  ) : (
                    <Circle size={20} className="text-gray-300" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className={`font-medium ${task.completed ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                    {index + 1}. {task.title}
                  </p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-gray-600">
                    <span>{task.estimated_duration}m estimated</span>
                    <span>•</span>
                    <span>{task.pomodoro_count} pomodoro{task.pomodoro_count !== 1 ? 's' : ''}</span>
                    {task.priority && (
                      <>
                        <span>•</span>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          task.priority === 'high' ? 'bg-red-100 text-red-700' :
                          task.priority === 'low' ? 'bg-blue-100 text-blue-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {task.priority}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-3 space-y-2">
                    {editingInstructionsId === task.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editingInstructionsText}
                          onChange={(e) => setEditingInstructionsText(e.target.value)}
                          placeholder="Enter step-by-step instructions..."
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                          rows={5}
                          disabled={savingInstructions}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveInstructionsEdit(task.id)}
                            disabled={savingInstructions}
                            className="px-3 py-1 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                          >
                            <Save size={12} />
                            {savingInstructions ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            onClick={cancelInstructionsEdit}
                            disabled={savingInstructions}
                            className="px-3 py-1 text-xs bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:opacity-50 transition-colors flex items-center gap-1"
                          >
                            <X size={12} />
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        {task.micro_instructions && (
                          <button
                            onClick={() => setExpandedInstructions(expandedInstructions === task.id ? null : task.id)}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700"
                          >
                            {expandedInstructions === task.id ? '▼ Hide instructions' : '▶ View instructions'}
                          </button>
                        )}
                        <button
                          onClick={() => startEditingInstructions(task.id, task.micro_instructions || '')}
                          className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                        >
                          {task.micro_instructions ? (
                            <>
                              <Edit2 size={12} />
                              Edit
                            </>
                          ) : (
                            <>
                              <Plus size={12} />
                              Add instructions
                            </>
                          )}
                        </button>
                      </div>
                    )}
                    {task.micro_instructions && expandedInstructions === task.id && editingInstructionsId !== task.id && (
                      <div className="p-3 bg-white border border-blue-200 rounded text-xs text-gray-700 leading-relaxed whitespace-pre-line">
                        {task.micro_instructions}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
