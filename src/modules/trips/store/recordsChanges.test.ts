import { isSyncableId } from '../sync/syncableId';
import { useSyncQueueStore } from '../sync/syncQueueStore';
import { clearTripData } from './clearTripData';
import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

const tripInput = { title: 'Rome', destination: 'Rome', notes: '', startDate: '2027-01-02', endDate: '2027-01-04' };
const stopInput = {
  date: '2027-01-02',
  type: 'meal' as const,
  title: 'Lunch',
  startTime: '12:00',
  durationMin: 60,
  notes: '',
  url: '',
  coordinates: null,
};

const entries = () => useSyncQueueStore.getState().entries;
const addTrip = () => {
  useTripsStore.getState().addTrip(tripInput);
  return useTripsStore.getState().trips.at(-1)!;
};
const addStop = (tripId: string) => {
  useStopsStore.getState().addStop(tripId, stopInput);
  return useStopsStore.getState().stops.at(-1)!;
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2027-01-01T10:00:00.000Z') });
  clearTripData();
  useTripsStore.getState().resetToSamples();
  useStopsStore.getState().resetToSamples();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('saving', () => {
  it('stamps a new trip with the time and queues it', () => {
    const trip = addTrip();

    expect(trip.updatedAt).toBe('2027-01-01T10:00:00.000Z');
    expect(entries()).toEqual([{ kind: 'trip', id: trip.id, op: 'save', at: trip.updatedAt }]);
  });

  it('stamps an edited trip with the new time and queues it once', () => {
    const trip = addTrip();
    jest.setSystemTime(new Date('2027-01-01T10:30:00.000Z'));

    useTripsStore.getState().updateTrip(trip.id, { ...tripInput, title: 'Rome 2' });

    expect(useTripsStore.getState().trips.at(-1)).toMatchObject({ title: 'Rome 2', updatedAt: '2027-01-01T10:30:00.000Z' });
    expect(entries()).toEqual([{ kind: 'trip', id: trip.id, op: 'save', at: '2027-01-01T10:30:00.000Z' }]);
  });

  it('stamps and queues new and edited stops', () => {
    const stop = addStop(addTrip().id);
    jest.setSystemTime(new Date('2027-01-01T10:30:00.000Z'));
    useStopsStore.getState().updateStop(stop.id, { ...stopInput, title: 'Dinner' });

    expect(useStopsStore.getState().stops.at(-1)).toMatchObject({ title: 'Dinner', updatedAt: '2027-01-01T10:30:00.000Z' });
    expect(entries().filter((entry) => entry.kind === 'stop')).toEqual([
      { kind: 'stop', id: stop.id, op: 'save', at: '2027-01-01T10:30:00.000Z' },
    ]);
  });
});

describe('deleting', () => {
  it('queues the deletion of a stop in place of its save', () => {
    const stop = addStop(addTrip().id);

    useStopsStore.getState().deleteStop(stop.id);

    expect(entries().filter((entry) => entry.kind === 'stop')).toEqual([
      { kind: 'stop', id: stop.id, op: 'delete', at: '2027-01-01T10:00:00.000Z' },
    ]);
  });

  it('queues only the trip when it is deleted, and forgets the changes of its stops', () => {
    const trip = addTrip();
    const stop = addStop(trip.id);

    useTripsStore.getState().deleteTrip(trip.id);

    expect(useStopsStore.getState().stops.some((item) => item.id === stop.id)).toBe(false);
    expect(entries()).toEqual([{ kind: 'trip', id: trip.id, op: 'delete', at: '2027-01-01T10:00:00.000Z' }]);
  });
});

describe('sample data', () => {
  it('is never queued', () => {
    useTripsStore.getState().updateTrip('sample-lisbon', tripInput);
    useStopsStore.getState().updateStop('sample-stop-1', stopInput);
    useStopsStore.getState().deleteStop('sample-stop-2');
    useTripsStore.getState().deleteTrip('sample-tatra');

    expect(entries()).toEqual([]);
  });
});

describe('clearTripData', () => {
  it('forgets the queued changes as well', () => {
    addTrip();

    clearTripData();

    expect(entries()).toEqual([]);
  });
});

describe('isSyncableId', () => {
  it.each([
    ['0b6b1f5e-7c1a-4a55-9d0e-3f1f2c4b8a10', true],
    ['sample-lisbon', false],
    ['lisbon', false],
  ])('%s -> %s', (id, expected) => {
    expect(isSyncableId(id)).toBe(expected);
  });
});
