import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { usePinStore } from '@/shared/auth/pinStore';
import { useSessionStore } from '@/shared/auth/sessionStore';
import { i18n } from '@/shared/i18n';

import { useSettingsStore } from './store/settingsStore';

export const mockPush = jest.fn();

export const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;
export const authenticate = jest.mocked(LocalAuthentication.authenticateAsync);
export const hasHardware = jest.mocked(LocalAuthentication.hasHardwareAsync);
export const isEnrolled = jest.mocked(LocalAuthentication.isEnrolledAsync);

export const signOut = jest.fn(async () => {});
export const deleteAccount = jest.fn(async (..._args: unknown[]) => {});

export const resetSettingsTestState = async () => {
  signOut.mockClear();
  deleteAccount.mockReset().mockResolvedValue(undefined);
  useSessionStore.setState({
    status: 'signedIn',
    user: { id: 'u1', name: 'Anna Nowak', email: 'anna.nowak@example.com' },
    signOut,
    deleteAccount,
  });
  secureStore.clear();
  usePinStore.setState({ status: 'none', locked: false, supported: true, biometricEnabled: false });
  hasHardware.mockResolvedValue(true);
  isEnrolled.mockResolvedValue(true);
  authenticate.mockReset().mockResolvedValue({ success: true });
  useSettingsStore.setState({ theme: 'light', language: 'en' });
  await i18n.changeLanguage('en');
  mockPush.mockClear();
};

export const withPin = async () => {
  await usePinStore.getState().restore();
  await usePinStore.getState().setPin('123456');
};
