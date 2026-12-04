import AsyncStorage from '@react-native-async-storage/async-storage';

import { flushStorage } from '@/test-utils/storeTestUtils';

import { useSessionStore } from './sessionStore';
import {
  anna,
  bind,
  savedSession,
  secureStore,
  service,
  setupSessionStoreTests,
  state,
} from './sessionStoreTestHelpers';
import { saveToken } from './tokenStorage';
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

describe('the data of the account', () => {
  it.each([
    ['logs in', async () => {
      service.signIn.mockResolvedValue({ token: 't', user: anna });
      await state().signIn({ email: 'anna@example.com', password: 'Secret123' });
    }],
    ['signs up', async () => {
      service.signUp.mockResolvedValue({ token: 't', user: anna });
      await state().signUp({ name: 'Anna', email: 'anna@example.com', password: 'Secret123' });
    }],
    ['is restored from a saved token', async () => {
      await saveToken('t');
      service.getUser.mockResolvedValue(anna);
      await state().restore();
    }],
  ])('is loaded for the user when someone %s, before the app is shown', async (_name, act) => {
    const statusWhenBound: string[] = [];
    bind.mockImplementation(async () => void statusWhenBound.push(state().status));

    await act();

    expect(bind).toHaveBeenCalledWith('u1');
    expect(statusWhenBound).toEqual([expect.not.stringMatching(/^signedIn$/)]);
  });

  it('is loaded for the saved user when the app starts offline', async () => {
    await saveToken('t');
    useSessionStore.setState({ user: anna });
    service.getUser.mockRejectedValue(new AuthError('network'));

    await state().restore();

    expect(bind).toHaveBeenCalledWith('u1');
    expect(state().status).toBe('signedIn');
  });

  it.each([
    ['there is no token', async () => {
      await state().restore();
    }],
    ['the token is no longer valid', async () => {
      await saveToken('t');
      service.getUser.mockRejectedValue(new AuthError('invalidSession'));
      await state().restore();
    }],
    ['someone logs out', async () => {
      useSessionStore.setState({ status: 'signedIn', user: anna });
      await state().signOut();
    }],
    ['the account is deleted', async () => {
      await saveToken('t');
      service.deleteAccount.mockResolvedValue();
      useSessionStore.setState({ status: 'signedIn', user: anna });
      await state().deleteAccount('Secret123');
    }],
  ])('is let go of when %s', async (_name, act) => {
    await act();

    expect(bind).toHaveBeenLastCalledWith(null);
    expect(state().status).toBe('signedOut');
  });

  it('stays as it was when deleting the account fails', async () => {
    await saveToken('t');
    useSessionStore.setState({ status: 'signedIn', user: anna });
    service.deleteAccount.mockRejectedValue(new AuthError('invalidCredentials'));

    await expect(state().deleteAccount('nope')).rejects.toBeInstanceOf(AuthError);

    expect(bind).not.toHaveBeenCalled();
  });
});

describe('what is saved on the device', () => {
  it('is the user (for starting offline) in the app storage, and the token in secure storage', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

    await state().signIn({ email: 'anna@example.com', password: 'Secret123' });
    await flushStorage();

    expect(secureStore.get('auth.token')).toBe('token-1');
    expect((await savedSession()).state).toEqual({ user: anna });
  });

  it('never includes a password anywhere', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

    await state().signIn({ email: 'anna@example.com', password: 'Secret123' });
    await flushStorage();

    const everything = JSON.stringify([...secureStore.entries()]) + JSON.stringify(await savedSession());
    expect(everything).not.toContain('Secret123');
  });

  it('does not save the token with the user', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

    await state().signIn({ email: 'anna@example.com', password: 'Secret123' });
    await flushStorage();

    expect(JSON.stringify(await savedSession())).not.toContain('token-1');
  });

  it('does not save whether the user is signed in: that is checked again at every start', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

    await state().signIn({ email: 'anna@example.com', password: 'Secret123' });
    await flushStorage();

    expect((await savedSession()).state).not.toHaveProperty('status');
  });

  it('removes the saved user when the user signs out', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });
    await state().signIn({ email: 'anna@example.com', password: 'Secret123' });

    await state().signOut();
    await flushStorage();

    expect((await savedSession()).state).toEqual({ user: null });
  });

  it('ignores a saved user that is not valid, instead of trusting it', async () => {
    await AsyncStorage.setItem('session', JSON.stringify({ state: { user: { id: 7 } }, version: 1 }));

    await useSessionStore.persist.rehydrate();

    expect(state().user).toBeNull();
  });

  it('reads a valid saved user back', async () => {
    await AsyncStorage.setItem('session', JSON.stringify({ state: { user: anna }, version: 1 }));

    await useSessionStore.persist.rehydrate();

    expect(state().user).toEqual(anna);
    expect(state().status).toBe('loading');
  });
});
