import AsyncStorage from '@react-native-async-storage/async-storage';

import { bindAccountScopes } from '@/shared/auth/accountScope';
import { useSessionStore } from '@/shared/auth/sessionStore';

import { useStopsStore } from '../store/stopsStore';
import { useTripsStore } from '../store/tripsStore';
import { createFakeServer, type FakeServer } from './syncEngineTestKit';
import { RETRY_DELAYS_MS, syncNow } from './syncEngine';
import { useSyncQueueStore } from './syncQueueStore';
import { useSyncStatusStore } from './syncStatusStore';

let mockServer: FakeServer;

jest.mock('@/shared/auth/apiTarget', () => ({ apiTarget: { kind: 'http', baseUrl: 'http://server.test' } }));
jest.mock('@/shared/trips/selectTripsApi', () => ({
  selectTripsApi: () => new Proxy({}, { get: (_target, name) => (...args: unknown[]) => (mockServer as unknown as Record<string, (...rest: unknown[]) => unknown>)[name as string](...args) }),
}));
jest.mock('@/shared/auth/tokenStorage', () => ({ loadToken: jest.fn(async () => 'token') }));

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

const queue = () => useSyncQueueStore.getState().entries;
const status = () => useSyncStatusStore.getState();
const lastTrip = () => useTripsStore.getState().trips.at(-1)!;
const lastStop = () => useStopsStore.getState().stops.at(-1)!;

const addTripWithStop = () => {
  useTripsStore.getState().addTrip(tripInput);
  useStopsStore.getState().addStop(lastTrip().id, stopInput);
};

beforeEach(async () => {
  mockServer = createFakeServer();
  await AsyncStorage.clear();
  await bindAccountScopes('anna');
  useSessionStore.setState({ status: 'signedIn', user: { id: 'anna', name: 'Anna', email: 'a@b.pl' } });
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('sending', () => {
  it('sends a new trip before its stops, and empties the queue', async () => {
    useStopsStore.getState().addStop('x', stopInput);
    useStopsStore.getState().clear();
    addTripWithStop();

    await syncNow();

    expect(mockServer.calls.slice(0, 2)).toEqual([`putTrip ${lastTrip().id}`, `putStop ${lastStop().id}`]);
    expect(queue()).toEqual([]);
    expect(mockServer.trips.get(lastTrip().id)).toMatchObject({ title: 'Rome', deleted: false });
    expect(status()).toMatchObject({ phase: 'idle', rejected: 0 });
    expect(status().lastSyncedAt).not.toBeNull();
  });

  it('never sends the sample trips', async () => {
    useTripsStore.getState().updateTrip('sample-lisbon', tripInput);

    await syncNow();

    expect(mockServer.calls.filter((call) => call.startsWith('put'))).toEqual([]);
  });

  it('sends a deletion with the time it was made', async () => {
    addTripWithStop();
    await syncNow();

    useTripsStore.getState().deleteTrip(lastTrip().id);
    await syncNow();

    expect(mockServer.trips.get(mockServer.calls.find((c) => c.startsWith('putTrip'))!.split(' ')[1])).toMatchObject({ deleted: true });
    expect(queue()).toEqual([]);
  });

  it('counts a deletion of something the server does not have as done', async () => {
    useTripsStore.getState().addTrip(tripInput);
    useTripsStore.getState().deleteTrip(lastTrip().id);
    mockServer.failWith(null);

    await syncNow();

    expect(queue()).toEqual([]);
    expect(status().rejected).toBe(0);
  });

  it('takes the version of the server when it has a newer one', async () => {
    useTripsStore.getState().addTrip(tripInput);
    const id = lastTrip().id;
    mockServer.trips.set(id, { ...lastTrip(), title: 'Rome (other phone)', updatedAt: '2999-01-01T00:00:00.000Z', deleted: false });

    await syncNow();

    expect(lastTrip().title).toBe('Rome (other phone)');
    expect(queue()).toEqual([]);
  });
});

describe('when sending fails', () => {
  it('keeps the changes and says offline when there is no connection, then tries again later', async () => {
    jest.useFakeTimers({ advanceTimers: true });
    useTripsStore.getState().addTrip(tripInput);
    mockServer.failWith('network');

    await syncNow();

    expect(queue()).toHaveLength(1);
    expect(status().phase).toBe('offline');

    mockServer.failWith(null);
    await jest.advanceTimersByTimeAsync(RETRY_DELAYS_MS[0]);

    expect(queue()).toEqual([]);
    expect(status().phase).toBe('idle');
  });

  it.each(['rateLimited', 'unknown'] as const)('keeps the changes and retries after %s', async (code) => {
    jest.useFakeTimers({ advanceTimers: true });
    useTripsStore.getState().addTrip(tripInput);
    mockServer.failWith(code);

    await syncNow();

    expect(queue()).toHaveLength(1);
    expect(status().phase).toBe('retrying');
  });

  it.each(['validation', 'limitReached', 'notFound'] as const)(
    'drops a change the server refuses (%s), counts it and goes on with the rest',
    async (code) => {
      useTripsStore.getState().addTrip(tripInput);
      const refused = lastTrip().id;
      useTripsStore.getState().addTrip({ ...tripInput, title: 'Paris' });
      mockServer.failWith(code, `putTrip ${refused}`);

      await syncNow();

      expect(queue()).toEqual([]);
      expect(status().rejected).toBe(1);
      expect(mockServer.trips.get(lastTrip().id)).toMatchObject({ title: 'Paris' });
    },
  );

  it('asks the session to check itself, and keeps the changes, when the session is invalid', async () => {
    const restore = jest.fn(async () => {});
    useSessionStore.setState({ restore });
    useTripsStore.getState().addTrip(tripInput);
    mockServer.failWith('invalidSession');

    await syncNow();

    expect(restore).toHaveBeenCalledTimes(1);
    expect(queue()).toHaveLength(1);
  });
});

describe('receiving', () => {
  it('asks for everything the first time and for the changes since a little before the last time', async () => {
    await syncNow();
    const syncedAt = useSyncQueueStore.getState().syncedAt!;

    await syncNow();

    expect(mockServer.calls.filter((call) => call.startsWith('changesSince'))).toEqual([
      'changesSince start',
      `changesSince ${new Date(new Date(syncedAt).getTime() - 10_000).toISOString()}`,
    ]);
  });

  it('adds the trips and stops of the account made on another device', async () => {
    const other = '0b6b1f5e-7c1a-4a55-9d0e-3f1f2c4b8a10';
    mockServer.trips.set(other, { ...{ id: other, ...tripInput }, updatedAt: '2027-01-01T10:00:00.000Z', deleted: false });
    mockServer.stops.set('1b6b1f5e-7c1a-4a55-9d0e-3f1f2c4b8a10', {
      ...stopInput,
      id: '1b6b1f5e-7c1a-4a55-9d0e-3f1f2c4b8a10',
      tripId: other,
      updatedAt: '2027-01-01T10:00:00.000Z',
      deleted: false,
    });

    await syncNow();

    expect(useTripsStore.getState().trips.map((trip) => trip.id)).toContain(other);
    expect(useStopsStore.getState().stops.map((stop) => stop.tripId)).toContain(other);
  });
});

describe('running', () => {
  it('runs once at a time, and again for a change made meanwhile', async () => {
    useTripsStore.getState().addTrip(tripInput);

    const first = syncNow();
    const second = syncNow();
    useTripsStore.getState().addTrip({ ...tripInput, title: 'Paris' });
    await Promise.all([first, second]);
    await syncNow();

    expect(mockServer.calls.filter((call) => call.startsWith('putTrip'))).toHaveLength(2);
    expect(queue()).toEqual([]);
  });

  it('does not write anything into another account when the account changed while it was sending', async () => {
    useTripsStore.getState().addTrip(tripInput);
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const putTrip = mockServer.putTrip;
    mockServer.putTrip = async (...args) => {
      await gate;
      return putTrip(...args);
    };

    const running = syncNow();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    await bindAccountScopes('ben');
    release();
    await running;

    expect(queue()).toEqual([]);
    expect(useTripsStore.getState().trips.some((trip) => trip.title === 'Rome')).toBe(false);
    expect(mockServer.calls.some((call) => call.startsWith('changesSince'))).toBe(false);
  });

  it('does nothing when nobody is logged in', async () => {
    useSessionStore.setState({ status: 'signedOut', user: null });

    await syncNow();

    expect(mockServer.calls).toEqual([]);
  });
});

describe('two devices', () => {
  const swapDevice = async (userId: string) => {
    await bindAccountScopes(null);
    await AsyncStorage.removeItem(`trips.${userId}`);
    await AsyncStorage.removeItem(`stops.${userId}`);
    await AsyncStorage.removeItem(`sync.${userId}`);
    await bindAccountScopes(userId);
    useTripsStore.setState({ trips: [] });
    useStopsStore.setState({ stops: [] });
  };

  it('end up with the same trips after changes on each', async () => {
    addTripWithStop();
    const id = lastTrip().id;
    await syncNow();
    const phone = {
      trips: useTripsStore.getState().trips,
      stops: useStopsStore.getState().stops,
      syncedAt: useSyncQueueStore.getState().syncedAt,
    };

    await swapDevice('anna');
    await syncNow();
    expect(useTripsStore.getState().trips.map((trip) => trip.id)).toContain(id);

    useTripsStore.getState().updateTrip(id, { ...tripInput, title: 'Rome, edited on the tablet' });
    useStopsStore.getState().deleteStop(lastStop().id);
    await syncNow();

    useTripsStore.setState({ trips: phone.trips });
    useStopsStore.setState({ stops: phone.stops });
    useSyncQueueStore.setState({ syncedAt: phone.syncedAt, entries: [] });
    await syncNow();

    expect(useTripsStore.getState().trips.find((trip) => trip.id === id)?.title).toBe('Rome, edited on the tablet');
    expect(useStopsStore.getState().stops.filter((stop) => stop.tripId === id)).toEqual([]);
  });
});
