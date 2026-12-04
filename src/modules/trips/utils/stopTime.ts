import { formatClock, timeToMinutes } from '@/shared/utils/time';

import type { Stop } from '../schema/stopSchema';

export const getStopEndMinutes = (stop: Pick<Stop, 'startTime' | 'durationMin'>): number =>
  timeToMinutes(stop.startTime) + stop.durationMin;

export const formatTimeSpan = (
  stop: Pick<Stop, 'startTime' | 'durationMin'>,
  language: string,
): string => {
  const start = formatClock(timeToMinutes(stop.startTime), language);
  if (stop.durationMin === 0) {
    return start;
  }
  return `${start} – ${formatClock(getStopEndMinutes(stop), language)}`;
};
