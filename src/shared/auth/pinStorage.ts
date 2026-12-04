import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';

import { DEFAULT_LOCK_AFTER, LOCK_AFTER_VALUES, type LockAfter } from './pinLockAfter';

// The counter lives here and not in the app's ordinary storage, because that is a plain file that could be edited
// to restart the guessing.
const PIN_KEY = 'auth.pin';

export type PinRecord = {
  salt: string;
  hash: string;
  failedAttempts: number;
  lockedUntil: number;
  biometric: boolean;
  lockAfter: LockAfter;
};

const pinRecordSchema = z.object({
  salt: z.string().min(1),
  hash: z.string().min(1),
  failedAttempts: z.number().int().min(0),
  lockedUntil: z.number().min(0),
  biometric: z.boolean().default(false),
  // An unknown setting must not make the whole PIN unreadable.
  lockAfter: z.enum(LOCK_AFTER_VALUES).catch(DEFAULT_LOCK_AFTER),
});

const warn = (message: string, error: unknown) => {
  if (__DEV__) {
    console.warn(message, error);
  }
};

export const isPinSupported = async (): Promise<boolean> => {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
};

// A record that cannot be read counts as "no PIN": the user logs in with the password, which is safer than a lock
// nobody can open.
export const loadPinRecord = async (): Promise<PinRecord | null> => {
  if (!(await isPinSupported())) {
    return null;
  }
  try {
    const raw = await SecureStore.getItemAsync(PIN_KEY);
    if (raw === null) {
      return null;
    }
    const parsed = pinRecordSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch (error) {
    warn('Could not read the PIN from secure storage.', error);
    return null;
  }
};

export const savePinRecord = async (record: PinRecord): Promise<boolean> => {
  if (!(await isPinSupported())) {
    return false;
  }
  try {
    await SecureStore.setItemAsync(PIN_KEY, JSON.stringify(record), {
      // Not copied to a new device by a backup.
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return true;
  } catch (error) {
    warn('Could not save the PIN to secure storage.', error);
    return false;
  }
};

export const clearPinRecord = async (): Promise<void> => {
  if (!(await isPinSupported())) {
    return;
  }
  try {
    await SecureStore.deleteItemAsync(PIN_KEY);
  } catch (error) {
    warn('Could not remove the PIN from secure storage.', error);
  }
};
