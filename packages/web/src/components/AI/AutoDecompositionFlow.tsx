import { CheckCircle2, Circle, AlertCircle, Zap, Plus, Trash2 } from 'lucide-react';
import { useAutoDecompositionFlow } from '../../hooks/useAutoDecompositionFlow';
import { useAuth } from '../../contexts/AuthContext';
import { useEffect, useState } from 'react';
import { autoDecompositionService } from '../../services/AutoDecompositionService';

interface EditableStep {
  title: string;
  estimated_duration: number;
  order: number;
  micro_steps?: string[];
}

interface AutoDecompositionFlowProps {
  goal: string;
  goalId: string;
  deadline?: Date;
  onComplete?: () => void;
}

export function AutoDecompositionFlow({ goal, goalId, deadline, onComplete }: AutoDecompositionFlowProps) {
  const { user } = useAuth();
  const {
    isDecomposing,
    decompositionProgress,
    decompositionResult,
    error,
    steps,
    startAutoDecomposition,
    resetDecomposition,
  } = useAutoDecompositionFlow();

  const [editableSteps, setEditableSteps] = useState<EditableStep[]>([]);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    startAutoDecomposition(goal, goalId, deadline);
  }, [goal, goalId, deadline, startAutoDecomposition]);

  useEffect(() => {
    if (decompositionResult && decompositionResult.subtasks) {
      setEditableSteps(decompositionResult.subtasks.map(s => ({
        title: s.title,
        estimated_duration: s.estimated_duration,
        order: s.order || 0,
        micro_steps: s.micro_steps || []
      })));
      setIsReviewing(true);
    }
  }, [decompositionResult]);

  const updateStep = (index: number, field: keyof EditableStep, value: any) => {
    const updated = [...editableSteps];
    if (field === 'estimated_duration') {
      updated[index][field] = Math.max(5, Math.min(45, parseInt(value) || 0));
    } else {
      updated[index][field] = value;
    }
    setEditableSteps(updated);
  };

  const removeStep = (index: number) => {
    if (editableSteps.length > 3) {
      setEditableSteps(editableSteps.filter((_, i) => i !== index));
    }
  };

  const addStep = () => {
    const newStep: EditableStep = {
      title: 'New step',
      estimated_duration: 25,
      order: editableSteps.length + 1,
      micro_steps: []
    };
    setEditableSteps([...editableSteps, newStep]);
  };

  const validateAndAccept = async () => {
    if (editableSteps.length < 3 || editableSteps.length > 8) {
      alert('Goals must have between 3-8 steps');
      return;
    }

    const totalDuration = editableSteps.reduce((sum, s) => sum + s.estimated_duration, 0);
    if (totalDuration > 480) {
      alert('Total duration cannot exceed 8 hours (480 minutes)');
      return;
    }

    const invalidSteps = editableSteps.filter(s => !s.title.trim() || s.estimated_duration < 5 || s.estimated_duration > 45);
    if (invalidSteps.length > 0) {
      alert('All steps must have a title and duration between 5-45 minutes');
      return;
    }

    if (!user) {
      alert('You must be logged in to save steps');
      return;
    }

    setIsSaving(true);
    try {
      await autoDecompositionService.saveEditedSteps(goalId, user.id, editableSteps);
      onComplete?.();
    } catch (err) {
      console.error('Error saving steps:', err);
      alert('Failed to save steps. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (error) {
    return (
      <div className="w-full max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg border border-red-200">
        <div className="flex items-center gap-3 mb-4 text-red-600">
          <AlertCircle size={24} />
          <h3 className="text-lg font-bold">Decomposition Failed</h3>
        </div>
        <p className="text-gray-600 mb-4">{error}</p>
        <button
          onClick={resetDecomposition}
          className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          Try Again
        </button>
      </div>
    );
  }

  if (!isReviewing || isDecomposing) {
    return (
      <div className="w-full max-w-2xl mx-auto p-6 bg-white rounded-lg shadow-lg">
        <div className="flex items-center gap-2 mb-6">
          <Zap size={24} className="text-blue-600" />
          <h2 className="text-xl font-bold text-gray-900">Breaking Down Your Goal</h2>
        </div>

        <div className="mb-6">
          <p className="text-sm text-gray-600 mb-4">{goal}</p>

          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-500"
              style={{ width: `${decompositionProgress}%` }}
            />
          </div>
        </div>

        <div className="space-y-3 mb-6">
          {steps.map((step, index) => (
            <div key={index} className="flex items-center gap-3">
              {step.completed ? (
                <CheckCircle2 size={20} className="text-green-600 flex-shrink-0" />
              ) : isDecomposing && index === steps.findIndex((s) => !s.completed) ? (
                <Circle size={20} className="text-blue-600 flex-shrink-0 animate-pulse" />
              ) : (
                <Circle size={20} className="text-gray-300 flex-shrink-0" />
              )}
              <span className={`text-sm font-medium ${step.completed ? 'text-green-600' : 'text-gray-600'}`}>
                {step.name}
              </span>
            </div>
          ))}
        </div>

        {!decompositionResult && isDecomposing && (
          <p className="text-center text-sm text-gray-500">
            {Math.round(decompositionProgress)}% complete...
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto p-6 bg-white rounded-lg shadow-lg">
      <div className="flex items-center gap-2 mb-6">
        <Zap size={24} className="text-blue-600" />
        <h2 className="text-xl font-bold text-gray-900">Review Your Steps</h2>
      </div>

      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-gray-700"><span className="font-semibold">Goal:</span> {goal}</p>
      </div>

      <div className="grid grid-cols-4 gap-2 mb-6">
        <div className="p-2 bg-blue-50 rounded">
          <div className="text-2xl font-bold text-blue-600">{editableSteps.length}</div>
          <div className="text-xs text-gray-600">Steps</div>
        </div>
        <div className="p-2 bg-green-50 rounded">
          <div className="text-2xl font-bold text-green-600">{editableSteps.reduce((sum, s) => sum + s.estimated_duration, 0)}m</div>
          <div className="text-xs text-gray-600">Total Time</div>
        </div>
        <div className="p-2 bg-amber-50 rounded">
          <div className="text-2xl font-bold text-amber-600">{Math.round(decompositionResult?.confidenceScore ? decompositionResult.confidenceScore * 100 : 0)}%</div>
          <div className="text-xs text-gray-600">Confidence</div>
        </div>
        <div className="p-2 bg-orange-50 rounded">
          <div className="text-xl font-bold text-orange-600 capitalize">{decompositionResult?.riskLevel || 'low'}</div>
          <div className="text-xs text-gray-600">Risk</div>
        </div>
      </div>

      <div className="space-y-4 mb-6 max-h-[600px] overflow-y-auto">
        {editableSteps.map((step, index) => (
          <div key={index} className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 transition-colors">
            <div className="flex items-start justify-between mb-4">
              <div className="flex-1">
                <div className="text-xs font-semibold text-blue-600 mb-1">Step {index + 1}</div>
                <input
                  type="text"
                  value={step.title}
                  onChange={(e) => updateStep(index, 'title', e.target.value)}
                  className="w-full px-2 py-2 border border-gray-300 rounded font-medium text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <button
                onClick={() => removeStep(index)}
                disabled={editableSteps.length <= 3}
                className="ml-2 p-1 text-red-600 hover:bg-red-50 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Trash2 size={18} />
              </button>
            </div>

            <div className="flex items-center gap-3 mb-3">
              <div className="flex-1">
                <label className="text-xs text-gray-500 font-medium">Duration (minutes)</label>
                <input
                  type="number"
                  min="5"
                  max="45"
                  value={step.estimated_duration}
                  onChange={(e) => updateStep(index, 'estimated_duration', e.target.value)}
                  className="w-full px-2 py-1 border border-gray-300 rounded text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div className="text-xs text-gray-600 pt-6">
                {step.estimated_duration < 5 && <span className="text-red-600">Min: 5m</span>}
                {step.estimated_duration > 45 && <span className="text-red-600">Max: 45m</span>}
              </div>
            </div>

            {step.micro_steps && step.micro_steps.length > 0 && (
              <div className="mt-4 pt-4 border-t border-gray-200">
                <div className="flex items-center gap-2 mb-3">
                  <div className="text-xs font-semibold text-gray-700">Subtasks</div>
                  <div className="inline-flex items-center px-2 py-1 bg-blue-100 rounded text-xs font-medium text-blue-700">
                    {step.micro_steps.length} action{step.micro_steps.length !== 1 ? 's' : ''}
                  </div>
                </div>
                <ul className="space-y-2">
                  {step.micro_steps.map((microStep, mIdx) => (
                    <li key={mIdx} className="flex gap-3 text-sm text-gray-700">
                      <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-semibold">
                        {mIdx + 1}
                      </span>
                      <span>{microStep}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          onClick={addStep}
          disabled={editableSteps.length >= 8 || isSaving}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Plus size={18} />
          Add Step
        </button>
        <button
          onClick={() => {
            setIsReviewing(false);
            resetDecomposition();
          }}
          disabled={isSaving}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Regenerate
        </button>
        <button
          onClick={validateAndAccept}
          disabled={isSaving}
          className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isSaving ? 'Saving...' : 'Accept Steps'}
        </button>
      </div>

      {decompositionResult?.riskLevel === 'high' && (
        <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-xs text-amber-800">
            This goal has high complexity. Make sure the steps match your abilities and available time.
          </p>
        </div>
      )}
    </div>
  );
}
