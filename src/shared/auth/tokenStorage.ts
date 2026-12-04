import * as SecureStore from 'expo-secure-store';

// A password is never stored. On the web a token in browser storage would be readable by any script on the page,
// so there it lives in memory only.
const TOKEN_KEY = 'auth.token';

let memoryToken: string | null = null;

const warn = (message: string, error: unknown) => {
  if (__DEV__) {
    console.warn(message, error);
  }
};

const isSecureStorageAvailable = async (): Promise<boolean> => {
  try {
    return await SecureStore.isAvailableAsync();
  } catch {
    return false;
  }
};

export const loadToken = async (): Promise<string | null> => {
  if (!(await isSecureStorageAvailable())) {
    return memoryToken;
  }
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    warn('Could not read the session token from secure storage.', error);
    return null;
  }
};

export const saveToken = async (token: string): Promise<void> => {
  if (!(await isSecureStorageAvailable())) {
    memoryToken = token;
    return;
  }
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token, {
      // Not copied to a new device by a backup.
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch (error) {
    warn('Could not save the session token to secure storage.', error);
  }
};

export const clearToken = async (): Promise<void> => {
  memoryToken = null;
  if (!(await isSecureStorageAvailable())) {
    return;
  }
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    warn('Could not remove the session token from secure storage.', error);
  }
};
