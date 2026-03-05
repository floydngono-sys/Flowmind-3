import { useState } from 'react';
import { X, Check, SkipForward } from 'lucide-react';

type Props = {
  sessionType: 'focus' | 'short_break' | 'long_break';
  onClose: () => void;
  onComplete: (outcome: 'completed' | 'interrupted', notes?: string, tag?: string) => void;
  onCancel?: () => void;
};

export function SessionReflectionModal({ sessionType, onClose, onComplete, onCancel }: Props) {
  const [outcome, setOutcome] = useState<'completed' | 'interrupted'>('completed');
  const [notes, setNotes] = useState('');
  const [tag, setTag] = useState('');

  const handleSubmit = () => {
    onComplete(outcome, notes || undefined, tag || undefined);
    onClose();
  };

  const handleCancel = () => {
    onCancel?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">Session Complete</h2>
          <button
            onClick={handleCancel}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              How did it go?
            </label>
            <div className="flex gap-3">
              <button
                onClick={() => setOutcome('completed')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium transition-colors ${
                  outcome === 'completed'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Check size={20} />
                Done
              </button>
              <button
                onClick={() => setOutcome('interrupted')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-lg font-medium transition-colors ${
                  outcome === 'interrupted'
                    ? 'bg-yellow-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <SkipForward size={20} />
                Interrupted
              </button>
            </div>
          </div>

          {sessionType === 'focus' && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tag this session (optional)
                </label>
                <input
                  type="text"
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="e.g., Work, Study, Admin"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Quick notes (optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="What did you accomplish?"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  rows={3}
                />
              </div>
            </>
          )}

          <div className="flex gap-3">
            <button
              onClick={handleCancel}
              className="flex-1 bg-gray-200 text-gray-900 py-3 px-6 rounded-lg font-medium hover:bg-gray-300 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              className="flex-1 bg-blue-600 text-white py-3 px-6 rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
