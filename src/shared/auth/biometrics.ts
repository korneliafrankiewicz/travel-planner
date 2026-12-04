import * as LocalAuthentication from 'expo-local-authentication';


export type BiometricPrompt = {
  message: string;
  cancelLabel: string;
};

export type BiometricStatus =
  | 'available'
  | 'noHardware'
  | 'notEnrolled';

// The answer changes while the app runs (e.g. Face ID is set up in Settings), so ask again instead of remembering it.
export const getBiometricStatus = async (): Promise<BiometricStatus> => {
  try {
    if (!(await LocalAuthentication.hasHardwareAsync())) {
      return 'noHardware';
    }
    return (await LocalAuthentication.isEnrolledAsync()) ? 'available' : 'notEnrolled';
  } catch {
    return 'noHardware';
  }
};

export const isBiometricAvailable = async (): Promise<boolean> =>
  (await getBiometricStatus()) === 'available';

export type BiometricFailure =
  | 'cancelled'
  | 'notRecognized'
  | 'lockedOut'
  | 'unavailable';

export type BiometricAuthResult =
  | { success: true }
  | { success: false; reason: BiometricFailure; code: string };

const CANCELLED = new Set(['user_cancel', 'system_cancel', 'app_cancel', 'user_fallback']);

const toFailure = (code: string): BiometricFailure => {
  if (CANCELLED.has(code)) {
    return 'cancelled';
  }
  if (code === 'authentication_failed') {
    return 'notRecognized';
  }
  if (code === 'lockout') {
    return 'lockedOut';
  }
  return 'unavailable';
};

// The device passcode is not offered: the app's own PIN is the fallback and a second one would be a way around it.
// On iOS an app built without the Face ID permission text gets no dialog, only the code `missing_usage_description`.
export const authenticateWithBiometrics = async ({
  message,
  cancelLabel,
}: BiometricPrompt): Promise<BiometricAuthResult> => {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: message,
      cancelLabel,
      disableDeviceFallback: true,
    });
    if (result.success) {
      return { success: true };
    }
    // The system can answer with a code that the library's types do not list.
    const code: string = result.error;
    return { success: false, reason: toFailure(code), code };
  } catch (error) {
    return {
      success: false,
      reason: 'unavailable',
      code: error instanceof Error ? error.message : 'unknown',
    };
  }
};
