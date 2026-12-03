import { create } from 'zustand';

import {
  authenticateWithBiometrics,
  isBiometricAvailable,
  type BiometricAuthResult,
  type BiometricFailure,
  type BiometricPrompt,
} from './biometrics';
import { generateSalt, hashesMatch, hashPin, isValidPin } from './pinCrypto';
import { lockoutSeconds, MAX_ATTEMPTS } from './pinLockout';
import {
  clearPinRecord,
  isPinSupported,
  loadPinRecord,
  savePinRecord,
  type PinRecord,
} from './pinStorage';

export type PinStatus =
  // The saved PIN has not been looked for yet (the app has just started).
  | 'unknown'
  | 'none'
  | 'set';

export type VerifyResult =
  | { type: 'ok' }
  | { type: 'wrong'; failedAttempts: number; lockedUntil: number }
  // Too soon after wrong guesses. The PIN was not even checked.
  | { type: 'waiting'; lockedUntil: number }
  // The last guess was wrong. The caller must log the user out.
  | { type: 'tooManyAttempts' }
  | { type: 'noPin' };

// What came of a try with Face ID or a fingerprint. Nothing here counts as a wrong PIN guess.
export type BiometricResult =
  | { type: 'ok' }
  // Biometric unlock is off, there is no PIN, or the device has no biometrics set up.
  | { type: 'unavailable' }
  // The person left the dialog on purpose. Nothing to report.
  | { type: 'cancelled' }
  // Something the person should hear about. `code` is the system's own word for it.
  | { type: 'failed'; reason: Exclude<BiometricFailure, 'cancelled'> | 'notSaved'; code: string };

const toResult = (
  auth: Extract<BiometricAuthResult, { success: false }>,
): Extract<BiometricResult, { type: 'cancelled' | 'failed' }> =>
  auth.reason === 'cancelled'
    ? { type: 'cancelled' }
    : { type: 'failed', reason: auth.reason, code: auth.code };

type PinState = {
  status: PinStatus;
  // True from the start of the app until the right PIN is entered. Only a cold start locks the
  // app: there is no locking after the app was in the background.
  locked: boolean;
  // Mirrors the saved counter, so a screen can show the wait.
  failedAttempts: number;
  lockedUntil: number;
  // Whether this device can keep a PIN at all (not the web).
  supported: boolean;
  // Whether Face ID or a fingerprint may open the lock as well as the PIN.
  biometricEnabled: boolean;
  // Looks for a saved PIN when the app starts. Call it once. A saved PIN locks the app.
  restore: () => Promise<void>;
  // Saves a new PIN (and replaces an older one). Resolves to false when it could not be saved.
  setPin: (pin: string) => Promise<boolean>;
  // Checks a PIN and counts a wrong guess. A right one opens the lock.
  verifyPin: (pin: string) => Promise<VerifyResult>;
  removePin: () => Promise<void>;
  // Opens the lock with Face ID or a fingerprint, if the person has turned that on. It does not
  // count as a guess, and it ends a wait after wrong PINs, since the system limits biometric
  // tries by itself.
  unlockWithBiometrics: (prompt: BiometricPrompt) => Promise<BiometricResult>;
  // Turns biometric unlock on, after the person has passed once, so it is known to work.
  enableBiometric: (prompt: BiometricPrompt) => Promise<BiometricResult>;
  // Resolves to false when the setting could not be saved.
  disableBiometric: () => Promise<boolean>;
};

const initial = {
  status: 'unknown' as PinStatus,
  locked: false,
  failedAttempts: 0,
  lockedUntil: 0,
  supported: false,
  biometricEnabled: false,
};

export const usePinStore = create<PinState>()((set, get) => ({
  ...initial,

  restore: async () => {
    const supported = await isPinSupported();
    const record = supported ? await loadPinRecord() : null;
    set(
      record === null
        ? { ...initial, status: 'none', supported }
        : {
            status: 'set',
            locked: true,
            failedAttempts: record.failedAttempts,
            lockedUntil: record.lockedUntil,
            supported,
            biometricEnabled: record.biometric,
          },
    );
  },

  setPin: async (pin) => {
    if (!isValidPin(pin)) {
      return false;
    }
    const salt = generateSalt();
    // Changing the PIN keeps biometric unlock as it was.
    const biometric = (await loadPinRecord())?.biometric ?? false;
    const record: PinRecord = {
      salt,
      hash: await hashPin(pin, salt),
      failedAttempts: 0,
      lockedUntil: 0,
      biometric,
    };
    if (!(await savePinRecord(record))) {
      return false;
    }
    set({
      status: 'set',
      locked: false,
      failedAttempts: 0,
      lockedUntil: 0,
      biometricEnabled: biometric,
    });
    return true;
  },

  verifyPin: async (pin) => {
    const record = await loadPinRecord();
    if (record === null) {
      return { type: 'noPin' };
    }
    if (record.lockedUntil > Date.now()) {
      return { type: 'waiting', lockedUntil: record.lockedUntil };
    }

    const matches = isValidPin(pin) && hashesMatch(await hashPin(pin, record.salt), record.hash);
    if (matches) {
      await savePinRecord({ ...record, failedAttempts: 0, lockedUntil: 0 });
      set({ locked: false, failedAttempts: 0, lockedUntil: 0 });
      return { type: 'ok' };
    }

    const failedAttempts = record.failedAttempts + 1;
    if (failedAttempts >= MAX_ATTEMPTS) {
      return { type: 'tooManyAttempts' };
    }
    const wait = lockoutSeconds(failedAttempts);
    const lockedUntil = wait === 0 ? 0 : Date.now() + wait * 1000;
    await savePinRecord({ ...record, failedAttempts, lockedUntil });
    set({ failedAttempts, lockedUntil });
    return { type: 'wrong', failedAttempts, lockedUntil };
  },

  removePin: async () => {
    await clearPinRecord();
    set({ ...initial, status: 'none', supported: get().supported });
  },

  unlockWithBiometrics: async (prompt) => {
    const record = await loadPinRecord();
    if (record === null || !record.biometric || !(await isBiometricAvailable())) {
      return { type: 'unavailable' };
    }
    const auth = await authenticateWithBiometrics(prompt);
    if (!auth.success) {
      return toResult(auth);
    }
    await savePinRecord({ ...record, failedAttempts: 0, lockedUntil: 0 });
    set({ locked: false, failedAttempts: 0, lockedUntil: 0 });
    return { type: 'ok' };
  },

  enableBiometric: async (prompt) => {
    const record = await loadPinRecord();
    if (record === null || !(await isBiometricAvailable())) {
      return { type: 'unavailable' };
    }
    const auth = await authenticateWithBiometrics(prompt);
    if (!auth.success) {
      return toResult(auth);
    }
    if (!(await savePinRecord({ ...record, biometric: true }))) {
      return { type: 'failed', reason: 'notSaved', code: 'save_failed' };
    }
    set({ biometricEnabled: true });
    return { type: 'ok' };
  },

  disableBiometric: async () => {
    const record = await loadPinRecord();
    if (record === null) {
      return false;
    }
    if (!(await savePinRecord({ ...record, biometric: false }))) {
      return false;
    }
    set({ biometricEnabled: false });
    return true;
  },
}));

export const usePinStatus = (): PinStatus => usePinStore((state) => state.status);

export const useIsLocked = (): boolean => usePinStore((state) => state.locked);
