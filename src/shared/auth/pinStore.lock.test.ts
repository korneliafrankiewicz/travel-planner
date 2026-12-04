import * as SecureStore from 'expo-secure-store';

import {
  isAvailable,
  resetStore,
  secureStore,
  setupPinStoreTests,
  state,
} from './pinStoreTestHelpers';
import { loadPinRecord } from './pinStorage';

setupPinStoreTests();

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
