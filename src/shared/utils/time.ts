const MINUTES_PER_HOUR = 60;

export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * MINUTES_PER_HOUR + minutes;
};

export const formatClock = (totalMinutes: number, language: string): string => {
  const date = new Date(
    2000,
    0,
    1,
    Math.floor(totalMinutes / MINUTES_PER_HOUR) % 24,
    totalMinutes % MINUTES_PER_HOUR,
  );
  return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit' }).format(date);
};
