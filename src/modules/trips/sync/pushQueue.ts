import {
  TripsApiError,
  type RemoteStop,
  type RemoteTrip,
  type TripsApi,
} from '@/shared/trips/types';

import { useStopsStore } from '../store/stopsStore';
import { useTripsStore } from '../store/tripsStore';
import { applyRemote } from './applyRemote';
import type { QueueEntry } from './queue';
import { useSyncQueueStore } from './syncQueueStore';

export type PushResult =
  | { kind: 'done'; rejected: number }
  | { kind: 'offline' | 'retry' | 'invalidSession'; rejected: number };

const RANK = { 'trip:save': 0, 'stop:save': 1, 'stop:delete': 2, 'trip:delete': 3 } as const;

export const inSendingOrder = (entries: QueueEntry[]): QueueEntry[] =>
  [...entries].sort((a, b) => RANK[`${a.kind}:${a.op}`] - RANK[`${b.kind}:${b.op}`]);

const send = async (
  api: TripsApi,
  token: string,
  entry: QueueEntry,
): Promise<{ trips: RemoteTrip[]; stops: RemoteStop[] } | null> => {
  if (entry.kind === 'trip' && entry.op === 'delete') {
    return { trips: [await api.deleteTrip(token, entry.id, entry.at)], stops: [] };
  }
  if (entry.kind === 'stop' && entry.op === 'delete') {
    return { trips: [], stops: [await api.deleteStop(token, entry.id, entry.at)] };
  }
  if (entry.kind === 'trip') {
    const trip = useTripsStore.getState().trips.find((item) => item.id === entry.id);
    if (trip === undefined) {
      return null;
    }
    const { id, ...payload } = trip;
    return { trips: [await api.putTrip(token, id, payload)], stops: [] };
  }
  const stop = useStopsStore.getState().stops.find((item) => item.id === entry.id);
  if (stop === undefined) {
    return null;
  }
  const { id, ...payload } = stop;
  return { trips: [], stops: [await api.putStop(token, id, payload)] };
};

const GIVE_UP = ['validation', 'notFound', 'limitReached'];

export const pushQueue = async (
  api: TripsApi,
  token: string,
  isCurrent: () => boolean,
): Promise<PushResult> => {
  let rejected = 0;
  for (const entry of inSendingOrder(useSyncQueueStore.getState().entries)) {
    if (!isCurrent()) {
      return { kind: 'retry', rejected };
    }
    try {
      const answer = await send(api, token, entry);
      if (!isCurrent()) {
        return { kind: 'retry', rejected };
      }
      if (answer !== null && entry.op === 'save') {
        applyRemote(answer);
      }
    } catch (error) {
      const code = error instanceof TripsApiError ? error.code : 'unknown';
      if (!isCurrent()) {
        return { kind: 'retry', rejected };
      }
      if (code === 'notFound' && entry.op === 'delete') {
        useSyncQueueStore.getState().markSent(entry);
        continue;
      }
      if (GIVE_UP.includes(code)) {
        useSyncQueueStore.getState().markSent(entry);
        rejected += 1;
        continue;
      }
      return { kind: code === 'network' ? 'offline' : code === 'invalidSession' ? 'invalidSession' : 'retry', rejected };
    }
    useSyncQueueStore.getState().markSent(entry);
  }
  return { kind: 'done', rejected };
};
