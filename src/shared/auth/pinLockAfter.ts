export const LOCK_AFTER_VALUES = [
  'immediately',
  'fiveMinutes',
  'tenMinutes',
  'fifteenMinutes',
  'appStart',
] as const;

export type LockAfter = (typeof LOCK_AFTER_VALUES)[number];

export const DEFAULT_LOCK_AFTER: LockAfter = 'tenMinutes';

const MINUTE = 60 * 1000;

const DELAYS: Record<LockAfter, number> = {
  immediately: 0,
  fiveMinutes: 5 * MINUTE,
  tenMinutes: 10 * MINUTE,
  fifteenMinutes: 15 * MINUTE,
  appStart: Infinity,
};

// A negative time means the clock went back while the app was away. That cannot be trusted, so the app locks
// (unless the person chose never to lock on return).
export const shouldLock = (lockAfter: LockAfter, awayMs: number): boolean => {
  const delay = DELAYS[lockAfter];
  if (delay === Infinity) {
    return false;
  }
  return awayMs < 0 || awayMs >= delay;
};
