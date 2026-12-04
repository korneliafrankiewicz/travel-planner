import type { Stop } from '../../../schema/stopSchema';
import { timeToMinutes } from '@/shared/utils/time';
import { getStopEndMinutes } from '../../../utils/stopTime';
import { getTripDays, type DateRange } from '../../../utils/tripDates';

export const compareStops = (a: Stop, b: Stop): number =>
  timeToMinutes(a.startTime) - timeToMinutes(b.startTime) || a.id.localeCompare(b.id);

export type ItineraryDay = {
  date: string;
  dayNumber: number | null;
  stops: Stop[];
};

export const buildItinerary = (trip: DateRange, stops: Stop[]): ItineraryDay[] => {
  const tripDays = getTripDays(trip);
  const dates = [...new Set([...tripDays, ...stops.map((stop) => stop.date)])].sort();

  return dates.map((date) => {
    const index = tripDays.indexOf(date);
    return {
      date,
      dayNumber: index === -1 ? null : index + 1,
      stops: stops.filter((stop) => stop.date === date).sort(compareStops),
    };
  });
};

export const findOverlappingStopIds = (dayStops: Stop[]): Set<string> => {
  const sorted = [...dayStops].sort(compareStops);
  const overlapping = new Set<string>();

  for (let i = 0; i < sorted.length; i++) {
    const end = getStopEndMinutes(sorted[i]);
    // Stops are sorted by start time, so stop looking once one starts after this one ends.
    for (let j = i + 1; j < sorted.length && timeToMinutes(sorted[j].startTime) < end; j++) {
      overlapping.add(sorted[i].id);
      overlapping.add(sorted[j].id);
    }
  }
  return overlapping;
};
