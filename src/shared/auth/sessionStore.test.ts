import AsyncStorage from '@react-native-async-storage/async-storage';

import { useSessionStore } from './sessionStore';
import {
  anna,
  secureStore,
  service,
  setupSessionStoreTests,
  state,
} from './sessionStoreTestHelpers';
import { usePinStore } from './pinStore';
import { clearToken, loadToken, saveToken } from './tokenStorage';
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

describe('restore', () => {
  it('is signed out when no session was saved, without asking the service', async () => {
    await state().restore();

    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(service.getUser).not.toHaveBeenCalled();
  });

  it('signs in the user that the saved token belongs to', async () => {
    await saveToken('token-1');
    service.getUser.mockResolvedValue(anna);

    await state().restore();

    expect(service.getUser).toHaveBeenCalledWith('token-1');
    expect(state()).toMatchObject({ status: 'signedIn', user: anna });
  });

  it('forgets a token that the service no longer accepts', async () => {
    await saveToken('stale');
    useSessionStore.setState({ user: anna });
    service.getUser.mockRejectedValue(new AuthError('invalidSession'));

    await state().restore();

    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBeNull();
  });

  it.each([['network'], ['unknown']] as const)(
    'keeps a user that was saved on this device signed in when the service fails (%s), so the app opens offline',
    async (code) => {
      await saveToken('token-1');
      useSessionStore.setState({ user: anna });
      service.getUser.mockRejectedValue(new AuthError(code));

      await state().restore();

      expect(state()).toMatchObject({ status: 'signedIn', user: anna });
      expect(await loadToken()).toBe('token-1');
    },
  );

  it('treats an error that is not an AuthError like a failure of the service', async () => {
    await saveToken('token-1');
    useSessionStore.setState({ user: anna });
    service.getUser.mockRejectedValue(new TypeError('Network request failed'));

    await state().restore();

    expect(state().status).toBe('signedIn');
  });

  it('stays signed out, and keeps the token, when the service fails and no user was saved', async () => {
    await saveToken('token-1');
    service.getUser.mockRejectedValue(new AuthError('network'));

    await state().restore();

    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBe('token-1');
  });
});

describe('signIn', () => {
  it('asks the service, keeps the token in secure storage and signs the user in', async () => {
    service.signIn.mockResolvedValue({ token: 'token-1', user: anna });

    await state().signIn({ email: 'anna@example.com', password: 'Secret123' });

    expect(service.signIn).toHaveBeenCalledWith({ email: 'anna@example.com', password: 'Secret123' });
    expect(state()).toMatchObject({ status: 'signedIn', user: anna });
    expect(await loadToken()).toBe('token-1');
  });

  it('stays signed out and keeps no token when the service refuses', async () => {
    useSessionStore.setState({ status: 'signedOut' });
    service.signIn.mockRejectedValue(new AuthError('invalidCredentials'));

    await expect(state().signIn({ email: 'a@b.pl', password: 'x' })).rejects.toMatchObject({
      code: 'invalidCredentials',
    });

    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBeNull();
  });
});

describe('signUp', () => {
  it('asks the service, keeps the token and signs the new user in', async () => {
    service.signUp.mockResolvedValue({ token: 'token-2', user: anna });

    await state().signUp({ name: 'Anna Nowak', email: 'anna@example.com', password: 'Secret123' });

    expect(service.signUp).toHaveBeenCalledWith({
      name: 'Anna Nowak',
      email: 'anna@example.com',
      password: 'Secret123',
    });
    expect(state()).toMatchObject({ status: 'signedIn', user: anna });
    expect(await loadToken()).toBe('token-2');
  });

  it('stays signed out when the address is taken', async () => {
    useSessionStore.setState({ status: 'signedOut' });
    service.signUp.mockRejectedValue(new AuthError('emailTaken'));

    await expect(
      state().signUp({ name: 'A', email: 'taken@example.com', password: 'Secret123' }),
    ).rejects.toMatchObject({ code: 'emailTaken' });

    expect(state().status).toBe('signedOut');
    expect(await loadToken()).toBeNull();
  });
});

describe('signOut', () => {
  beforeEach(async () => {
    await saveToken('token-1');
    useSessionStore.setState({ status: 'signedIn', user: anna });
  });

  it('tells the service, forgets the token and the user', async () => {
    service.signOut.mockResolvedValue();

    await state().signOut();

    expect(service.signOut).toHaveBeenCalledWith('token-1');
    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBeNull();
  });

  it('signs out on this device even when the service cannot be reached', async () => {
    service.signOut.mockRejectedValue(new AuthError('network'));

    await state().signOut();

    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBeNull();
  });

  it('does not bother the service when there is no token', async () => {
    await clearToken();

    await state().signOut();

    expect(service.signOut).not.toHaveBeenCalled();
    expect(state().status).toBe('signedOut');
  });
});

describe('deleteAccount', () => {
  beforeEach(async () => {
    await saveToken('token-1');
    useSessionStore.setState({ status: 'signedIn', user: anna });
  });

  it('asks the service with the token and the password, then forgets everything on the device', async () => {
    service.deleteAccount.mockResolvedValue();
    const clearLocalData = jest.fn();

    await state().deleteAccount('Secret123', clearLocalData);

    expect(service.deleteAccount).toHaveBeenCalledWith('token-1', 'Secret123');
    expect(clearLocalData).toHaveBeenCalledTimes(1);
    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBeNull();
  });

  it('removes the PIN as well', async () => {
    await usePinStore.getState().restore();
    await usePinStore.getState().setPin('123456');
    expect(secureStore.has('auth.pin')).toBe(true);
    service.deleteAccount.mockResolvedValue();

    await state().deleteAccount('Secret123');

    expect(secureStore.has('auth.pin')).toBe(false);
    expect(usePinStore.getState()).toMatchObject({ status: 'none', locked: false });
  });

  it('keeps the PIN when the service refuses', async () => {
    await usePinStore.getState().restore();
    await usePinStore.getState().setPin('123456');
    service.deleteAccount.mockRejectedValue(new AuthError('network'));

    await expect(state().deleteAccount('Secret123')).rejects.toBeInstanceOf(AuthError);

    expect(secureStore.has('auth.pin')).toBe(true);
  });

  it('removes nothing, and stays signed in, when the service refuses', async () => {
    service.deleteAccount.mockRejectedValue(new AuthError('invalidCredentials'));
    const clearLocalData = jest.fn();

    await expect(state().deleteAccount('nope', clearLocalData)).rejects.toMatchObject({
      code: 'invalidCredentials',
    });

    expect(clearLocalData).not.toHaveBeenCalled();
    expect(state()).toMatchObject({ status: 'signedIn', user: anna });
    expect(await loadToken()).toBe('token-1');
  });

  it('rejects with invalidSession, without calling the service, when there is no token', async () => {
    await clearToken();

    await expect(state().deleteAccount('Secret123')).rejects.toMatchObject({ code: 'invalidSession' });

    expect(service.deleteAccount).not.toHaveBeenCalled();
  });
});

describe('restore on a new install', () => {
  it('signs out, without asking the server, when the login is left over from an earlier install', async () => {
    await AsyncStorage.multiRemove(['installMarker', 'session']);
    await saveToken('token-from-earlier-install');
    service.getUser.mockResolvedValue(anna);

    await state().restore();

    expect(service.getUser).not.toHaveBeenCalled();
    expect(state()).toMatchObject({ status: 'signedOut', user: null });
    expect(await loadToken()).toBeNull();
  });

  it('keeps the login on later launches', async () => {
    await saveToken('token-1');
    service.getUser.mockResolvedValue(anna);

    await state().restore();

    expect(state().status).toBe('signedIn');
  });
});
