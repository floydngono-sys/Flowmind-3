import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface AddSubtaskModalProps {
  goalId: string;
  isOpen: boolean;
  onClose: () => void;
  onSubtaskAdded?: () => void;
}

export function AddSubtaskModal({ goalId, isOpen, onClose, onSubtaskAdded }: AddSubtaskModalProps) {
  const [taskName, setTaskName] = useState('');
  const [minutes, setMinutes] = useState('25');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [instructions, setInstructions] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSubtask = async () => {
    if (!taskName.trim()) {
      setError('Task name is required');
      return;
    }

    const durationNum = parseInt(minutes) || 25;
    if (durationNum < 1 || durationNum > 180) {
      setError('Duration must be between 1 and 180 minutes');
      return;
    }

    setError(null);
    setIsSaving(true);

    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user?.id) {
        setError('User not authenticated');
        return;
      }

      const pomodoroCount = Math.ceil(durationNum / 25);

      const { data, error: insertError } = await supabase
        .from('tasks')
        .insert({
          user_id: userData.user.id,
          title: taskName,
          estimated_duration: durationNum,
          goal_parent_id: goalId,
          priority,
          micro_instructions: instructions.trim() || null,
          is_goal: false,
          pomodoro_count: pomodoroCount,
          status: 'not_started',
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setTaskName('');
      setMinutes('25');
      setPriority('medium');
      setInstructions('');
      onClose();

      if (onSubtaskAdded) {
        onSubtaskAdded();
      }
    } catch (err) {
      console.error('Error adding subtask:', err);
      setError(err instanceof Error ? err.message : 'Failed to add subtask');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Add Subtask to Goal</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
            title="Close"
          >
            <X size={20} className="text-gray-600" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Task name
            </label>
            <input
              type="text"
              value={taskName}
              onChange={(e) => {
                setTaskName(e.target.value);
                setError(null);
              }}
              onKeyPress={(e) => {
                if (e.key === 'Enter' && !isSaving) {
                  handleAddSubtask();
                }
              }}
              placeholder="Task name"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isSaving}
            />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Minutes
              </label>
              <input
                type="number"
                value={minutes}
                onChange={(e) => {
                  setMinutes(e.target.value);
                  setError(null);
                }}
                min="1"
                max="180"
                placeholder="minutes"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={isSaving}
              />
            </div>

            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'high' | 'medium' | 'low')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={isSaving}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Step-by-step instructions to complete this task (optional)
            </label>
            <textarea
              value={instructions}
              onChange={(e) => {
                setInstructions(e.target.value);
                setError(null);
              }}
              placeholder="Step-by-step instructions to complete this task (optional)"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
              rows={4}
              disabled={isSaving}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleAddSubtask}
              disabled={isSaving || !taskName.trim()}
              className="flex-1 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Plus size={18} />
              {isSaving ? 'Adding...' : 'Add Subtask'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
