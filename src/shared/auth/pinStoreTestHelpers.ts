import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { usePinStore } from './pinStore';

export const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;
export const isAvailable = jest.mocked(SecureStore.isAvailableAsync);
export const authenticate = jest.mocked(LocalAuthentication.authenticateAsync);
export const hasHardware = jest.mocked(LocalAuthentication.hasHardwareAsync);
export const isEnrolled = jest.mocked(LocalAuthentication.isEnrolledAsync);
export const prompt = { message: 'Unlock the app', cancelLabel: 'Use PIN' };

export const state = () => usePinStore.getState();
export const NOW = 1_700_000_000_000;

export const resetStore = () =>
  usePinStore.setState({
    status: 'unknown',
    locked: false,
    failedAttempts: 0,
    lockedUntil: 0,
    supported: false,
    biometricEnabled: false,
    lockAfter: 'tenMinutes',
    pinOffered: false,
  });

export const guessWrong = async (times: number) => {
  let now = NOW;
  const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => now);
  for (let guess = 0; guess < times; guess++) {
    const result = await state().verifyPin('000000');
    if (result.type === 'wrong' && result.lockedUntil > 0) {
      now = result.lockedUntil + 1;
    }
  }
  nowSpy.mockRestore();
};

export const setupPinStoreTests = () => {
  beforeEach(() => {
    secureStore.clear();
    jest.clearAllMocks();
    isAvailable.mockResolvedValue(true);
    hasHardware.mockResolvedValue(true);
    isEnrolled.mockResolvedValue(true);
    authenticate.mockResolvedValue({ success: true });
    resetStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
};
