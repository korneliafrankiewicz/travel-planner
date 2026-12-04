import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { scopeStoreToAccount } from '@/shared/store/accountScopedStore';
import { createSafeJsonStorage } from '@/shared/store/safeStorage';

import { dequeue, dropStops, enqueue, parseStoredQueue, type QueueEntry } from './queue';
import { isSyncableId } from './syncableId';

type SyncQueueState = {
  entries: QueueEntry[];
  syncedAt: string | null;
  recordSave: (kind: QueueEntry['kind'], id: string, at: string) => void;
  recordDelete: (kind: QueueEntry['kind'], id: string, at: string) => void;
  forgetStops: (stopIds: string[]) => void;
  markSent: (entry: QueueEntry) => void;
  setSyncedAt: (syncedAt: string) => void;
  clear: () => void;
};

export const useSyncQueueStore = create<SyncQueueState>()(
  persist(
    (set) => ({
      entries: [],
      syncedAt: null,
      recordSave: (kind, id, at) => {
        if (isSyncableId(id)) {
          set((state) => ({ entries: enqueue(state.entries, { kind, id, op: 'save', at }) }));
        }
      },
      recordDelete: (kind, id, at) => {
        if (isSyncableId(id)) {
          set((state) => ({ entries: enqueue(state.entries, { kind, id, op: 'delete', at }) }));
        }
      },
      forgetStops: (stopIds) => set((state) => ({ entries: dropStops(state.entries, stopIds) })),
      markSent: (entry) => set((state) => ({ entries: dequeue(state.entries, entry) })),
      setSyncedAt: (syncedAt) => set({ syncedAt }),
      clear: () => set({ entries: [], syncedAt: null }),
    }),
    {
      name: 'sync',
      version: 1,
      storage: createSafeJsonStorage<Pick<SyncQueueState, 'entries' | 'syncedAt'>>(),
      partialize: ({ entries, syncedAt }) => ({ entries, syncedAt }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<SyncQueueState> | undefined;
        const stored = parseStoredQueue(saved?.entries);
        return {
          ...current,
          entries: stored ?? current.entries,
          syncedAt: typeof saved?.syncedAt === 'string' ? saved.syncedAt : null,
        };
      },
    },
  ),
);

scopeStoreToAccount(useSyncQueueStore, {
  baseName: 'sync',
  initialState: () => ({ entries: [], syncedAt: null }),
  emptyState: () => ({ entries: [], syncedAt: null }),
});
