// A wait as minutes and seconds ("0:30", "5:00", "60:00"). It has no words, so it reads the same
// in every language.
export const formatWait = (totalSeconds: number): string => {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`;
};
