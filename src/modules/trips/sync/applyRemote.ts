import type { RemoteStop, RemoteTrip } from '@/shared/trips/types';

import { useStopsStore } from '../store/stopsStore';
import { useTripsStore } from '../store/tripsStore';
import { mergeRemote } from './mergeRemote';
import { useSyncQueueStore } from './syncQueueStore';

export const applyRemote = (remote: { trips: RemoteTrip[]; stops: RemoteStop[] }): void => {
  const queue = useSyncQueueStore.getState();
  const merged = mergeRemote(
    { trips: useTripsStore.getState().trips, stops: useStopsStore.getState().stops },
    remote,
    queue.entries,
  );
  useTripsStore.setState({ trips: merged.trips });
  useStopsStore.setState({ stops: merged.stops });
  queue.forgetStops(merged.droppedStopIds);
};
