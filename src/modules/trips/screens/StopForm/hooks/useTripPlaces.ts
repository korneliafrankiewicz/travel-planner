import type { Coordinates } from '../../../schema/stopSchema';
import { useStopsStore } from '../../../store/stopsStore';

export const useTripPlaces = (tripId: string, excludeStopId: string | null = null): Coordinates[] => {
  const stops = useStopsStore((state) => state.stops);
  return stops.flatMap((stop) =>
    stop.tripId === tripId && stop.id !== excludeStopId && stop.coordinates !== null
      ? [stop.coordinates]
      : [],
  );
};
