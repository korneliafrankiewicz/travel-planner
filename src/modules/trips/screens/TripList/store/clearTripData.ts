import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

// Removes every trip and stop of the account that is logged in, from memory and from storage, so
// nothing is left on the device. Trips and stops go together, so no stop is left without its trip.
// Used when the person deletes their account and data.
export const clearTripData = (): void => {
  useTripsStore.getState().clear();
  useStopsStore.getState().clear();
  void useTripsStore.persist.clearStorage();
  void useStopsStore.persist.clearStorage();
};
