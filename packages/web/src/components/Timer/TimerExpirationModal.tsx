import { useState } from 'react';
import { X, Plus, CheckCircle } from 'lucide-react';

type Props = {
  taskTitle: string;
  onAddTime: (minutes: number) => Promise<void>;
  onComplete: () => Promise<void>;
  isLoading?: boolean;
};

export function TimerExpirationModal({
  taskTitle,
  onAddTime,
  onComplete,
  isLoading = false,
}: Props) {
  const [view, setView] = useState<'main' | 'addTime'>('main');
  const [timeInput, setTimeInput] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddTimeClick = () => {
    setView('addTime');
    setTimeInput('');
    setError('');
  };

  const handleAddTimeSubmit = async () => {
    const minutes = parseInt(timeInput, 10);

    if (!timeInput || isNaN(minutes) || minutes <= 0) {
      setError('Please enter a valid number of minutes');
      return;
    }

    setIsSubmitting(true);
    try {
      await onAddTime(minutes);
      setView('main');
      setTimeInput('');
      setError('');
    } catch (err) {
      setError('Failed to add time. Please try again.');
      console.error('Error adding time:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDone = async () => {
    setIsSubmitting(true);
    try {
      await onComplete();
    } catch (err) {
      setError('Failed to mark as complete. Please try again.');
      console.error('Error completing task:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">Time's Up!</h2>
        </div>

        <div className="p-6 space-y-4">
          <div className="text-center">
            <p className="text-gray-700 font-medium mb-2">Current task:</p>
            <p className="text-gray-900 font-semibold">{taskTitle}</p>
          </div>

          {view === 'main' ? (
            <div className="space-y-3">
              <button
                onClick={handleAddTimeClick}
                disabled={isLoading || isSubmitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                <Plus size={18} />
                Add More Time
              </button>
              <button
                onClick={handleDone}
                disabled={isLoading || isSubmitting}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                <CheckCircle size={18} />
                Mark as Done
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  How many more minutes?
                </label>
                <input
                  type="number"
                  value={timeInput}
                  onChange={(e) => {
                    setTimeInput(e.target.value);
                    setError('');
                  }}
                  placeholder="Enter minutes"
                  min="1"
                  disabled={isSubmitting}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
                  autoFocus
                />
                {error && <p className="text-red-600 text-sm mt-2">{error}</p>}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setView('main')}
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg font-medium hover:bg-gray-50 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
                >
                  Back
                </button>
                <button
                  onClick={handleAddTimeSubmit}
                  disabled={isSubmitting || !timeInput}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Adding...' : 'Confirm'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
