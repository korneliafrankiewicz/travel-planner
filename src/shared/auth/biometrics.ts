import * as LocalAuthentication from 'expo-local-authentication';

// Face ID, Touch ID or a fingerprint, asked of the system. The system keeps the biometric data;
// the app only learns whether the person passed. Every function here never throws: a failure
// of any kind counts as "not available" or "not passed", and the PIN is still there.

export type BiometricPrompt = {
  // Shown by the system in its own dialog.
  message: string;
  // The label of the button that leaves the dialog without trying ("Use PIN").
  cancelLabel: string;
};

export type BiometricStatus =
  | 'available'
  // No Face ID or fingerprint sensor, or the system could not be asked (always so on the web).
  | 'noHardware'
  // There is a sensor, but no face or finger is set up in the device's settings.
  | 'notEnrolled';

// Asks the system now. The answer changes while the app runs, e.g. when someone sets up Face ID
// in the device's settings, so ask again when it matters instead of remembering it.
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

// True when this device has biometric hardware and at least one face or finger is enrolled.
export const isBiometricAvailable = async (): Promise<boolean> =>
  (await getBiometricStatus()) === 'available';

// Why a try did not pass.
export type BiometricFailure =
  // The person left the dialog on purpose (or the system closed it). Nothing to report.
  | 'cancelled'
  // The face or finger was not recognized.
  | 'notRecognized'
  // Too many failed tries: the system wants the device passcode before it tries again.
  | 'lockedOut'
  // Anything else: no sensor, nothing enrolled, the app built without the Face ID permission
  // text, a system error. `code` says which.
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

// Shows the system's dialog. The device passcode is not offered as a way in, because the app's
// own PIN is the fallback and a second one would be a way around it.
//
// A try that did not pass says why, because "nothing happened" is the worst answer: on iOS an
// app built without the Face ID permission text gets no dialog at all and only the code
// `missing_usage_description`.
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
