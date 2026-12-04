import { FREE_ATTEMPTS, MAX_ATTEMPTS } from '@/shared/auth/pinLockout';
import type { VerifyResult } from '@/shared/auth/pinStore';

export type PinError =
  | { type: 'mismatch' }
  | { type: 'wrong' }
  | { type: 'wrongWithAttempts'; attemptsLeft: number }
  | { type: 'waiting'; lockedUntil: number }
  | { type: 'saveFailed' }
  | { type: 'unsupported' };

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
