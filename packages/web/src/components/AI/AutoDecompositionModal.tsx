import { X } from 'lucide-react';
import { AutoDecompositionFlow } from './AutoDecompositionFlow';

interface AutoDecompositionModalProps {
  isOpen: boolean;
  goalId: string;
  goal: string;
  deadline?: Date;
  onComplete?: () => void;
  onClose?: () => void;
}

export function AutoDecompositionModal({
  isOpen,
  goalId,
  goal,
  deadline,
  onComplete,
  onClose,
}: AutoDecompositionModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 flex items-center justify-between p-6 border-b border-gray-200 bg-white">
          <h2 className="text-xl font-bold text-gray-900">Decomposing Your Goal</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6">
          <AutoDecompositionFlow
            goal={goal}
            goalId={goalId}
            deadline={deadline}
            onComplete={() => {
              onComplete?.();
              onClose?.();
            }}
          />
        </div>
      </div>
    </div>
  );
}
