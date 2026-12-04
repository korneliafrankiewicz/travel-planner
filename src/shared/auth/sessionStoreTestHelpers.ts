import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { bindAccountScopes } from './accountScope';
import { authService } from './authService';
import { usePinStore } from './pinStore';
import { useSessionStore } from './sessionStore';
import { clearToken } from './tokenStorage';
import type { User } from './types';

export const service = jest.mocked(authService);
export const bind = jest.mocked(bindAccountScopes);
export const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;

export const anna: User = { id: 'u1', name: 'Anna Nowak', email: 'anna@example.com' };

export const state = () => useSessionStore.getState();

export const savedSession = async () => {
  const raw = await AsyncStorage.getItem('session');
  return raw === null ? null : JSON.parse(raw);
};

export const setupSessionStoreTests = () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    secureStore.clear();
    await clearToken();
    await AsyncStorage.clear();
    await AsyncStorage.setItem('installMarker', '1');
    useSessionStore.setState({ status: 'loading', user: null });
    usePinStore.setState({ status: 'unknown', locked: false, failedAttempts: 0, lockedUntil: 0 });
  });
};
