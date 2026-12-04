import { registerAccountScope } from '@/shared/auth/accountScope';
import { apiTarget } from '@/shared/auth/apiTarget';
import { useSessionStore } from '@/shared/auth/sessionStore';
import { loadToken } from '@/shared/auth/tokenStorage';
import { selectTripsApi } from '@/shared/trips/selectTripsApi';
import { TripsApiError, type TripsApi } from '@/shared/trips/types';

import { applyRemote } from './applyRemote';
import { pushQueue, type PushResult } from './pushQueue';
import { initialSyncStatus, useSyncStatusStore, type SyncPhase } from './syncStatusStore';
import { useSyncQueueStore } from './syncQueueStore';

export const RETRY_DELAYS_MS = [5_000, 15_000, 60_000, 300_000];
export const PULL_OVERLAP_MS = 10_000;

let running = false;
let again = false;
let generation = 0;
let attempt = 0;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

const api: TripsApi | null = selectTripsApi(apiTarget);

export const isSyncAvailable = (): boolean => api !== null;

const cancelRetry = () => {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
};

const scheduleRetry = () => {
  cancelRetry();
  const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
  attempt += 1;
  retryTimer = setTimeout(() => void syncNow(), delay);
};

const setPhase = (phase: SyncPhase, rejected = 0) =>
  useSyncStatusStore.setState((state) => ({ phase, rejected: state.rejected + rejected }));

const since = (syncedAt: string | null): string | null =>
  syncedAt === null ? null : new Date(new Date(syncedAt).getTime() - PULL_OVERLAP_MS).toISOString();

const pull = async (token: string, isCurrent: () => boolean): Promise<PushResult['kind'] | 'done'> => {
  try {
    const changes = await api!.changesSince(token, since(useSyncQueueStore.getState().syncedAt));
    if (!isCurrent()) {
      return 'retry';
    }
    applyRemote(changes);
    useSyncQueueStore.getState().setSyncedAt(changes.syncedAt);
    return 'done';
  } catch (error) {
    const code = error instanceof TripsApiError ? error.code : 'unknown';
    return code === 'network' ? 'offline' : code === 'invalidSession' ? 'invalidSession' : 'retry';
  }
};

const pass = async (token: string, isCurrent: () => boolean): Promise<PushResult['kind']> => {
  const pushed = await pushQueue(api!, token, isCurrent);
  if (pushed.rejected > 0) {
    setPhase('syncing', pushed.rejected);
  }
  return pushed.kind === 'done' ? pull(token, isCurrent) : pushed.kind;
};

const run = async (token: string): Promise<void> => {
  cancelRetry();
  const startedIn = generation;
  const isCurrent = () => generation === startedIn;
  setPhase('syncing');
  let outcome: PushResult['kind'];
  do {
    again = false;
    outcome = await pass(token, isCurrent);
  } while (again && outcome === 'done' && isCurrent());
  if (!isCurrent()) {
    return;
  }
  if (outcome === 'done') {
    attempt = 0;
    useSyncStatusStore.setState({ phase: 'idle', lastSyncedAt: new Date().toISOString() });
  } else if (outcome === 'invalidSession') {
    setPhase('idle');
    void useSessionStore.getState().restore();
  } else {
    setPhase(outcome === 'offline' ? 'offline' : 'retrying');
    scheduleRetry();
  }
};

export const syncNow = async (): Promise<void> => {
  if (api === null) {
    return;
  }
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    const token = await loadToken();
    if (token !== null && useSessionStore.getState().status === 'signedIn') {
      await run(token);
    }
  } finally {
    running = false;
  }
  if (again) {
    again = false;
    void syncNow();
  }
};

registerAccountScope(async () => {
  generation += 1;
  attempt = 0;
  again = false;
  cancelRetry();
  useSyncStatusStore.setState(initialSyncStatus);
});
