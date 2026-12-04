import { useState } from 'react';

import { useTripsStore, type Trip } from '../../../store/tripsStore';
import { parseLocalDate, startOfDay } from '@/shared/utils/date';
import { getTripStatus } from '../../../utils/tripDates';

export type TripListTab = 'upcoming' | 'past';

export const useTripList = () => {
  const trips = useTripsStore((state) => state.trips);
  const [tab, setTab] = useState<TripListTab>('upcoming');

  const today = startOfDay(new Date());
  const isPastTab = tab === 'past';

  const visibleTrips: Trip[] = trips
    .filter((trip) => (getTripStatus(trip, today) === 'past') === isPastTab)
    .sort((a, b) => {
      const byStart = parseLocalDate(a.startDate).getTime() - parseLocalDate(b.startDate).getTime();
      return isPastTab ? -byStart : byStart;
    });

  return { tab, setTab, visibleTrips, today };
};
