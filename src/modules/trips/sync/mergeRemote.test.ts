import type { RemoteStop, RemoteTrip } from '@/shared/trips/types';

import type { Stop } from '../schema/stopSchema';
import type { Trip } from '../schema/tripSchema';
import type { QueueEntry } from './queue';
import { mergeRemote } from './mergeRemote';

const T1 = '2027-01-01T10:00:00.000Z';
const T2 = '2027-01-01T11:00:00.000Z';
const T3 = '2027-01-01T12:00:00.000Z';

const trip = (id: string, updatedAt = T2, title = id): Trip => ({
  id,
  title,
  destination: '',
  notes: '',
  startDate: '2027-02-01',
  endDate: '2027-02-03',
  updatedAt,
});
const remoteTrip = (id: string, updatedAt = T2, title = id, deleted = false): RemoteTrip => ({
  ...trip(id, updatedAt, title),
  deleted,
});
const stop = (id: string, tripId: string, updatedAt = T2): Stop => ({
  id,
  tripId,
  date: '2027-02-01',
  type: 'meal',
  title: id,
  startTime: '12:00',
  durationMin: 60,
  notes: '',
  url: '',
  coordinates: null,
  updatedAt,
});
const remoteStop = (id: string, tripId: string, updatedAt = T2, deleted = false): RemoteStop => ({
  ...stop(id, tripId, updatedAt),
  deleted,
});
const none: QueueEntry[] = [];

const merge = (
  local: { trips: Trip[]; stops: Stop[] },
  remote: { trips: RemoteTrip[]; stops: RemoteStop[] },
  pending = none,
) => mergeRemote(local, remote, pending);

describe('trips from the server', () => {
  it('adds a trip that is not on the device', () => {
    const result = merge({ trips: [], stops: [] }, { trips: [remoteTrip('a')], stops: [] });

    expect(result.trips).toEqual([trip('a')]);
  });

  it('replaces a trip with a version that is not older', () => {
    const local = { trips: [trip('a', T1, 'old')], stops: [] };

    expect(merge(local, { trips: [remoteTrip('a', T2, 'new')], stops: [] }).trips[0].title).toBe('new');
    expect(merge({ trips: [trip('a', T2, 'same time')], stops: [] }, { trips: [remoteTrip('a', T2, 'new')], stops: [] }).trips[0].title).toBe('new');
  });

  it('keeps a trip that is newer on the device', () => {
    const local = { trips: [trip('a', T3, 'mine')], stops: [] };

    expect(merge(local, { trips: [remoteTrip('a', T2, 'theirs')], stops: [] }).trips[0].title).toBe('mine');
  });

  it('leaves a trip alone when a change of it waits to be sent and is not older', () => {
    const local = { trips: [trip('a', T3, 'mine')], stops: [] };
    const pending: QueueEntry[] = [{ kind: 'trip', id: 'a', op: 'save', at: T3 }];

    expect(merge(local, { trips: [remoteTrip('a', T3, 'theirs')], stops: [] }, pending).trips[0].title).toBe('mine');
  });

  it('does not bring back a trip whose deletion waits to be sent', () => {
    const pending: QueueEntry[] = [{ kind: 'trip', id: 'a', op: 'delete', at: T3 }];

    expect(merge({ trips: [], stops: [] }, { trips: [remoteTrip('a', T2)], stops: [] }, pending).trips).toEqual([]);
  });

  it('removes a deleted trip with its stops, and forgets the stops', () => {
    const local = { trips: [trip('a', T1), trip('b', T1)], stops: [stop('s1', 'a', T1), stop('s2', 'b', T1)] };

    const result = merge(local, { trips: [remoteTrip('a', T2, 'a', true)], stops: [] });

    expect(result.trips.map((item) => item.id)).toEqual(['b']);
    expect(result.stops.map((item) => item.id)).toEqual(['s2']);
    expect(result.droppedStopIds).toEqual(['s1']);
  });

  it('keeps a trip that was changed after it was deleted elsewhere', () => {
    const local = { trips: [trip('a', T3)], stops: [] };

    expect(merge(local, { trips: [remoteTrip('a', T2, 'a', true)], stops: [] }).trips).toHaveLength(1);
  });

  it('skips a trip the app cannot read', () => {
    const broken = { ...remoteTrip('a'), startDate: 'tomorrow' };

    expect(merge({ trips: [], stops: [] }, { trips: [broken], stops: [] }).trips).toEqual([]);
  });
});

describe('stops from the server', () => {
  it('adds, replaces and removes stops by the same rules', () => {
    const local = { trips: [trip('a')], stops: [stop('s1', 'a', T1), stop('s2', 'a', T1)] };

    const result = merge(local, {
      trips: [],
      stops: [remoteStop('s1', 'a', T2), remoteStop('s2', 'a', T2, true), remoteStop('s3', 'a', T2)],
    });

    expect(result.stops.map((item) => [item.id, item.updatedAt])).toEqual([
      ['s1', T2],
      ['s3', T2],
    ]);
    expect(result.droppedStopIds).toEqual(['s2']);
  });

  it('leaves a stop alone when a change of it waits to be sent', () => {
    const local = { trips: [trip('a')], stops: [{ ...stop('s1', 'a', T3), title: 'mine' }] };
    const pending: QueueEntry[] = [{ kind: 'stop', id: 's1', op: 'save', at: T3 }];

    expect(merge(local, { trips: [], stops: [remoteStop('s1', 'a', T2)] }, pending).stops[0].title).toBe('mine');
  });
});
