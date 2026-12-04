import AsyncStorage from '@react-native-async-storage/async-storage';

import { flushStorage } from '@/test-utils/storeTestUtils';

import { clearTripData } from './clearTripData';
import { resetSampleData } from './resetSampleData';
import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

beforeEach(() => {
  resetSampleData();
});

describe('clearTripData', () => {
  it('removes every trip and every stop', () => {
    clearTripData();

    expect(useTripsStore.getState().trips).toEqual([]);
    expect(useStopsStore.getState().stops).toEqual([]);
  });

  it('removes what is saved, so nothing is left on the device', async () => {
    useTripsStore.persist.setOptions({ name: 'trips.u1' });
    useStopsStore.persist.setOptions({ name: 'stops.u1' });
    resetSampleData();
    await flushStorage();
    expect(await AsyncStorage.getItem('trips.u1')).not.toBeNull();
    expect(await AsyncStorage.getItem('stops.u1')).not.toBeNull();

    clearTripData();
    await flushStorage();

    expect(await AsyncStorage.getItem('trips.u1')).toBeNull();
    expect(await AsyncStorage.getItem('stops.u1')).toBeNull();
  });
});
