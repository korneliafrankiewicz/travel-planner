import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { MAX_ATTEMPTS } from './pinLockout';
import { usePinStore } from './pinStore';
import { loadPinRecord } from './pinStorage';

const secureStore = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const isAvailable = jest.mocked(SecureStore.isAvailableAsync);
const authenticate = jest.mocked(LocalAuthentication.authenticateAsync);
const hasHardware = jest.mocked(LocalAuthentication.hasHardwareAsync);
const isEnrolled = jest.mocked(LocalAuthentication.isEnrolledAsync);
const prompt = { message: 'Unlock the app', cancelLabel: 'Use PIN' };

const state = () => usePinStore.getState();
const NOW = 1_700_000_000_000;

const resetStore = () =>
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

// Guesses a wrong PIN `times` times, moving the clock past each wait so none of them is refused.
const guessWrong = async (times: number) => {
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

describe('restore (the app starts)', () => {
  it('finds no PIN and stays unlocked', async () => {
    await state().restore();

    expect(state()).toMatchObject({ status: 'none', locked: false, supported: true });
  });

  it('locks the app when a PIN is saved', async () => {
    await state().setPin('123456');
    resetStore();

    await state().restore();

    expect(state()).toMatchObject({ status: 'set', locked: true, supported: true });
  });

  it('brings back a wait that was running when the app closed', async () => {
    await state().setPin('123456');
    await guessWrong(5);
    resetStore();

    await state().restore();

    expect(state().failedAttempts).toBe(5);
    expect(state().lockedUntil).toBeGreaterThan(0);
  });

  it('finds no PIN, and says so, where there is no secure storage', async () => {
    isAvailable.mockResolvedValue(false);

    await state().restore();

    expect(state()).toMatchObject({ status: 'none', locked: false, supported: false });
  });
});

describe('setPin', () => {
  it('saves a salted hash, never the PIN', async () => {
    expect(await state().setPin('123456')).toBe(true);

    const raw = secureStore.get('auth.pin') as string;
    expect(raw).not.toContain('123456');
    expect(await loadPinRecord()).toMatchObject({ failedAttempts: 0, lockedUntil: 0 });
    expect(state()).toMatchObject({ status: 'set', locked: false });
  });

  it('gives the same PIN a different hash each time it is set', async () => {
    await state().setPin('123456');
    const first = await loadPinRecord();
    await state().setPin('123456');
    const second = await loadPinRecord();

    expect(second?.salt).not.toBe(first?.salt);
    expect(second?.hash).not.toBe(first?.hash);
  });

  it.each(['12345', '1234567', 'abcdef', ''])('refuses "%s"', async (pin) => {
    expect(await state().setPin(pin)).toBe(false);

    expect(secureStore.has('auth.pin')).toBe(false);
    expect(state().status).toBe('unknown');
  });

  it('says so, and changes nothing, when it cannot be saved', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));

    expect(await state().setPin('123456')).toBe(false);
    expect(state().status).toBe('unknown');
  });

  it('starts the count of wrong guesses again', async () => {
    await state().setPin('123456');
    await guessWrong(2);
    await state().setPin('654321');

    expect(state().failedAttempts).toBe(0);
    expect(await loadPinRecord()).toMatchObject({ failedAttempts: 0 });
  });
});

describe('verifyPin', () => {
  beforeEach(async () => {
    await state().setPin('123456');
    usePinStore.setState({ locked: true });
  });

  it('opens the lock for the right PIN', async () => {
    expect(await state().verifyPin('123456')).toEqual({ type: 'ok' });

    expect(state().locked).toBe(false);
  });

  it('keeps the lock closed for a wrong PIN and counts the guess', async () => {
    expect(await state().verifyPin('111111')).toEqual({
      type: 'wrong',
      failedAttempts: 1,
      lockedUntil: 0,
    });

    expect(state().locked).toBe(true);
    expect(state().failedAttempts).toBe(1);
    expect(await loadPinRecord()).toMatchObject({ failedAttempts: 1 });
  });

  it('counts a PIN that is not six digits as a wrong guess', async () => {
    expect((await state().verifyPin('1234')).type).toBe('wrong');
  });

  it('forgets the wrong guesses after the right PIN', async () => {
    await state().verifyPin('111111');
    await state().verifyPin('222222');
    await state().verifyPin('123456');

    expect(state().failedAttempts).toBe(0);
    expect(await loadPinRecord()).toMatchObject({ failedAttempts: 0, lockedUntil: 0 });
  });

  it('does not make the user wait for the first four wrong guesses', async () => {
    for (let guess = 1; guess <= 4; guess++) {
      const result = await state().verifyPin('111111');
      expect(result).toMatchObject({ type: 'wrong', lockedUntil: 0 });
    }
  });

  it('makes the user wait after the fifth wrong guess', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    for (let guess = 1; guess <= 4; guess++) {
      await state().verifyPin('111111');
    }

    const result = await state().verifyPin('111111');

    expect(result).toEqual({ type: 'wrong', failedAttempts: 5, lockedUntil: NOW + 30_000 });
    expect(state().lockedUntil).toBe(NOW + 30_000);
  });

  it('does not even look at the PIN during a wait, so the right one is refused too', async () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(NOW);
    for (let guess = 1; guess <= 5; guess++) {
      await state().verifyPin('111111');
    }

    expect(await state().verifyPin('123456')).toEqual({
      type: 'waiting',
      lockedUntil: NOW + 30_000,
    });
    expect(state().locked).toBe(true);
    // The refused try is not a guess, so it does not make the wait longer.
    expect(await loadPinRecord()).toMatchObject({ failedAttempts: 5 });

    now.mockReturnValue(NOW + 30_001);
    expect(await state().verifyPin('123456')).toEqual({ type: 'ok' });
  });

  it('cannot be started again by restarting the app', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    for (let guess = 1; guess <= 5; guess++) {
      await state().verifyPin('111111');
    }
    resetStore();
    await state().restore();

    expect(await state().verifyPin('123456')).toMatchObject({ type: 'waiting' });
  });

  it('asks the caller to log the user out after the last allowed guess', async () => {
    await guessWrong(MAX_ATTEMPTS - 1);

    const now = Date.now() + 10 * 60 * 60 * 1000;
    jest.spyOn(Date, 'now').mockReturnValue(now);

    expect(await state().verifyPin('000000')).toEqual({ type: 'tooManyAttempts' });
  });

  it('reports that there is no PIN when it cannot be read', async () => {
    secureStore.clear();

    expect(await state().verifyPin('123456')).toEqual({ type: 'noPin' });
    expect(state().locked).toBe(true);
  });
});

describe('removePin', () => {
  it('deletes the PIN and opens the lock', async () => {
    await state().restore();
    await state().setPin('123456');

    await state().removePin();

    expect(secureStore.has('auth.pin')).toBe(false);
    expect(state()).toMatchObject({ status: 'none', locked: false, supported: true });
  });
});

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

describe('lock after', () => {
  beforeEach(async () => {
    await state().restore();
    await state().setPin('123456');
  });

  it('starts with 10 minutes for a new PIN', async () => {
    expect(state().lockAfter).toBe('tenMinutes');
    expect(await loadPinRecord()).toMatchObject({ lockAfter: 'tenMinutes' });
  });

  describe('setLockAfter', () => {
    it('saves the choice in secure storage', async () => {
      expect(await state().setLockAfter('fifteenMinutes')).toBe(true);

      expect(state().lockAfter).toBe('fifteenMinutes');
      expect(await loadPinRecord()).toMatchObject({ lockAfter: 'fifteenMinutes' });
    });

    it('is remembered when the app starts again', async () => {
      await state().setLockAfter('appStart');
      resetStore();

      await state().restore();

      expect(state().lockAfter).toBe('appStart');
    });

    it('is kept when the PIN is changed', async () => {
      await state().setLockAfter('immediately');

      await state().setPin('654321');

      expect(state().lockAfter).toBe('immediately');
      expect(await loadPinRecord()).toMatchObject({ lockAfter: 'immediately' });
    });

    it('is kept by a right and by a wrong PIN', async () => {
      await state().setLockAfter('fiveMinutes');

      await state().verifyPin('111111');
      await state().verifyPin('123456');

      expect(await loadPinRecord()).toMatchObject({ lockAfter: 'fiveMinutes' });
    });

    it('goes back to the default with a new PIN after the old one was removed', async () => {
      await state().setLockAfter('immediately');

      await state().removePin();
      await state().setPin('123456');

      expect(state().lockAfter).toBe('tenMinutes');
    });

    it('does nothing, and says so, without a PIN', async () => {
      await state().removePin();

      expect(await state().setLockAfter('immediately')).toBe(false);
      expect(secureStore.has('auth.pin')).toBe(false);
    });

    it('does not change anything when it cannot be saved', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));

      expect(await state().setLockAfter('immediately')).toBe(false);
      expect(state().lockAfter).toBe('tenMinutes');
    });
  });

  describe('lockIfAwayTooLong', () => {
    const MINUTE = 60 * 1000;

    it('locks an open app that was away for too long', () => {
      state().lockIfAwayTooLong(10 * MINUTE);

      expect(state().locked).toBe(true);
    });

    it('leaves it open after a shorter time away', () => {
      state().lockIfAwayTooLong(10 * MINUTE - 1);

      expect(state().locked).toBe(false);
    });

    it('follows the choice', async () => {
      await state().setLockAfter('immediately');

      state().lockIfAwayTooLong(0);

      expect(state().locked).toBe(true);
    });

    it('never locks on return when set to only when the app starts', async () => {
      await state().setLockAfter('appStart');

      state().lockIfAwayTooLong(100 * 60 * MINUTE);

      expect(state().locked).toBe(false);
    });

    it('does nothing without a PIN', async () => {
      await state().removePin();

      state().lockIfAwayTooLong(100 * 60 * MINUTE);

      expect(state().locked).toBe(false);
    });
  });
});

describe('the offer of a PIN after sign up', () => {
  it('is made to someone who can keep a PIN and has none', async () => {
    await state().restore();

    state().offerPin();

    expect(state().pinOffered).toBe(true);
  });

  it('is not made where a PIN cannot be kept (the web)', async () => {
    isAvailable.mockResolvedValue(false);
    await state().restore();

    state().offerPin();

    expect(state().pinOffered).toBe(false);
  });

  it('is not made when there already is a PIN', async () => {
    await state().restore();
    await state().setPin('123456');

    state().offerPin();

    expect(state().pinOffered).toBe(false);
  });

  it('is not made before the app has looked for a PIN', () => {
    state().offerPin();

    expect(state().pinOffered).toBe(false);
  });

  it('goes away when dismissed', async () => {
    await state().restore();
    state().offerPin();

    state().dismissPinOffer();

    expect(state().pinOffered).toBe(false);
  });

  it('is not saved: a new start does not offer again', async () => {
    await state().restore();
    state().offerPin();
    resetStore();

    await state().restore();

    expect(state().pinOffered).toBe(false);
  });

  it('goes away with the session, when the PIN state is cleared', async () => {
    await state().restore();
    state().offerPin();

    await state().removePin();

    expect(state().pinOffered).toBe(false);
  });
});
