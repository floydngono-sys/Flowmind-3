import { useServiceWorkerUpdate } from '../hooks/useServiceWorkerUpdate';
import { RefreshCw, X } from 'lucide-react';
import { useState } from 'react';

export function UpdateNotification() {
  const { isUpdateAvailable, updateServiceWorker } = useServiceWorkerUpdate();
  const [dismissed, setDismissed] = useState(false);

  if (!isUpdateAvailable || dismissed) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-blue-600 text-white rounded-lg shadow-lg p-4 flex items-start gap-3 z-50 animate-in slide-in-from-bottom-2">
      <RefreshCw size={20} className="flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="font-medium">Update available</p>
        <p className="text-sm text-blue-100 mt-0.5">A new version of FlowMind is ready to use.</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          onClick={updateServiceWorker}
          className="px-3 py-1.5 bg-white text-blue-600 font-medium rounded text-sm hover:bg-blue-50 transition-colors"
        >
          Update
        </button>
        <button
          onClick={() => setDismissed(true)}
          className="p-1 hover:bg-blue-500 rounded transition-colors"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
