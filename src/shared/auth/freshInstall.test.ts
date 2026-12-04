import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { forgetLoginOfEarlierInstall } from './freshInstall';
import { loadPinRecord, savePinRecord } from './pinStorage';
import { loadToken, saveToken } from './tokenStorage';

const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;

const pinRecord = {
  salt: 'salt',
  hash: 'hash',
  failedAttempts: 0,
  lockedUntil: 0,
  biometric: false,
  lockAfter: 'appStart' as const,
};

beforeEach(async () => {
  secureStore.clear();
  await AsyncStorage.clear();
  await saveToken('token-1');
  await savePinRecord(pinRecord);
});

describe('forgetLoginOfEarlierInstall', () => {
  it('forgets the token and the PIN on a new install, where the app has saved nothing yet', async () => {
    await forgetLoginOfEarlierInstall();

    expect(await loadToken()).toBeNull();
    expect(await loadPinRecord()).toBeNull();
  });

  it('keeps the login of an app that was updated: it has a saved session but no marker yet', async () => {
    await AsyncStorage.setItem('session', JSON.stringify({ state: { user: null }, version: 1 }));

    await forgetLoginOfEarlierInstall();

    expect(await loadToken()).toBe('token-1');
    expect(await loadPinRecord()).not.toBeNull();
  });

  it('does it once: later launches keep the login', async () => {
    await forgetLoginOfEarlierInstall();
    await saveToken('token-2');
    await savePinRecord(pinRecord);

    await forgetLoginOfEarlierInstall();

    expect(await loadToken()).toBe('token-2');
    expect(await loadPinRecord()).not.toBeNull();
  });

  it('keeps the login when storage cannot be read', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('broken'));

    await expect(forgetLoginOfEarlierInstall()).resolves.toBeUndefined();

    expect(await loadToken()).toBe('token-1');
    jest.restoreAllMocks();
  });
});
