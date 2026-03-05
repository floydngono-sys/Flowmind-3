import { useState } from 'react';
import { Plus, Trash2, GripVertical, Clock, Zap, Edit2, Save, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Subtask {
  id: string;
  title: string;
  estimated_duration: number;
  pomodoro_count: number;
  subtask_order_in_goal: number;
  completed: boolean;
  micro_instructions?: string;
}

interface DecompositionPanelProps {
  goalId: string;
  subtasks: Subtask[];
  onSubtasksChange?: (subtasks: Subtask[]) => void;
  readOnly?: boolean;
}

export function DecompositionPanel({ goalId, subtasks: initialSubtasks, onSubtasksChange, readOnly = false }: DecompositionPanelProps) {
  const [subtasks, setSubtasks] = useState<Subtask[]>(initialSubtasks);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newSubtaskDuration, setNewSubtaskDuration] = useState(25);
  const [saving, setSaving] = useState(false);
  const [expandedInstructions, setExpandedInstructions] = useState<string | null>(null);
  const [editingInstructionsId, setEditingInstructionsId] = useState<string | null>(null);
  const [editingInstructionsText, setEditingInstructionsText] = useState('');

  const addSubtask = async () => {
    if (!newSubtaskTitle.trim()) return;

    setSaving(true);
    try {
      const pomodoroCount = Math.ceil(newSubtaskDuration / 25);
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          user_id: (await supabase.auth.getUser()).data.user?.id,
          title: newSubtaskTitle,
          estimated_duration: newSubtaskDuration,
          goal_planning_state_id: goalId,
          is_subtask_of_goal: true,
          subtask_order_in_goal: subtasks.length + 1,
          pomodoro_count: pomodoroCount,
        })
        .select()
        .single();

      if (error) throw error;

      const newSubtasks = [...subtasks, data];
      setSubtasks(newSubtasks);
      setNewSubtaskTitle('');
      setNewSubtaskDuration(25);

      if (onSubtasksChange) {
        onSubtasksChange(newSubtasks);
      }
    } catch (error) {
      console.error('Error adding subtask:', error);
    } finally {
      setSaving(false);
    }
  };

  const deleteSubtask = async (id: string) => {
    setSaving(true);
    try {
      const { error } = await supabase.from('tasks').delete().eq('id', id);

      if (error) throw error;

      const newSubtasks = subtasks.filter((s) => s.id !== id);
      setSubtasks(newSubtasks);

      if (onSubtasksChange) {
        onSubtasksChange(newSubtasks);
      }
    } catch (error) {
      console.error('Error deleting subtask:', error);
    } finally {
      setSaving(false);
    }
  };

  const updateSubtaskDuration = async (id: string, duration: number) => {
    setSaving(true);
    try {
      const pomodoroCount = Math.ceil(duration / 25);
      const { error } = await supabase
        .from('tasks')
        .update({
          estimated_duration: duration,
          pomodoro_count: pomodoroCount,
        })
        .eq('id', id);

      if (error) throw error;

      const newSubtasks = subtasks.map((s) =>
        s.id === id ? { ...s, estimated_duration: duration, pomodoro_count: pomodoroCount } : s
      );
      setSubtasks(newSubtasks);

      if (onSubtasksChange) {
        onSubtasksChange(newSubtasks);
      }
    } catch (error) {
      console.error('Error updating subtask:', error);
    } finally {
      setSaving(false);
    }
  };

  const startEditingInstructions = (taskId: string, currentInstructions: string) => {
    setEditingInstructionsId(taskId);
    setEditingInstructionsText(currentInstructions || '');
    setExpandedInstructions(taskId);
  };

  const saveInstructionsEdit = async (taskId: string) => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('tasks')
        .update({
          micro_instructions: editingInstructionsText.trim() || null,
          micro_instructions_editable: true,
        })
        .eq('id', taskId);

      if (error) throw error;

      const newSubtasks = subtasks.map((s) =>
        s.id === taskId ? { ...s, micro_instructions: editingInstructionsText.trim() || undefined } : s
      );
      setSubtasks(newSubtasks);

      if (onSubtasksChange) {
        onSubtasksChange(newSubtasks);
      }

      setEditingInstructionsId(null);
      setEditingInstructionsText('');
    } catch (error) {
      console.error('Error updating instructions:', error);
    } finally {
      setSaving(false);
    }
  };

  const cancelInstructionsEdit = () => {
    setEditingInstructionsId(null);
    setEditingInstructionsText('');
  };

  const totalPomodoros = subtasks.reduce((sum, s) => sum + s.pomodoro_count, 0);
  const totalMinutes = subtasks.reduce((sum, s) => sum + s.estimated_duration, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-gray-900">Subtasks</h3>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-gray-600">
            <strong>{subtasks.length}</strong> tasks
          </span>
          <span className="text-gray-600">
            <strong>{totalPomodoros}</strong> pomodoros
          </span>
          <span className="text-gray-600">
            <strong>{totalMinutes}</strong>m total
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {subtasks.map((subtask, index) => (
          <div key={subtask.id} className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
            <GripVertical size={18} className="text-gray-400 flex-shrink-0 mt-2" />

            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 mb-2">
                {index + 1}. {subtask.title}
              </p>

              <div className="flex items-center gap-4 text-xs text-gray-600 mb-2">
                <div className="flex items-center gap-1">
                  <Clock size={14} />
                  <span>{subtask.estimated_duration}m</span>
                  {!readOnly && (
                    <input
                      type="number"
                      min="5"
                      max="45"
                      value={subtask.estimated_duration}
                      onChange={(e) => updateSubtaskDuration(subtask.id, parseInt(e.target.value))}
                      className="ml-2 w-12 px-2 py-1 border border-gray-300 rounded text-xs"
                      disabled={saving}
                    />
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <Zap size={14} />
                  <span>{subtask.pomodoro_count} pomodoro{subtask.pomodoro_count !== 1 ? 's' : ''}</span>
                </div>
              </div>

              <div className="mt-2 space-y-2">
                {editingInstructionsId === subtask.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={editingInstructionsText}
                      onChange={(e) => setEditingInstructionsText(e.target.value)}
                      placeholder="Enter step-by-step instructions..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                      rows={5}
                      disabled={saving}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => saveInstructionsEdit(subtask.id)}
                        disabled={saving}
                        className="px-3 py-1 text-xs bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
                      >
                        <Save size={12} />
                        {saving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        onClick={cancelInstructionsEdit}
                        disabled={saving}
                        className="px-3 py-1 text-xs bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 disabled:opacity-50 transition-colors flex items-center gap-1"
                      >
                        <X size={12} />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  !readOnly && (
                    <div className="flex items-center gap-2">
                      {subtask.micro_instructions && (
                        <button
                          onClick={() => setExpandedInstructions(expandedInstructions === subtask.id ? null : subtask.id)}
                          className="text-xs font-medium text-blue-600 hover:text-blue-700"
                        >
                          {expandedInstructions === subtask.id ? '▼ Hide instructions' : '▶ View instructions'}
                        </button>
                      )}
                      <button
                        onClick={() => startEditingInstructions(subtask.id, subtask.micro_instructions || '')}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
                      >
                        {subtask.micro_instructions ? (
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
                  )
                )}
                {subtask.micro_instructions && expandedInstructions === subtask.id && editingInstructionsId !== subtask.id && (
                  <div className="p-3 bg-white border border-blue-200 rounded text-xs text-gray-700 leading-relaxed whitespace-pre-line">
                    {subtask.micro_instructions}
                  </div>
                )}
              </div>
            </div>

            {!readOnly && (
              <button
                onClick={() => deleteSubtask(subtask.id)}
                disabled={saving}
                className="text-gray-400 hover:text-red-600 transition-colors flex-shrink-0 mt-2"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        ))}
      </div>

      {!readOnly && (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex gap-2 mb-3">
            <input
              type="text"
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addSubtask()}
              placeholder="Add a new subtask..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={saving}
            />

            <div className="flex items-center gap-1">
              <input
                type="number"
                min="5"
                max="45"
                value={newSubtaskDuration}
                onChange={(e) => setNewSubtaskDuration(parseInt(e.target.value))}
                className="w-16 px-2 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={saving}
              />
              <span className="text-xs text-gray-600">min</span>
            </div>

            <button
              onClick={addSubtask}
              disabled={saving || !newSubtaskTitle.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 text-sm font-medium"
            >
              <Plus size={16} />
              Add
            </button>
          </div>

          <p className="text-xs text-blue-600">
            This subtask will be {Math.ceil(newSubtaskDuration / 25)} pomodoro{Math.ceil(newSubtaskDuration / 25) !== 1 ? 's' : ''}
          </p>
        </div>
      )}
    </div>
  );
}
