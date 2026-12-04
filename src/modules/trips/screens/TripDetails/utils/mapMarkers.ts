import { getRegionForCoordinates, type MapRegion } from '@/shared/maps/region';

import type { Coordinates, Stop } from '../../../schema/stopSchema';
import { getTripDays, type DateRange } from '../../../utils/tripDates';

export type StopMarker = {
  stopId: string;
  title: string;
  coordinates: Coordinates;
  dayNumber: number | null;
  startTime: string;
};

export const getStopMarkers = (trip: DateRange, stops: Stop[]): StopMarker[] => {
  const tripDays = getTripDays(trip);
  return [...stops]
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
    .flatMap((stop) =>
      stop.coordinates === null
        ? []
        : [
            {
              stopId: stop.id,
              title: stop.title,
              coordinates: stop.coordinates,
              dayNumber: tripDays.includes(stop.date) ? tripDays.indexOf(stop.date) + 1 : null,
              startTime: stop.startTime,
            },
          ],
    );
};

export const getMapRegion = (markers: StopMarker[]): MapRegion | null =>
  getRegionForCoordinates(markers.map((marker) => marker.coordinates));
