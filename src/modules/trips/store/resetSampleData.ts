import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

export const resetSampleData = (): void => {
  useTripsStore.getState().resetToSamples();
  useStopsStore.getState().resetToSamples();
};
