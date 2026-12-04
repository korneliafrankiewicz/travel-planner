import { useTripsStore } from '@/modules/trips/store/tripsStore';
import { startOfDay } from '@/shared/utils/date';
import { getTripStatus } from '@/modules/trips/utils/tripDates';

export const useTripStats = () => {
  const trips = useTripsStore((state) => state.trips);
  const today = startOfDay(new Date());

  const past = trips.filter((trip) => getTripStatus(trip, today) === 'past').length;

  return { total: trips.length, upcoming: trips.length - past, past };
};
