import AsyncStorage from '@react-native-async-storage/async-storage';

import { bindAccountScopes } from '@/shared/auth/accountScope';
import { flushStorage } from '@/test-utils/storeTestUtils';

import { useSyncQueueStore } from '../sync/syncQueueStore';
import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

const trip = {
  title: 'Rome',
  destination: 'Rome, Italy',
  notes: '',
  startDate: '2027-01-02',
  endDate: '2027-01-04',
};

const stop = {
  date: '2027-01-02',
  type: 'meal' as const,
  title: 'Dinner',
  startTime: '19:00',
  durationMin: 60,
  notes: '',
  url: '',
  coordinates: null,
};

const titles = () => useTripsStore.getState().trips.map((item) => item.title);
const saved = async (key: string) => {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
};

beforeEach(async () => {
  await AsyncStorage.clear();
  await bindAccountScopes(null);
});

describe('trips and stops per account', () => {
  it('start with the sample trips for an account that has nothing saved', async () => {
    await bindAccountScopes('anna');

    expect(useTripsStore.getState().trips.map((item) => item.id)).toEqual(['sample-lisbon', 'sample-tatra']);
    expect(useStopsStore.getState().stops.length).toBeGreaterThan(0);
  });

  it('keep the trips of two accounts apart, and give them back when the account returns', async () => {
    await bindAccountScopes('anna');
    useTripsStore.getState().addTrip(trip);
    await flushStorage();

    await bindAccountScopes('jan');
    expect(titles()).not.toContain('Rome');
    useTripsStore.getState().addTrip({ ...trip, title: 'Oslo' });
    await flushStorage();

    await bindAccountScopes('anna');
    expect(titles()).toContain('Rome');
    expect(titles()).not.toContain('Oslo');
    await bindAccountScopes('jan');
    expect(titles()).toContain('Oslo');
    expect(titles()).not.toContain('Rome');
  });

  it('keep the stops of two accounts apart as well', async () => {
    await bindAccountScopes('anna');
    useStopsStore.getState().addStop('sample-lisbon', { ...stop, title: 'Anna dinner' });
    await flushStorage();

    await bindAccountScopes('jan');

    expect(useStopsStore.getState().stops.map((item) => item.title)).not.toContain('Anna dinner');
  });

  it('save each account under its own name', async () => {
    await bindAccountScopes('anna');
    useTripsStore.getState().addTrip(trip);
    await flushStorage();

    expect((await saved('trips.anna')).state.trips.map((item: { title: string }) => item.title)).toContain('Rome');
    expect(await saved('trips.jan')).toBeNull();
  });

  it('empty the memory when nobody is logged in, and leave what is saved alone', async () => {
    await bindAccountScopes('anna');
    useTripsStore.getState().addTrip(trip);
    await flushStorage();

    await bindAccountScopes(null);
    await flushStorage();

    expect(useTripsStore.getState().trips).toEqual([]);
    expect(useStopsStore.getState().stops).toEqual([]);
    expect((await saved('trips.anna')).state.trips.map((item: { title: string }) => item.title)).toContain('Rome');

    await bindAccountScopes('anna');
    expect(titles()).toContain('Rome');
  });

  it('keep an empty list that the person made, instead of bringing the samples back', async () => {
    await bindAccountScopes('anna');
    useTripsStore.getState().clear();
    await flushStorage();

    await bindAccountScopes('jan');
    await bindAccountScopes('anna');

    expect(useTripsStore.getState().trips).toEqual([]);
  });

  describe('data saved before it was kept per account', () => {
    const legacyTrips = {
      state: {
        trips: [{ id: 'old-1', title: 'Old trip', destination: '', notes: '', startDate: '2027-01-02', endDate: '2027-01-03' }],
      },
      version: 1,
    };

    it('goes to the first account that logs in, once', async () => {
      await AsyncStorage.setItem('trips', JSON.stringify(legacyTrips));

      await bindAccountScopes('anna');
      expect(titles()).toEqual(['Old trip']);
      expect(await AsyncStorage.getItem('trips')).toBeNull();

      await bindAccountScopes('jan');
      expect(titles()).not.toContain('Old trip');
    });

    it('does not replace what an account already has saved', async () => {
      await bindAccountScopes('anna');
      useTripsStore.getState().addTrip(trip);
      await flushStorage();
      await AsyncStorage.setItem('trips', JSON.stringify(legacyTrips));

      await bindAccountScopes('anna');

      expect(titles()).toContain('Rome');
      expect(titles()).not.toContain('Old trip');
    });
  });
});

describe('unsent changes per account', () => {
  it('stay with their account, and come back when it logs in again', async () => {
    await bindAccountScopes('anna');
    useTripsStore.getState().addTrip(trip);
    await flushStorage();
    expect(useSyncQueueStore.getState().entries).toHaveLength(1);

    await bindAccountScopes('ben');
    expect(useSyncQueueStore.getState().entries).toEqual([]);

    await bindAccountScopes('anna');
    expect(useSyncQueueStore.getState().entries).toHaveLength(1);
    expect(await saved('sync.anna')).toMatchObject({ state: { entries: [{ op: 'save' }] } });
  });

  it('are not kept in memory when nobody is logged in', async () => {
    await bindAccountScopes('anna');
    useTripsStore.getState().addTrip(trip);

    await bindAccountScopes(null);

    expect(useSyncQueueStore.getState().entries).toEqual([]);
  });
});
