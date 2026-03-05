import { Cloud, CloudOff, RefreshCw, AlertCircle } from 'lucide-react';
import { useSync } from '../../contexts/SyncContext';
import { useState } from 'react';

export function SyncIndicator() {
  const { isOnline, isSyncing, lastSyncedAt, pendingChanges, triggerSync } = useSync();
  const [showTooltip, setShowTooltip] = useState(false);

  const formatTime = (date: Date | null) => {
    if (!date) return 'Never';

    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (seconds < 60) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;

    return date.toLocaleDateString();
  };

  return (
    <div className="relative">
      <button
        onClick={() => triggerSync()}
        disabled={isSyncing || !isOnline}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${
          isOnline
            ? 'text-green-600 hover:bg-green-50'
            : 'text-gray-400 cursor-not-allowed'
        }`}
      >
        {isSyncing ? (
          <RefreshCw size={18} className="animate-spin" />
        ) : isOnline ? (
          <Cloud size={18} />
        ) : (
          <CloudOff size={18} />
        )}

        {pendingChanges > 0 && (
          <span className="flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-red-500 rounded-full">
            {pendingChanges > 9 ? '9+' : pendingChanges}
          </span>
        )}

        <span className="text-sm font-medium hidden sm:inline">
          {isSyncing ? 'Syncing...' : isOnline ? 'Synced' : 'Offline'}
        </span>
      </button>

      {showTooltip && (
        <div className="absolute right-0 mt-2 w-48 p-3 bg-gray-900 text-white text-xs rounded-lg shadow-lg z-50">
          <p className="font-semibold mb-1">Sync Status</p>
          <p>Connection: {isOnline ? 'Online' : 'Offline'}</p>
          <p>Status: {isSyncing ? 'Syncing...' : lastSyncedAt ? `Synced ${formatTime(lastSyncedAt)}` : 'Never synced'}</p>
          {pendingChanges > 0 && <p className="text-yellow-300 mt-1">{pendingChanges} pending changes</p>}
        </div>
      )}
    </div>
  );
}
