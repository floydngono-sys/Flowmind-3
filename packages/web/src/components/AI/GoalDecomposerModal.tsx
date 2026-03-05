import { X, Wand2, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { AutoDecompositionFlow } from './AutoDecompositionFlow';

interface Goal {
  id: string;
  goal_name: string | null;
  goal_text: string;
  priority?: 'high' | 'medium' | 'low';
  target_date?: string;
}

interface GoalDecomposerModalProps {
  isOpen: boolean;
  goals: Goal[];
  onClose: () => void;
  onDecompose: (goal: Goal, priority: 'high' | 'medium' | 'low', duration?: number) => void;
  isLoading?: boolean;
}

export function GoalDecomposerModal({
  isOpen,
  goals,
  onClose,
  onDecompose,
  isLoading = false,
}: GoalDecomposerModalProps) {
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [duration, setDuration] = useState('');
  const [decomposing, setDecomposing] = useState(false);
  const [useFlow, setUseFlow] = useState(false);

  if (!isOpen) return null;

  const selectedGoal = goals.find((g) => g.id === selectedGoalId);

  const handleStartDecomposition = () => {
    if (!selectedGoal) return;
    setDecomposing(true);
    setUseFlow(true);
  };

  if (useFlow && selectedGoal) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 flex items-center justify-between p-6 border-b border-gray-200 bg-white">
            <h2 className="text-xl font-bold text-gray-900">Decomposing: {selectedGoal.goal_name || 'Goal'}</h2>
            <button
              onClick={() => {
                setUseFlow(false);
                setDecomposing(false);
              }}
              className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          <div className="p-6">
            <AutoDecompositionFlow
              goal={selectedGoal.goal_text}
              goalId={selectedGoal.id}
              deadline={selectedGoal.target_date ? new Date(selectedGoal.target_date) : undefined}
              onComplete={() => {
                setUseFlow(false);
                setDecomposing(false);
                setSelectedGoalId(null);
                onClose();
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Wand2 size={20} className="text-blue-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">Goal Decomposer</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {goals.length === 0 ? (
            <div className="flex items-center gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <AlertCircle size={20} className="text-blue-600 flex-shrink-0" />
              <p className="text-sm text-blue-700">No goals found. Create a goal first to decompose it.</p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Select Goal</label>
                <select
                  value={selectedGoalId || ''}
                  onChange={(e) => setSelectedGoalId(e.target.value || null)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Choose a goal to decompose...</option>
                  {goals.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.goal_name || goal.goal_text}
                    </option>
                  ))}
                </select>
              </div>

              {selectedGoal && (
                <>
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-sm text-blue-900">
                      <span className="font-semibold">Goal:</span> {selectedGoal.goal_text}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Priority</label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as 'high' | 'medium' | 'low')}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Est. Duration (min)</label>
                      <input
                        type="number"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        placeholder="e.g., 120"
                        min="1"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  <p className="text-xs text-gray-600 bg-gray-50 p-3 rounded-lg">
                    AI will decompose this goal into manageable subtasks based on the priority and estimated duration.
                  </p>
                </>
              )}
            </>
          )}
        </div>

        <div className="flex gap-3 p-6 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleStartDecomposition}
            disabled={!selectedGoal || isLoading || decomposing}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            <Wand2 size={18} />
            {decomposing ? 'Decomposing...' : 'Decompose'}
          </button>
        </div>
      </div>
    </div>
  );
}
