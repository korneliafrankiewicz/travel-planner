import type { StoreApi } from 'zustand';

import { authenticateWithBiometrics, isBiometricAvailable } from './biometrics';
import { savePinRecord, loadPinRecord } from './pinStorage';
import { toResult, type PinState } from './pinStoreTypes';

type Set = StoreApi<PinState>['setState'];

export const createBiometricActions = (
  set: Set,
): Pick<PinState, 'unlockWithBiometrics' | 'enableBiometric' | 'disableBiometric'> => ({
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
});
