import { addDays, daysBetween, parseLocalDate, toIsoDate } from '@/shared/utils/date';

import type { Trip } from '../store/tripsStore';

export type TripStatus = 'upcoming' | 'ongoing' | 'past';

export type DateRange = Pick<Trip, 'startDate' | 'endDate'>;

export const getTripDayCount = (trip: DateRange): number =>
  daysBetween(parseLocalDate(trip.startDate), parseLocalDate(trip.endDate)) + 1;

export const getTripDays = (trip: DateRange): string[] => {
  const start = parseLocalDate(trip.startDate);
  return Array.from({ length: getTripDayCount(trip) }, (_, index) =>
    toIsoDate(addDays(start, index)),
  );
};

export const getDaysUntilStart = (trip: Trip, today: Date): number =>
  daysBetween(today, parseLocalDate(trip.startDate));

export const getTripStatus = (trip: Trip, today: Date): TripStatus => {
  if (daysBetween(today, parseLocalDate(trip.startDate)) > 0) {
    return 'upcoming';
  }
  if (daysBetween(today, parseLocalDate(trip.endDate)) < 0) {
    return 'past';
  }
  return 'ongoing';
};

export const formatDateRange = (trip: DateRange, language: string): string => {
  const start = parseLocalDate(trip.startDate);
  const end = parseLocalDate(trip.endDate);
  const withYear = new Intl.DateTimeFormat(language, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  try {
    if (typeof withYear.formatRange === 'function') {
      return withYear.formatRange(start, end);
    }
  } catch {
  }

  // Fallback for runtimes without `Intl.DateTimeFormat.prototype.formatRange`.
  const withoutYear = new Intl.DateTimeFormat(language, { day: 'numeric', month: 'short' });
  return start.getFullYear() === end.getFullYear()
    ? `${withoutYear.format(start)} – ${withYear.format(end)}`
    : `${withYear.format(start)} – ${withYear.format(end)}`;
};
