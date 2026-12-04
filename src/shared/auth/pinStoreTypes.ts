import type { BiometricAuthResult, BiometricFailure, BiometricPrompt } from './biometrics';
import type { LockAfter } from './pinLockAfter';

export type PinStatus =
  | 'unknown'
  | 'none'
  | 'set';

export type VerifyResult =
  | { type: 'ok' }
  | { type: 'wrong'; failedAttempts: number; lockedUntil: number }
  | { type: 'waiting'; lockedUntil: number }
  | { type: 'tooManyAttempts' }
  | { type: 'noPin' };

export type BiometricResult =
  | { type: 'ok' }
  | { type: 'unavailable' }
  | { type: 'cancelled' }
  | { type: 'failed'; reason: Exclude<BiometricFailure, 'cancelled'> | 'notSaved'; code: string };

export const toResult = (
  auth: Extract<BiometricAuthResult, { success: false }>,
): Extract<BiometricResult, { type: 'cancelled' | 'failed' }> =>
  auth.reason === 'cancelled'
    ? { type: 'cancelled' }
    : { type: 'failed', reason: auth.reason, code: auth.code };

export type PinState = {
  status: PinStatus;
  locked: boolean;
  failedAttempts: number;
  lockedUntil: number;
  supported: boolean;
  biometricEnabled: boolean;
  lockAfter: LockAfter;
  pinOffered: boolean;
  restore: () => Promise<void>;
  setPin: (pin: string) => Promise<boolean>;
  verifyPin: (pin: string) => Promise<VerifyResult>;
  removePin: () => Promise<void>;
  unlockWithBiometrics: (prompt: BiometricPrompt) => Promise<BiometricResult>;
  enableBiometric: (prompt: BiometricPrompt) => Promise<BiometricResult>;
  disableBiometric: () => Promise<boolean>;
  setLockAfter: (lockAfter: LockAfter) => Promise<boolean>;
  lockIfAwayTooLong: (awayMs: number) => void;
  offerPin: () => void;
  dismissPinOffer: () => void;
};
