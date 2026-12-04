import { authService } from '@/shared/auth/authService';
import { useSessionStore } from '@/shared/auth/sessionStore';
import type { AuthResult, User } from '@/shared/auth/types';

// The test file must mock `@/shared/auth/authService` first.
export const mockedAuthService = jest.mocked(authService);

export const anna: User = { id: 'u1', name: 'Anna Nowak', email: 'anna@example.com' };
export const annaResult: AuthResult = { token: 'token-1', user: anna };

export const resetAuth = () => {
  for (const method of Object.values(mockedAuthService)) {
    (method as jest.Mock).mockReset();
  }
  useSessionStore.setState({ status: 'signedOut', user: null });
};

export const deferred = <Value = void>() => {
  let resolve!: (value: Value) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<Value>((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });
  return { promise, resolve, reject };
};
