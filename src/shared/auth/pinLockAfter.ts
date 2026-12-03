// How long the app may be out of sight before it asks for the PIN again. Coming back to the
// app (not opening it again from scratch) is what these times are measured against; a cold
// start always asks, whatever is chosen.
export const LOCK_AFTER_VALUES = [
  'immediately',
  'fiveMinutes',
  'tenMinutes',
  'fifteenMinutes',
  // Never when coming back: only when the app is started again.
  'appStart',
] as const;

export type LockAfter = (typeof LOCK_AFTER_VALUES)[number];

export const DEFAULT_LOCK_AFTER: LockAfter = 'tenMinutes';

const MINUTE = 60 * 1000;

// Milliseconds the app has to be away before it locks. Infinity means it never locks on return.
const DELAYS: Record<LockAfter, number> = {
  immediately: 0,
  fiveMinutes: 5 * MINUTE,
  tenMinutes: 10 * MINUTE,
  fifteenMinutes: 15 * MINUTE,
  appStart: Infinity,
};

// Whether coming back after `awayMs` milliseconds must ask for the PIN.
//
// A negative time means the device's clock went back while the app was away. That cannot be
// trusted, so the app locks, unless the person chose never to lock on return.
export const shouldLock = (lockAfter: LockAfter, awayMs: number): boolean => {
  const delay = DELAYS[lockAfter];
  if (delay === Infinity) {
    return false;
  }
  return awayMs < 0 || awayMs >= delay;
};
