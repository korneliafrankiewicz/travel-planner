import { create } from 'zustand';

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
  // Looks for a saved PIN when the app starts. Call it once. A saved PIN locks the app.
  restore: () => Promise<void>;
  // Saves a new PIN (and replaces an older one). Resolves to false when it could not be saved.
  setPin: (pin: string) => Promise<boolean>;
  // Checks a PIN and counts a wrong guess. A right one opens the lock.
  verifyPin: (pin: string) => Promise<VerifyResult>;
  removePin: () => Promise<void>;
};

const initial = {
  status: 'unknown' as PinStatus,
  locked: false,
  failedAttempts: 0,
  lockedUntil: 0,
  supported: false,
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
          },
    );
  },

  setPin: async (pin) => {
    if (!isValidPin(pin)) {
      return false;
    }
    const salt = generateSalt();
    const record: PinRecord = {
      salt,
      hash: await hashPin(pin, salt),
      failedAttempts: 0,
      lockedUntil: 0,
    };
    if (!(await savePinRecord(record))) {
      return false;
    }
    set({ status: 'set', locked: false, failedAttempts: 0, lockedUntil: 0 });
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
}));

export const usePinStatus = (): PinStatus => usePinStore((state) => state.status);

export const useIsLocked = (): boolean => usePinStore((state) => state.locked);
