import React, { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import {
  flushOfflineQueue,
  OfflineSyncState,
  subscribeOfflineState,
} from '../services/offlineSyncService';

export const OfflineIndicator: React.FC = () => {
  const [state, setState] = useState<OfflineSyncState>({
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    pendingCount: 0,
    syncing: false,
    lastSyncedAt: null,
  });

  useEffect(() => {
    return subscribeOfflineState(setState);
  }, []);

  if (state.online && state.pendingCount === 0 && !state.syncing) {
    return null;
  }

  return (
    <div className="no-print fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow-lg bg-amber-600/95 backdrop-blur-xs">
      {state.syncing ? (
        <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
      ) : (
        <CloudOff className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>
        {!state.online
          ? state.pendingCount > 0
            ? `Offline · ${state.pendingCount} saved locally`
            : 'Offline Mode — Saved locally'
          : state.syncing
            ? `Syncing ${state.pendingCount} item(s)...`
            : `${state.pendingCount} pending sync`}
      </span>
      {state.online && state.pendingCount > 0 && !state.syncing && (
        <button
          type="button"
          onClick={() => void flushOfflineQueue({ force: true })}
          className="ml-1 px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-[11px] font-bold"
        >
          Sync
        </button>
      )}
    </div>
  );
};
