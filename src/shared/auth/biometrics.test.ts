import * as LocalAuthentication from 'expo-local-authentication';

import {
  authenticateWithBiometrics,
  getBiometricStatus,
  isBiometricAvailable,
} from './biometrics';

const hasHardware = jest.mocked(LocalAuthentication.hasHardwareAsync);
const isEnrolled = jest.mocked(LocalAuthentication.isEnrolledAsync);
const authenticate = jest.mocked(LocalAuthentication.authenticateAsync);

const prompt = { message: 'Unlock the app', cancelLabel: 'Use PIN' };

beforeEach(() => {
  jest.clearAllMocks();
  hasHardware.mockResolvedValue(true);
  isEnrolled.mockResolvedValue(true);
  authenticate.mockResolvedValue({ success: true });
});

describe('getBiometricStatus', () => {
  it('is available with a sensor and an enrolled face or finger', async () => {
    expect(await getBiometricStatus()).toBe('available');
  });

  it('says there is no hardware when the device has no sensor, without asking about enrolment', async () => {
    hasHardware.mockResolvedValue(false);

    expect(await getBiometricStatus()).toBe('noHardware');
    expect(isEnrolled).not.toHaveBeenCalled();
  });

  it('says nothing is enrolled when there is a sensor but no face or finger', async () => {
    isEnrolled.mockResolvedValue(false);

    expect(await getBiometricStatus()).toBe('notEnrolled');
  });

  it('asks the system again every time, so it notices Face ID being set up while the app runs', async () => {
    isEnrolled.mockResolvedValue(false);
    expect(await getBiometricStatus()).toBe('notEnrolled');

    isEnrolled.mockResolvedValue(true);

    expect(await getBiometricStatus()).toBe('available');
  });

  it('says there is no hardware, and does not throw, when asking fails', async () => {
    isEnrolled.mockRejectedValue(new Error('no module'));

    expect(await getBiometricStatus()).toBe('noHardware');
  });
});

describe('isBiometricAvailable', () => {
  it('is true with biometric hardware and an enrolled face or finger', async () => {
    expect(await isBiometricAvailable()).toBe(true);
  });

  it('is false without hardware', async () => {
    hasHardware.mockResolvedValue(false);

    expect(await isBiometricAvailable()).toBe(false);
  });

  it('is false when nothing is enrolled', async () => {
    isEnrolled.mockResolvedValue(false);

    expect(await isBiometricAvailable()).toBe(false);
  });

  it('is false, and does not throw, when asking fails', async () => {
    hasHardware.mockRejectedValue(new Error('no module'));

    expect(await isBiometricAvailable()).toBe(false);
  });
});

describe('authenticateWithBiometrics', () => {
  it('passes when the person passes', async () => {
    expect(await authenticateWithBiometrics(prompt)).toEqual({ success: true });
  });

  it('shows the given texts, and does not offer the device passcode as a way in', async () => {
    await authenticateWithBiometrics(prompt);

    expect(authenticate).toHaveBeenCalledWith({
      promptMessage: 'Unlock the app',
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    });
  });

  it.each(['user_cancel', 'system_cancel', 'app_cancel', 'user_fallback'] as const)(
    'calls %s a cancel, which needs no message',
    async (error) => {
      authenticate.mockResolvedValue({ success: false, error });

      expect(await authenticateWithBiometrics(prompt)).toEqual({
        success: false,
        reason: 'cancelled',
        code: error,
      });
    },
  );

  it('says the face or finger was not recognized', async () => {
    authenticate.mockResolvedValue({ success: false, error: 'authentication_failed' });

    expect(await authenticateWithBiometrics(prompt)).toEqual({
      success: false,
      reason: 'notRecognized',
      code: 'authentication_failed',
    });
  });

  it('says when the system has locked biometrics after too many tries', async () => {
    authenticate.mockResolvedValue({ success: false, error: 'lockout' });

    expect(await authenticateWithBiometrics(prompt)).toEqual({
      success: false,
      reason: 'lockedOut',
      code: 'lockout',
    });
  });

  it.each(['not_enrolled', 'not_available', 'passcode_not_set', 'timeout', 'unknown'] as const)(
    'reports %s as unavailable, with the code',
    async (error) => {
      authenticate.mockResolvedValue({ success: false, error });

      expect(await authenticateWithBiometrics(prompt)).toEqual({
        success: false,
        reason: 'unavailable',
        code: error,
      });
    },
  );

  it('reports a build without the Face ID permission text, which iOS answers without any dialog', async () => {
    // The library's types do not list this code, but the iOS side returns it.
    authenticate.mockResolvedValue({
      success: false,
      error: 'missing_usage_description',
    } as unknown as Awaited<ReturnType<typeof LocalAuthentication.authenticateAsync>>);

    expect(await authenticateWithBiometrics(prompt)).toEqual({
      success: false,
      reason: 'unavailable',
      code: 'missing_usage_description',
    });
  });

  it('reports a system error as unavailable, and does not throw', async () => {
    authenticate.mockRejectedValue(new Error('boom'));

    expect(await authenticateWithBiometrics(prompt)).toEqual({
      success: false,
      reason: 'unavailable',
      code: 'boom',
    });
  });
});
