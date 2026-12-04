import { useSyncQueueStore } from '../sync/syncQueueStore';
import { useStopsStore } from './stopsStore';
import { useTripsStore } from './tripsStore';

export const clearTripData = (): void => {
  useTripsStore.getState().clear();
  useStopsStore.getState().clear();
  useSyncQueueStore.getState().clear();
  void useTripsStore.persist.clearStorage();
  void useStopsStore.persist.clearStorage();
  void useSyncQueueStore.persist.clearStorage();
};
