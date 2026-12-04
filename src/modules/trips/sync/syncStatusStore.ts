import { create } from 'zustand';

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'retrying';

type SyncStatusState = {
  phase: SyncPhase;
  lastSyncedAt: string | null;
  rejected: number;
};

export const initialSyncStatus: SyncStatusState = { phase: 'idle', lastSyncedAt: null, rejected: 0 };

export const useSyncStatusStore = create<SyncStatusState>()(() => initialSyncStatus);
