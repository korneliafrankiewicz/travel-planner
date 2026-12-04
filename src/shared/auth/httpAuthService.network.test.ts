import { createHttpAuthService } from './httpAuthService';
import {
  type Answer,
  answer,
  anna,
  BASE,
  errorAnswer,
  failureOf,
  makeFetch,
  serviceWith,
  setupHttpAuthServiceTests,
} from './httpAuthServiceTestHelpers';
import { AuthError } from './types';

setupHttpAuthServiceTests();

describe('when the server cannot be reached', () => {
  it('gives "network" when the connection fails', async () => {
    const { service } = serviceWith(new TypeError('Network request failed'));

    const error = await failureOf(service.signIn({ email: 'a@b.co', password: 'x' }));

    expect(error).toBeInstanceOf(AuthError);
    expect(error).toMatchObject({ code: 'network' });
  });

  it('gives "network" for every call', async () => {
    const down = () => new TypeError('Network request failed');
    const { service } = serviceWith(down(), down(), down(), down(), down(), down());

    for (const call of [
      () => service.signIn({ email: 'a@b.co', password: 'x' }),
      () => service.signUp({ name: 'A', email: 'a@b.co', password: 'x1x1x1x1' }),
      () => service.getUser('t'),
      () => service.signOut('t'),
      () => service.requestPasswordReset('a@b.co'),
      () => service.confirmPasswordReset('t', 'x1x1x1x1'),
    ]) {
      expect(await failureOf(call())).toMatchObject({ code: 'network' });
    }
  });

  it('gives "network" when reading the answer fails half way', async () => {
    const broken: Answer = {
      status: 200,
      text: async () => {
        throw new TypeError('Network request failed');
      },
    };
    const { service } = serviceWith(broken);

    expect(await failureOf(service.getUser('t'))).toMatchObject({ code: 'network' });
  });

  describe('when there is no answer in time', () => {
    const silentFetch = (): typeof fetch =>
      ((_input: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        })) as unknown as typeof fetch;

    it('gives up after the time that was set, and says "network"', async () => {
      jest.useFakeTimers();
      const service = createHttpAuthService({ baseUrl: BASE, fetch: silentFetch(), timeoutMs: 5000 });
      let result: unknown = 'pending';
      const request = service.getUser('t').then(
        () => (result = 'resolved'),
        (error: unknown) => (result = error),
      );

      await jest.advanceTimersByTimeAsync(4999);
      expect(result).toBe('pending');

      await jest.advanceTimersByTimeAsync(1);
      await request;
      expect(result).toMatchObject({ code: 'network' });
    });

    it('waits 15 seconds by default', async () => {
      jest.useFakeTimers();
      const service = createHttpAuthService({ baseUrl: BASE, fetch: silentFetch() });
      let result: unknown = 'pending';
      const request = service.getUser('t').catch((error: unknown) => (result = error));

      await jest.advanceTimersByTimeAsync(14_999);
      expect(result).toBe('pending');
      await jest.advanceTimersByTimeAsync(1);
      await request;

      expect(result).toMatchObject({ code: 'network' });
    });

    it('also gives up on an answer that starts and then stalls', async () => {
      jest.useFakeTimers();
      const stalling: typeof fetch = ((_input: unknown, init?: RequestInit) =>
        Promise.resolve({
          status: 200,
          text: () =>
            new Promise<string>((_resolve, reject) => {
              init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
            }),
        })) as unknown as typeof fetch;
      const service = createHttpAuthService({ baseUrl: BASE, fetch: stalling, timeoutMs: 1000 });
      const request = failureOf(service.getUser('t'));

      await jest.advanceTimersByTimeAsync(1000);

      expect(await request).toMatchObject({ code: 'network' });
    });

    it('does not leave a timer behind once the answer has come', async () => {
      jest.useFakeTimers();
      const { fetchMock } = makeFetch(answer(200, { user: anna }));
      const service = createHttpAuthService({ baseUrl: BASE, fetch: fetchMock, timeoutMs: 5000 });

      await service.getUser('t');

      expect(jest.getTimerCount()).toBe(0);
    });

    it('does not leave a timer behind after a failure either', async () => {
      jest.useFakeTimers();
      const { fetchMock } = makeFetch(new TypeError('down'));
      const service = createHttpAuthService({ baseUrl: BASE, fetch: fetchMock, timeoutMs: 5000 });

      await failureOf(service.getUser('t'));

      expect(jest.getTimerCount()).toBe(0);
    });
  });
});

describe('what it logs', () => {
  it('nothing: a password or a token never reaches the console', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
      jest.spyOn(console, method).mockImplementation(() => {}),
    );
    const { service } = serviceWith(
      answer(200, { token: 'tok', user: anna }),
      errorAnswer(401, 'invalidCredentials'),
      new TypeError('Network request failed'),
      answer(200, 'not json'),
    );

    await service.signIn({ email: 'a@b.co', password: 'Secret123' });
    await failureOf(service.signIn({ email: 'a@b.co', password: 'Secret123' }));
    await failureOf(service.getUser('session-token'));
    await failureOf(service.confirmPasswordReset('reset-token', 'NewSecret456'));

    for (const spy of spies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });
});
