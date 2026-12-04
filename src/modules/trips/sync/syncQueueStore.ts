import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { scopeStoreToAccount } from '@/shared/store/accountScopedStore';
import { createSafeJsonStorage } from '@/shared/store/safeStorage';

import { dequeue, dropStops, enqueue, parseStoredQueue, type QueueEntry } from './queue';
import { isSyncableId } from './syncableId';

type SyncQueueState = {
  entries: QueueEntry[];
  recordSave: (kind: QueueEntry['kind'], id: string, at: string) => void;
  recordDelete: (kind: QueueEntry['kind'], id: string, at: string) => void;
  forgetStops: (stopIds: string[]) => void;
  markSent: (entry: QueueEntry) => void;
  clear: () => void;
};

export const useSyncQueueStore = create<SyncQueueState>()(
  persist(
    (set) => ({
      entries: [],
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
      clear: () => set({ entries: [] }),
    }),
    {
      name: 'sync',
      version: 1,
      storage: createSafeJsonStorage<Pick<SyncQueueState, 'entries'>>(),
      partialize: ({ entries }) => ({ entries }),
      merge: (persisted, current) => {
        const stored = parseStoredQueue((persisted as Partial<SyncQueueState> | undefined)?.entries);
        return { ...current, entries: stored ?? current.entries };
      },
    },
  ),
);

scopeStoreToAccount(useSyncQueueStore, {
  baseName: 'sync',
  initialState: () => ({ entries: [] }),
  emptyState: () => ({ entries: [] }),
});
