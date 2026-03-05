import { useState, useEffect } from 'react';
import { X, Sparkles, Clock, Edit2, Check, Plus, Trash2, Save, Library } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useAutoDecomposition } from '../../hooks/useAutoDecomposition';
import { SaveTemplateModal } from './SaveTemplateModal';
import { TemplateManager } from './TemplateManager';

type Props = {
  onClose: () => void;
  onPlanCreated: () => void;
};

type Goal = {
  id: string;
  title: string;
};

export function AIPlanModal({ onClose, onPlanCreated }: Props) {
  const { user, userProfile } = useAuth();
  const [goalName, setGoalName] = useState('');
  const [goalText, setGoalText] = useState('');
  const [deadline, setDeadline] = useState('');
  const [modalError, setModalError] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editMicroInstructions, setEditMicroInstructions] = useState('');
  const [saving, setSaving] = useState(false);
  const [isAddingSubtask, setIsAddingSubtask] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newSubtaskDuration, setNewSubtaskDuration] = useState('');
  const [newSubtaskPriority, setNewSubtaskPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [newSubtaskMicroInstructions, setNewSubtaskMicroInstructions] = useState('');
  const [editPriority, setEditPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [showTemplateManager, setShowTemplateManager] = useState(false);
  const [existingGoals, setExistingGoals] = useState<Goal[]>([]);
  const [loadingGoals, setLoadingGoals] = useState(false);
  const [showGoalDropdown, setShowGoalDropdown] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [expandedMicroInstructions, setExpandedMicroInstructions] = useState<number | null>(null);
  const [editingInstructionsIndex, setEditingInstructionsIndex] = useState<number | null>(null);
  const [editingInstructionsText, setEditingInstructionsText] = useState('');

  const { plan, loading, error, source, generatePlan, updateSubtask, addSubtask, removeSubtask, resetPlan, saveTemplate, loadTemplate, totalMinutes } =
    useAutoDecomposition();

  useEffect(() => {
    const fetchExistingGoals = async () => {
      if (!user) return;

      setLoadingGoals(true);
      try {
        const { data, error } = await supabase
          .from('tasks')
          .select('id, title')
          .eq('user_id', user.id)
          .eq('is_goal', true)
          .eq('completed', false)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Error fetching goals:', error);
        } else {
          setExistingGoals(data || []);
        }
      } catch (err) {
        console.error('Error fetching goals:', err);
      } finally {
        setLoadingGoals(false);
      }
    };

    fetchExistingGoals();
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (showGoalDropdown && !target.closest('[data-goal-dropdown]')) {
        setShowGoalDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showGoalDropdown]);

  const handleGeneratePlan = async () => {
    if (!goalText.trim()) {
      setModalError('Please enter a goal');
      return;
    }

    if (userProfile?.subscription_tier === 'free') {
      const today = new Date().toISOString().split('T')[0];
      const { count } = await supabase
        .from('ai_plans')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user!.id)
        .gte('created_at', today);

      if (count && count >= 1) {
        setModalError('Daily AI plan limit reached. Upgrade to Pro for unlimited plans.');
        return;
      }
    }

    setModalError('');
    try {
      await generatePlan(goalText, deadline || undefined);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate plan';
      setModalError(errorMessage);
    }
  };

  const startEditing = (index: number) => {
    setEditingIndex(index);
    if (plan) {
      setEditTitle(plan[index].title);
      setEditDuration(plan[index].estimated_duration.toString());
      setEditPriority(plan[index].priority || 'medium');
      setEditMicroInstructions(plan[index].micro_instructions || '');
    }
  };

  const saveEdit = (index: number) => {
    if (!plan) return;

    const duration = parseInt(editDuration);
    if (!editTitle.trim() || isNaN(duration) || duration <= 0) return;

    updateSubtask(index, {
      title: editTitle.trim(),
      estimated_duration: duration,
      priority: editPriority,
      micro_instructions: editMicroInstructions.trim() || undefined,
    });
    setEditingIndex(null);
    setExpandedMicroInstructions(null);
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditTitle('');
    setEditDuration('');
  };

  const startEditingInstructions = (index: number) => {
    if (!plan) return;
    setEditingInstructionsIndex(index);
    setEditingInstructionsText(plan[index].micro_instructions || '');
    setExpandedMicroInstructions(index);
  };

  const saveInstructionsEdit = (index: number) => {
    if (!plan) return;
    updateSubtask(index, {
      micro_instructions: editingInstructionsText.trim() || undefined,
    });
    setEditingInstructionsIndex(null);
  };

  const cancelInstructionsEdit = () => {
    setEditingInstructionsIndex(null);
    setEditingInstructionsText('');
  };

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;

    const duration = parseInt(newSubtaskDuration);
    if (isNaN(duration) || duration <= 0) return;

    addSubtask(newSubtaskTitle.trim(), duration, newSubtaskPriority, newSubtaskMicroInstructions.trim() || undefined);
    setNewSubtaskTitle('');
    setNewSubtaskDuration('');
    setNewSubtaskPriority('medium');
    setNewSubtaskMicroInstructions('');
    setIsAddingSubtask(false);
  };

  const handleRemoveSubtask = (index: number) => {
    removeSubtask(index);
  };

  const handleSaveTemplate = async (name: string, description?: string) => {
    try {
      await saveTemplate(name, description);
      setShowSaveTemplate(false);
      setModalError('');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save template');
      throw err;
    }
  };

  const handleLoadTemplate = (subtasks: any[]) => {
    loadTemplate(subtasks);
    setShowTemplateManager(false);
  };

  const savePlan = async () => {
    if (!plan || !user) return;

    setSaving(true);
    try {
      const { data: aiPlan, error: aiPlanError } = await supabase
        .from('ai_plans')
        .insert({
          user_id: user.id,
          goal_name: goalName.trim() || null,
          goal_text: goalText,
          deadline: deadline || null,
          subtasks_json: plan,
          total_estimated_minutes: totalMinutes,
        })
        .select()
        .single();

      if (aiPlanError) {
        console.error('Error creating ai_plan:', aiPlanError);
        setModalError('Failed to create plan');
        setSaving(false);
        return;
      }

      if (aiPlan) {
        let parentGoalId = selectedGoalId;

        if (!selectedGoalId) {
          const { error: goalStateError } = await supabase.from('goal_planning_state').insert({
            user_id: user.id,
            plan_id: aiPlan.id,
            pipeline_state: 'goal_set',
            goal_title: goalName.trim() || goalText,
            goal_description: goalText,
            target_date: deadline || null,
            total_subtasks: plan.length,
          });

          if (goalStateError) {
            console.error('Error creating goal_planning_state:', goalStateError);
            setModalError('Failed to save goal');
            setSaving(false);
            return;
          }

          const { data: parentGoal, error: parentGoalError } = await supabase.from('tasks').insert({
            user_id: user.id,
            title: goalName.trim() || goalText,
            estimated_duration: plan.reduce((sum, subtask) => sum + subtask.estimated_duration, 0),
            is_goal: true,
            plan_id: aiPlan.id,
            order_index: 0,
            priority: 'medium',
            category: null,
          }).select().single();

          if (parentGoalError) {
            console.error('Error creating parent goal task:', parentGoalError);
            setModalError('Failed to create goal');
            setSaving(false);
            return;
          }

          parentGoalId = parentGoal?.id;
        } else {
          const { data: existingGoal, error: getGoalError } = await supabase
            .from('tasks')
            .select('estimated_duration')
            .eq('id', selectedGoalId)
            .single();

          if (!getGoalError && existingGoal) {
            const currentDuration = existingGoal.estimated_duration || 0;
            const newDuration = currentDuration + plan.reduce((sum, subtask) => sum + subtask.estimated_duration, 0);

            await supabase
              .from('tasks')
              .update({ estimated_duration: newDuration })
              .eq('id', selectedGoalId);
          }
        }

        for (const subtask of plan) {
          const { error: taskError } = await supabase.from('tasks').insert({
            user_id: user.id,
            title: subtask.title,
            estimated_duration: subtask.estimated_duration,
            order_index: subtask.order,
            plan_id: aiPlan.id,
            priority: subtask.priority || 'medium',
            category: null,
            goal_parent_id: parentGoalId,
            micro_instructions: subtask.micro_instructions || null,
          });

          if (taskError) {
            console.error('Error creating task:', taskError);
          }
        }
      }

      await new Promise(resolve => setTimeout(resolve, 100));
      setSelectedGoalId(null);
      onPlanCreated();
      onClose();
    } catch (err) {
      console.error('Error saving plan:', err);
      setModalError('Failed to save plan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-lg">
              <Sparkles className="text-white" size={24} />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">Task Decomposer</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {!plan ? (
            <>
              <div className="flex gap-3 items-center">
                <button
                  onClick={() => setShowTemplateManager(true)}
                  className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  title="Load a saved template"
                >
                  <Library size={16} />
                  Load Template
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Goal Name
                </label>
                <div className="relative" data-goal-dropdown>
                  <button
                    type="button"
                    onClick={() => setShowGoalDropdown(!showGoalDropdown)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-left bg-white hover:border-gray-400 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className={goalName ? 'text-gray-900' : 'text-gray-500'}>
                        {goalName || 'Select a goal or create new...'}
                      </span>
                      <svg className={`w-5 h-5 transition-transform ${showGoalDropdown ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                      </svg>
                    </div>
                  </button>

                  {showGoalDropdown && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-10 max-h-64 overflow-y-auto">
                      <div className="p-3 border-b border-gray-200">
                        <input
                          type="text"
                          placeholder="Search or type new goal..."
                          value={goalName}
                          onChange={(e) => setGoalName(e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          autoFocus
                        />
                      </div>
                      {existingGoals.length > 0 && (
                        <>
                          <div className="px-3 py-2 text-xs font-semibold text-gray-600 bg-gray-50">
                            Existing Goals
                          </div>
                          {existingGoals.map((goal) => (
                            <button
                              key={goal.id}
                              type="button"
                              onClick={() => {
                                setGoalName(goal.title);
                                setSelectedGoalId(goal.id);
                                setShowGoalDropdown(false);
                              }}
                              className={`w-full text-left px-4 py-2 transition-colors ${
                                selectedGoalId === goal.id
                                  ? 'bg-blue-100 border-l-4 border-l-blue-600'
                                  : 'hover:bg-blue-50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className={selectedGoalId === goal.id ? 'text-blue-900 font-medium' : 'text-gray-900'}>{goal.title}</span>
                                {selectedGoalId === goal.id && (
                                  <span className="text-blue-600 font-bold">✓</span>
                                )}
                              </div>
                            </button>
                          ))}
                        </>
                      )}
                      {goalName && !existingGoals.some(g => g.title.toLowerCase() === goalName.toLowerCase()) && (
                        <div className="px-3 py-2 border-t border-gray-200">
                          <div className="text-xs font-semibold text-gray-600 mb-2">Create New Goal</div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedGoalId(null);
                              setShowGoalDropdown(false);
                            }}
                            className="w-full px-4 py-2 text-left bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors"
                          >
                            + "{goalName}"
                          </button>
                        </div>
                      )}
                      {existingGoals.length === 0 && !goalName && (
                        <div className="px-4 py-3 text-center text-gray-500 text-sm">
                          No existing goals. Type to create a new one.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  What do you want to accomplish?
                </label>
                <textarea
                  value={goalText}
                  onChange={(e) => setGoalText(e.target.value)}
                  placeholder="e.g., Finish research draft by 3pm, Study for calculus exam, Write blog post about productivity"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  rows={4}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Deadline (optional)
                </label>
                <input
                  type="datetime-local"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {(modalError || error) && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{modalError || error}</p>
                  {source === 'fallback' && (
                    <p className="text-red-600 text-xs mt-1">Using offline plan templates</p>
                  )}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={handleGeneratePlan}
                  disabled={loading || !goalText.trim()}
                  className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 px-6 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent" />
                      Analyzing goal...
                    </>
                  ) : (
                    <>
                      <Sparkles size={20} />
                      Generate Smart Plan
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    {goalName && <h3 className="font-bold text-gray-900 mb-1 text-lg">{goalName}</h3>}
                    {selectedGoalId && (
                      <div className="flex items-center gap-2 mb-2">
                        <span className="inline-block px-2.5 py-0.5 bg-blue-600 text-white text-xs font-semibold rounded-full">
                          Appending
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <p className="text-gray-700 mb-3">{goalText}</p>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-2 text-gray-600">
                    <Clock size={16} />
                    <span>{totalMinutes} minutes total</span>
                  </div>
                  <div className="px-3 py-1 bg-white rounded-full text-xs font-medium text-gray-700 border border-blue-200">
                    {source === 'ai' ? 'AI Generated' : 'Adaptive Plan'}
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-900 text-lg">Your Personalized Plan:</h3>
                  {!isAddingSubtask && (
                    <button
                      onClick={() => setIsAddingSubtask(true)}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                    >
                      <Plus size={16} />
                      Add
                    </button>
                  )}
                </div>

                {isAddingSubtask && (
                  <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-sm">
                      +
                    </div>
                    <div className="flex-1 space-y-2">
                      <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleAddSubtask()}
                        placeholder="Task name"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        autoFocus
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={newSubtaskDuration}
                          onChange={(e) => setNewSubtaskDuration(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && handleAddSubtask()}
                          min="1"
                          placeholder="Minutes"
                          className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <span className="text-sm text-gray-500">minutes</span>
                      </div>
                      <select
                        value={newSubtaskPriority}
                        onChange={(e) => setNewSubtaskPriority(e.target.value as 'high' | 'medium' | 'low')}
                        className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                      <textarea
                        value={newSubtaskMicroInstructions}
                        onChange={(e) => setNewSubtaskMicroInstructions(e.target.value)}
                        placeholder="Step-by-step instructions to complete this task (optional)"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-none"
                        rows={3}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleAddSubtask}
                        disabled={!newSubtaskTitle.trim() || !newSubtaskDuration}
                        className="p-2 text-green-600 hover:bg-green-50 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors"
                        title="Add"
                      >
                        <Check size={20} />
                      </button>
                      <button
                        onClick={() => {
                          setIsAddingSubtask(false);
                          setNewSubtaskTitle('');
                          setNewSubtaskDuration('');
                          setNewSubtaskPriority('medium');
                          setNewSubtaskMicroInstructions('');
                        }}
                        className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        title="Cancel"
                      >
                        <X size={20} />
                      </button>
                    </div>
                  </div>
                )}

                {plan.map((subtask, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all"
                  >
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-sm">
                      {index + 1}
                    </div>
                    {editingIndex === index ? (
                      <>
                        <div className="flex-1 space-y-2 w-full">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            placeholder="Task name"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              value={editDuration}
                              onChange={(e) => setEditDuration(e.target.value)}
                              min="1"
                              className="w-24 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              placeholder="Minutes"
                            />
                            <span className="text-sm text-gray-500">minutes</span>
                          </div>
                          <select
                            value={editPriority}
                            onChange={(e) => setEditPriority(e.target.value as 'high' | 'medium' | 'low')}
                            className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                          </select>
                          <textarea
                            value={editMicroInstructions}
                            onChange={(e) => setEditMicroInstructions(e.target.value)}
                            placeholder="Step-by-step instructions to complete this task"
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-none"
                            rows={3}
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveEdit(index)}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Save"
                          >
                            <Check size={20} />
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                            title="Cancel"
                          >
                            <X size={20} />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 break-words">{subtask.title}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <p className="text-sm text-gray-500">{subtask.estimated_duration} minutes</p>
                            <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                              subtask.priority === 'high' ? 'bg-red-100 text-red-700' :
                              subtask.priority === 'low' ? 'bg-blue-100 text-blue-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                              {subtask.priority || 'medium'}
                            </span>
                          </div>
                          <div className="mt-2">
                            {subtask.micro_instructions ? (
                              <>
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => setExpandedMicroInstructions(expandedMicroInstructions === index ? null : index)}
                                    className="text-xs text-blue-600 hover:text-blue-700 font-medium"
                                  >
                                    {expandedMicroInstructions === index ? 'Hide instructions' : 'View instructions'}
                                  </button>
                                  {expandedMicroInstructions === index && editingInstructionsIndex !== index && (
                                    <button
                                      onClick={() => startEditingInstructions(index)}
                                      className="text-xs text-gray-600 hover:text-gray-700 font-medium flex items-center gap-1"
                                      title="Edit instructions"
                                    >
                                      <Edit2 size={12} />
                                      Edit
                                    </button>
                                  )}
                                </div>
                                {expandedMicroInstructions === index && (
                                  <>
                                    {editingInstructionsIndex === index ? (
                                      <div className="mt-2 space-y-2">
                                        <textarea
                                          value={editingInstructionsText}
                                          onChange={(e) => setEditingInstructionsText(e.target.value)}
                                          placeholder="Enter instructions (one per line)"
                                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs resize-none"
                                          rows={5}
                                        />
                                        <div className="flex gap-2">
                                          <button
                                            onClick={() => saveInstructionsEdit(index)}
                                            className="px-3 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                                          >
                                            Save
                                          </button>
                                          <button
                                            onClick={cancelInstructionsEdit}
                                            className="px-3 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <p className="text-xs text-gray-700 mt-2 p-2 bg-gray-50 rounded border border-gray-200 break-words whitespace-pre-line">
                                        {subtask.micro_instructions}
                                      </p>
                                    )}
                                  </>
                                )}
                              </>
                            ) : (
                              <>
                                {editingInstructionsIndex === index ? (
                                  <div className="mt-2 space-y-2">
                                    <textarea
                                      value={editingInstructionsText}
                                      onChange={(e) => setEditingInstructionsText(e.target.value)}
                                      placeholder="Enter instructions (one per line)"
                                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-xs resize-none"
                                      rows={5}
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        onClick={() => saveInstructionsEdit(index)}
                                        className="px-3 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                                      >
                                        Save
                                      </button>
                                      <button
                                        onClick={cancelInstructionsEdit}
                                        className="px-3 py-1 text-xs bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => startEditingInstructions(index)}
                                    className="text-xs text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
                                  >
                                    <Plus size={12} />
                                    Add instructions
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => startEditing(index)}
                          className="flex-shrink-0 p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Edit task"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => handleRemoveSubtask(index)}
                          className="flex-shrink-0 p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete task"
                        >
                          <Trash2 size={18} />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {modalError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-red-700 text-sm">{modalError}</p>
                </div>
              )}

              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={savePlan}
                  disabled={saving}
                  className="flex-1 min-w-fit bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-3 px-6 rounded-lg font-medium hover:from-blue-700 hover:to-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {saving ? 'Saving...' : 'Add to Today'}
                </button>
                <button
                  onClick={() => setShowSaveTemplate(true)}
                  className="flex items-center justify-center gap-2 px-4 py-3 bg-green-100 text-green-700 rounded-lg font-medium hover:bg-green-200 transition-colors"
                  title="Save as template for future use"
                >
                  <Save size={18} />
                  Save Template
                </button>
                <button
                  onClick={resetPlan}
                  className="px-6 py-3 border-2 border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
                >
                  Start Over
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {showSaveTemplate && (
        <SaveTemplateModal
          onSave={handleSaveTemplate}
          onClose={() => setShowSaveTemplate(false)}
        />
      )}

      {showTemplateManager && (
        <TemplateManager
          onSelectTemplate={handleLoadTemplate}
          onClose={() => setShowTemplateManager(false)}
        />
      )}
    </div>
  );
}
