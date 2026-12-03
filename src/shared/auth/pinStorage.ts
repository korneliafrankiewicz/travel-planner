import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';

import { DEFAULT_LOCK_AFTER, LOCK_AFTER_VALUES, type LockAfter } from './pinLockAfter';

// Everything about the PIN is kept in one secure storage entry: the salt, the hash of the PIN,
// the wrong guesses so far and whether biometric unlock is on. The counter is here and not in the app's ordinary storage
// because that one is a plain file that could be edited to start the guessing again.
//
// On the web there is no secure storage, so the PIN is not available there (the session
// already ends with a page reload).
const PIN_KEY = 'auth.pin';

export type PinRecord = {
  salt: string;
  hash: string;
  failedAttempts: number;
  // When the user may try again, in milliseconds since 1970. 0 means now.
  lockedUntil: number;
  // Whether Face ID or a fingerprint may open the lock as well as the PIN.
  biometric: boolean;
  // How long the app may be out of sight before it asks for the PIN again.
  lockAfter: LockAfter;
};

const pinRecordSchema = z.object({
  salt: z.string().min(1),
  hash: z.string().min(1),
  failedAttempts: z.number().int().min(0),
  lockedUntil: z.number().min(0),
  // A PIN saved before biometric unlock existed has no such field, and it is off.
  biometric: z.boolean().default(false),
  // A PIN saved before this existed has none, so it gets the default. So does a value that is not
  // one of the options: an unknown setting must not make the whole PIN unreadable.
  lockAfter: z.enum(LOCK_AFTER_VALUES).catch(DEFAULT_LOCK_AFTER),
});

const warn = (message: string, error: unknown) => {
  if (__DEV__) {
    console.warn(message, error);
  }
};

// True when this device can keep a PIN safely.
export const isPinSupported = async (): Promise<boolean> => {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
};

// Reads the saved PIN, or null when there is none. Never throws. A record that cannot be read
// or does not have the expected shape counts as "no PIN": the user then logs in with the
// password, which is safer than a lock nobody can open.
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

// Saves the PIN. Returns false when it could not be saved, so the screen can say so.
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

// Forgets the PIN. Never throws.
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
