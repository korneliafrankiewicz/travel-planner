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

  it('is saved as empty lists, which are not replaced by the samples at the next start', async () => {
    clearTripData();
    await flushStorage();

    expect(JSON.parse((await AsyncStorage.getItem('trips'))!).state.trips).toEqual([]);
    expect(JSON.parse((await AsyncStorage.getItem('stops'))!).state.stops).toEqual([]);
  });
});
