import type { RemoteStop, RemoteTrip } from '@/shared/trips/types';

import { stopSchema, type Stop } from '../schema/stopSchema';
import { tripSchema, type Trip } from '../schema/tripSchema';
import type { QueueEntry } from './queue';

type Versioned = { id: string; updatedAt: string };

const waitsForSending = (pending: QueueEntry[], kind: QueueEntry['kind'], remote: Versioned): boolean =>
  pending.some((entry) => entry.kind === kind && entry.id === remote.id && entry.at >= remote.updatedAt);

const mergeRecords = <Local extends Versioned, Remote extends Versioned & { deleted: boolean }>(
  local: Local[],
  remote: Remote[],
  skip: (remote: Remote) => boolean,
  parse: (remote: Remote) => Local | null,
): { records: Local[]; removed: string[] } => {
  let records = local;
  const removed: string[] = [];
  for (const incoming of remote) {
    const current = records.find((record) => record.id === incoming.id);
    if (skip(incoming) || (current !== undefined && current.updatedAt > incoming.updatedAt)) {
      continue;
    }
    if (incoming.deleted) {
      records = records.filter((record) => record.id !== incoming.id);
      removed.push(incoming.id);
      continue;
    }
    const parsed = parse(incoming);
    if (parsed === null) {
      continue;
    }
    records =
      current === undefined
        ? [...records, parsed]
        : records.map((record) => (record.id === incoming.id ? parsed : record));
  }
  return { records, removed };
};

const toTrip = ({ deleted: _deleted, ...fields }: RemoteTrip): Trip | null => {
  const result = tripSchema.safeParse(fields);
  return result.success ? result.data : null;
};

const toStop = ({ deleted: _deleted, ...fields }: RemoteStop): Stop | null => {
  const result = stopSchema.safeParse(fields);
  return result.success ? result.data : null;
};

export type MergeResult = {
  trips: Trip[];
  stops: Stop[];
  droppedStopIds: string[];
};

export const mergeRemote = (
  local: { trips: Trip[]; stops: Stop[] },
  remote: { trips: RemoteTrip[]; stops: RemoteStop[] },
  pending: QueueEntry[],
): MergeResult => {
  const trips = mergeRecords(local.trips, remote.trips, (item) => waitsForSending(pending, 'trip', item), toTrip);
  const stops = mergeRecords(local.stops, remote.stops, (item) => waitsForSending(pending, 'stop', item), toStop);
  const ofRemovedTrips = stops.records.filter((stop) => trips.removed.includes(stop.tripId));
  return {
    trips: trips.records,
    stops: stops.records.filter((stop) => !trips.removed.includes(stop.tripId)),
    droppedStopIds: [...stops.removed, ...ofRemovedTrips.map((stop) => stop.id)],
  };
};
