import { usePinStore } from './pinStore';
import { useSessionStore } from './sessionStore';
import {
  anna,
  secureStore,
  service,
  setupSessionStoreTests,
  state,
} from './sessionStoreTestHelpers';
import { clearToken, saveToken } from './tokenStorage';
import { AuthError } from './types';

jest.mock('./authService', () => ({
  authService: {
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    getUser: jest.fn(),
    requestPasswordReset: jest.fn(),
  },
}));

jest.mock('./accountScope', () => ({ bindAccountScopes: jest.fn(async () => {}) }));

setupSessionStoreTests();

describe('the PIN', () => {
  const savePin = async () => {
    await usePinStore.getState().restore();
    await usePinStore.getState().setPin('123456');
    expect(secureStore.has('auth.pin')).toBe(true);
  };

  it('is deleted when the user signs out, so the next person to log in starts without one', async () => {
    await savePin();

    await state().signOut();

    expect(secureStore.has('auth.pin')).toBe(false);
    expect(usePinStore.getState()).toMatchObject({ status: 'none', locked: false });
  });

  it('is deleted when the saved session is no longer valid', async () => {
    await savePin();
    await saveToken('stale');
    service.getUser.mockRejectedValue(new AuthError('invalidSession'));

    await state().restore();

    expect(secureStore.has('auth.pin')).toBe(false);
  });

  it('is deleted when there is a PIN but no session at all', async () => {
    await savePin();
    await clearToken();

    await state().restore();

    expect(state().status).toBe('signedOut');
    expect(secureStore.has('auth.pin')).toBe(false);
  });

  it('stays when the app starts offline with a saved user', async () => {
    await savePin();
    await saveToken('token-1');
    useSessionStore.setState({ user: anna });
    service.getUser.mockRejectedValue(new AuthError('network'));

    await state().restore();

    expect(state().status).toBe('signedIn');
    expect(secureStore.has('auth.pin')).toBe(true);
  });

  describe('the offer of a PIN', () => {
    beforeEach(async () => {
      await usePinStore.getState().restore();
    });

    it('is made when someone signs up', async () => {
      service.signUp.mockResolvedValue({ token: 'token-1', user: anna });

      await state().signUp({
        name: 'Anna Nowak',
        email: 'anna@example.com',
        password: 'secret123',
      });

      expect(usePinStore.getState().pinOffered).toBe(true);
    });

    it('is made before the app is shown, so no screen comes first', async () => {
      service.signUp.mockResolvedValue({ token: 'token-1', user: anna });
      const seen: boolean[] = [];
      const unsubscribe = useSessionStore.subscribe((session) => {
        if (session.status === 'signedIn') {
          seen.push(usePinStore.getState().pinOffered);
        }
      });

      await state().signUp({
        name: 'Anna Nowak',
        email: 'anna@example.com',
        password: 'secret123',
      });
      unsubscribe();

      expect(seen).toEqual([true]);
    });

    it('is not made when someone logs in', async () => {
      service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

      await state().signIn({ email: 'anna@example.com', password: 'secret123' });

      expect(usePinStore.getState().pinOffered).toBe(false);
    });

    it('is not made when signing up fails', async () => {
      service.signUp.mockRejectedValue(new AuthError('emailTaken'));

      await expect(
        state().signUp({ name: 'Anna', email: 'anna@example.com', password: 'secret123' }),
      ).rejects.toBeInstanceOf(AuthError);

      expect(usePinStore.getState().pinOffered).toBe(false);
    });

    it('ends when the user signs out', async () => {
      usePinStore.getState().offerPin();

      await state().signOut();

      expect(usePinStore.getState().pinOffered).toBe(false);
    });
  });

  it('is not touched by logging in', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

    await state().signIn({ email: 'anna@example.com', password: 'secret123' });

    expect(usePinStore.getState().locked).toBe(false);
  });
});
