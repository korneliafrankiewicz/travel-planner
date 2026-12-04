import AsyncStorage from '@react-native-async-storage/async-storage';

import { clearPinRecord } from './pinStorage';
import { clearToken } from './tokenStorage';

export const SESSION_STORAGE_KEY = 'session';
const INSTALL_MARKER_KEY = 'installMarker';

// iOS keeps Keychain items (the token and the PIN) when the app is deleted, but erases the app's
// storage. A launch with no saved session at all is a new install, so that login is a leftover.
export const forgetLoginOfEarlierInstall = async (): Promise<void> => {
  try {
    if ((await AsyncStorage.getItem(INSTALL_MARKER_KEY)) !== null) {
      return;
    }
    const isUpdate = (await AsyncStorage.getItem(SESSION_STORAGE_KEY)) !== null;
    if (!isUpdate) {
      await clearToken();
      await clearPinRecord();
    }
    await AsyncStorage.setItem(INSTALL_MARKER_KEY, '1');
  } catch {
    // When storage does not work, the login is kept rather than lost.
  }
};
