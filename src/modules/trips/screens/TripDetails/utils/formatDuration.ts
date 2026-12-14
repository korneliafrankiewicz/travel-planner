import type { TFunction } from 'i18next';

const MINUTES_PER_HOUR = 60;
const SECONDS_PER_MINUTE = 60;

export const formatDuration = (t: TFunction<'trips'>, totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  if (hours > 0 && minutes > 0) {
    return t('stop.duration.hoursMinutes', { hours, minutes });
  }
  if (hours > 0) {
    return t('stop.duration.hours', { value: hours });
  }
  return t('stop.duration.minutes', { value: minutes });
};

export const formatTravelTime = (t: TFunction<'trips'>, seconds: number): string =>
  formatDuration(t, Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE)));
