import { FREE_ATTEMPTS, MAX_ATTEMPTS } from '@/shared/auth/pinLockout';
import type { VerifyResult } from '@/shared/auth/pinStore';

// What is wrong with the PIN the user just entered. Screens show it in a box under the keypad.
export type PinError =
  | { type: 'mismatch' }
  | { type: 'wrong' }
  | { type: 'wrongWithAttempts'; attemptsLeft: number }
  // Too many wrong guesses in a row: wait until `lockedUntil` (milliseconds since 1970).
  | { type: 'waiting'; lockedUntil: number }
  | { type: 'saveFailed' }
  | { type: 'unsupported' };

// The message for a PIN that was checked and refused. `now` is passed in so tests can fix it.
export const toPinError = (
  result: Extract<VerifyResult, { type: 'wrong' | 'waiting' }>,
  now: number,
): PinError => {
  if (result.lockedUntil > now) {
    return { type: 'waiting', lockedUntil: result.lockedUntil };
  }
  if (result.type === 'wrong' && result.failedAttempts >= FREE_ATTEMPTS) {
    return { type: 'wrongWithAttempts', attemptsLeft: MAX_ATTEMPTS - result.failedAttempts };
  }
  return { type: 'wrong' };
};
