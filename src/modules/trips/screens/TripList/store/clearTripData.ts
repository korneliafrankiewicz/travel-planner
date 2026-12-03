import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

// Removes every trip and stop saved on this device, and leaves the lists empty (the sample
// trips do not come back). Trips and stops go together, so no stop is left without its trip.
// Used when the person deletes their account and data.
export const clearTripData = (): void => {
  useTripsStore.getState().clear();
  useStopsStore.getState().clear();
};
