import { create } from 'zustand';

import { generateSalt, hashesMatch, hashPin, isValidPin } from './pinCrypto';
import { DEFAULT_LOCK_AFTER, shouldLock } from './pinLockAfter';
import { lockoutSeconds, MAX_ATTEMPTS } from './pinLockout';
import { createBiometricActions } from './pinBiometricActions';
import {
  clearPinRecord,
  isPinSupported,
  loadPinRecord,
  savePinRecord,
  type PinRecord,
} from './pinStorage';
import type { PinState, PinStatus } from './pinStoreTypes';

export type { BiometricResult, PinStatus, VerifyResult } from './pinStoreTypes';

const initial = {
  status: 'unknown' as PinStatus,
  locked: false,
  failedAttempts: 0,
  lockedUntil: 0,
  supported: false,
  biometricEnabled: false,
  lockAfter: DEFAULT_LOCK_AFTER,
  pinOffered: false,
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
            lockAfter: record.lockAfter,
            pinOffered: false,
          },
    );
  },

  setPin: async (pin) => {
    if (!isValidPin(pin)) {
      return false;
    }
    const salt = generateSalt();
    const existing = await loadPinRecord();
    const biometric = existing?.biometric ?? false;
    const lockAfter = existing?.lockAfter ?? DEFAULT_LOCK_AFTER;
    const record: PinRecord = {
      salt,
      hash: await hashPin(pin, salt),
      failedAttempts: 0,
      lockedUntil: 0,
      biometric,
      lockAfter,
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
      lockAfter,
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

  ...createBiometricActions(set),

  setLockAfter: async (lockAfter) => {
    const record = await loadPinRecord();
    if (record === null) {
      return false;
    }
    if (!(await savePinRecord({ ...record, lockAfter }))) {
      return false;
    }
    set({ lockAfter });
    return true;
  },

  lockIfAwayTooLong: (awayMs) => {
    const { status, locked, lockAfter } = get();
    if (status === 'set' && !locked && shouldLock(lockAfter, awayMs)) {
      set({ locked: true });
    }
  },

  offerPin: () => {
    const { supported, status } = get();
    if (supported && status === 'none') {
      set({ pinOffered: true });
    }
  },

  dismissPinOffer: () => set({ pinOffered: false }),
}));

export const usePinStatus = (): PinStatus => usePinStore((state) => state.status);

export const useIsLocked = (): boolean => usePinStore((state) => state.locked);
