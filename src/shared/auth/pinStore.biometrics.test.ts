import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { usePinStore } from './pinStore';
import {
  authenticate,
  hasHardware,
  isEnrolled,
  NOW,
  prompt,
  resetStore,
  secureStore,
  setupPinStoreTests,
  state,
} from './pinStoreTestHelpers';
import { loadPinRecord } from './pinStorage';

setupPinStoreTests();

describe('biometric unlock', () => {
  beforeEach(async () => {
    await state().restore();
    await state().setPin('123456');
  });

  describe('enableBiometric', () => {
    it('turns it on after the person has passed once, and keeps that in secure storage', async () => {
      expect(await state().enableBiometric(prompt)).toEqual({ type: 'ok' });

      expect(state().biometricEnabled).toBe(true);
      expect(await loadPinRecord()).toMatchObject({ biometric: true });
      expect(authenticate).toHaveBeenCalledWith(
        expect.objectContaining({ promptMessage: 'Unlock the app', cancelLabel: 'Use PIN' }),
      );
    });

    it('stays off, and reports nothing, when the person leaves the dialog', async () => {
      authenticate.mockResolvedValue({ success: false, error: 'user_cancel' });

      expect(await state().enableBiometric(prompt)).toEqual({ type: 'cancelled' });

      expect(state().biometricEnabled).toBe(false);
      expect(await loadPinRecord()).toMatchObject({ biometric: false });
    });

    it.each([
      ['authentication_failed', 'notRecognized'],
      ['lockout', 'lockedOut'],
      ['not_available', 'unavailable'],
      ['missing_usage_description', 'unavailable'],
    ])('stays off, and says why, when the system answers %s', async (code, reason) => {
      authenticate.mockResolvedValue({ success: false, error: code } as unknown as Awaited<
        ReturnType<typeof LocalAuthentication.authenticateAsync>
      >);

      expect(await state().enableBiometric(prompt)).toEqual({ type: 'failed', reason, code });

      expect(state().biometricEnabled).toBe(false);
      expect(await loadPinRecord()).toMatchObject({ biometric: false });
    });

    it('is unavailable, without asking the person, on a device with no biometrics', async () => {
      hasHardware.mockResolvedValue(false);

      expect(await state().enableBiometric(prompt)).toEqual({ type: 'unavailable' });

      expect(authenticate).not.toHaveBeenCalled();
      expect(state().biometricEnabled).toBe(false);
    });

    it('is unavailable when there is no PIN', async () => {
      await state().removePin();

      expect(await state().enableBiometric(prompt)).toEqual({ type: 'unavailable' });
      expect(authenticate).not.toHaveBeenCalled();
    });

    it('stays off when the setting cannot be saved', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));

      expect(await state().enableBiometric(prompt)).toEqual({
        type: 'failed',
        reason: 'notSaved',
        code: 'save_failed',
      });
      expect(state().biometricEnabled).toBe(false);
    });
  });

  describe('disableBiometric', () => {
    it('turns it off', async () => {
      await state().enableBiometric(prompt);

      expect(await state().disableBiometric()).toBe(true);

      expect(state().biometricEnabled).toBe(false);
      expect(await loadPinRecord()).toMatchObject({ biometric: false });
    });

    it('does nothing without a PIN', async () => {
      await state().removePin();

      expect(await state().disableBiometric()).toBe(false);
    });
  });

  describe('unlockWithBiometrics', () => {
    beforeEach(async () => {
      await state().enableBiometric(prompt);
      authenticate.mockClear();
      usePinStore.setState({ locked: true });
    });

    it('opens the lock when the person passes', async () => {
      expect(await state().unlockWithBiometrics(prompt)).toEqual({ type: 'ok' });

      expect(state().locked).toBe(false);
    });

    it('keeps the lock closed, and counts nothing, when the face is not recognized', async () => {
      authenticate.mockResolvedValue({ success: false, error: 'authentication_failed' });

      expect(await state().unlockWithBiometrics(prompt)).toMatchObject({
        type: 'failed',
        reason: 'notRecognized',
      });

      expect(state().locked).toBe(true);
      expect(state().failedAttempts).toBe(0);
      expect(await loadPinRecord()).toMatchObject({ failedAttempts: 0 });
    });

    it('keeps the lock closed, and reports nothing, when the person leaves the dialog', async () => {
      authenticate.mockResolvedValue({ success: false, error: 'user_cancel' });

      expect(await state().unlockWithBiometrics(prompt)).toEqual({ type: 'cancelled' });

      expect(state().locked).toBe(true);
    });

    it('is unavailable, without asking the person, when it is off', async () => {
      await state().disableBiometric();
      authenticate.mockClear();

      expect(await state().unlockWithBiometrics(prompt)).toEqual({ type: 'unavailable' });

      expect(authenticate).not.toHaveBeenCalled();
      expect(state().locked).toBe(true);
    });

    it('is unavailable when the last face or finger was removed from the device', async () => {
      isEnrolled.mockResolvedValue(false);

      expect(await state().unlockWithBiometrics(prompt)).toEqual({ type: 'unavailable' });

      expect(state().locked).toBe(true);
    });

    it('ends a wait after wrong PINs, and forgets the wrong guesses', async () => {
      jest.spyOn(Date, 'now').mockReturnValue(NOW);
      for (let guess = 1; guess <= 5; guess++) {
        await state().verifyPin('111111');
      }
      expect(state().lockedUntil).toBeGreaterThan(NOW);

      expect(await state().unlockWithBiometrics(prompt)).toEqual({ type: 'ok' });

      expect(state()).toMatchObject({ locked: false, failedAttempts: 0, lockedUntil: 0 });
      expect(await loadPinRecord()).toMatchObject({ failedAttempts: 0, lockedUntil: 0 });
    });

    it('does not let anyone in when the PIN is gone', async () => {
      secureStore.clear();

      expect(await state().unlockWithBiometrics(prompt)).toEqual({ type: 'unavailable' });
      expect(state().locked).toBe(true);
    });
  });

  describe('what happens to the setting', () => {
    it('is remembered when the app starts again', async () => {
      await state().enableBiometric(prompt);
      resetStore();

      await state().restore();

      expect(state()).toMatchObject({ biometricEnabled: true, locked: true });
    });

    it('is kept when the PIN is changed', async () => {
      await state().enableBiometric(prompt);

      await state().setPin('654321');

      expect(state().biometricEnabled).toBe(true);
      expect(await loadPinRecord()).toMatchObject({ biometric: true });
    });

    it('goes with the PIN when the PIN is removed', async () => {
      await state().enableBiometric(prompt);

      await state().removePin();
      await state().setPin('123456');

      expect(state().biometricEnabled).toBe(false);
      expect(await loadPinRecord()).toMatchObject({ biometric: false });
    });

    it('is kept by a right and by a wrong PIN', async () => {
      await state().enableBiometric(prompt);

      await state().verifyPin('111111');
      await state().verifyPin('123456');

      expect(await loadPinRecord()).toMatchObject({ biometric: true });
    });
  });
});
