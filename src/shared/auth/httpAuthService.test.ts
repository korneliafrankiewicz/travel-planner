import { createHttpAuthService } from './httpAuthService';
import {
  answer,
  anna,
  BASE,
  headersOf,
  makeFetch,
  serviceWith,
  failureOf,
  errorAnswer,
  setupHttpAuthServiceTests,
} from './httpAuthServiceTestHelpers';

setupHttpAuthServiceTests();

describe('the requests', () => {
  it('log in: POST /v1/auth/login with the email and password as JSON', async () => {
    const { service, calls } = serviceWith(answer(200, { token: 't', user: anna }));

    await service.signIn({ email: 'anna@example.com', password: 'Secret123' });

    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/login`);
    expect(calls[0]!.init.method).toBe('POST');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      email: 'anna@example.com',
      password: 'Secret123',
    });
    expect(headersOf(calls[0]!.init)).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
    });
  });

  it('sign up: POST /v1/auth/register with the name, email and password', async () => {
    const { service, calls } = serviceWith(answer(201, { token: 't', user: anna }));

    await service.signUp({ name: 'Anna Nowak', email: 'anna@example.com', password: 'Secret123' });

    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/register`);
    expect(calls[0]!.init.method).toBe('POST');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      name: 'Anna Nowak',
      email: 'anna@example.com',
      password: 'Secret123',
    });
  });

  it('who am I: GET /v1/auth/me with the token in the Authorization header and no body', async () => {
    const { service, calls } = serviceWith(answer(200, { user: anna }));

    await service.getUser('the-token');

    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/me`);
    expect(calls[0]!.init.method).toBe('GET');
    expect(calls[0]!.init.body).toBeUndefined();
    expect(headersOf(calls[0]!.init)).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer the-token',
    });
  });

  it('log out: POST /v1/auth/logout with the token and no body', async () => {
    const { service, calls } = serviceWith(answer(204));

    await service.signOut('the-token');

    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/logout`);
    expect(calls[0]!.init.method).toBe('POST');
    expect(calls[0]!.init.body).toBeUndefined();
    expect(headersOf(calls[0]!.init).Authorization).toBe('Bearer the-token');
  });

  it('delete the account: POST /v1/auth/delete-account with the password, and the token', async () => {
    const { service, calls } = serviceWith(answer(204));

    await service.deleteAccount('the-token', 'Secret123');

    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/delete-account`);
    expect(calls[0]!.init.method).toBe('POST');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ password: 'Secret123' });
    expect(headersOf(calls[0]!.init).Authorization).toBe('Bearer the-token');
  });

  it('a wrong password when deleting the account is invalidCredentials', async () => {
    const { service } = serviceWith(errorAnswer(401, 'invalidCredentials'));
    expect(await failureOf(service.deleteAccount('t', 'nope'))).toMatchObject({ code: 'invalidCredentials' });
  });

  it('ask for a reset link: POST /v1/auth/password-reset with the email', async () => {
    const { service, calls } = serviceWith(answer(202, {}));

    await service.requestPasswordReset('anna@example.com');

    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/password-reset`);
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ email: 'anna@example.com' });
  });

  it('choose a new password: POST /v1/auth/password-reset/confirm with the token and password', async () => {
    const { service, calls } = serviceWith(answer(204));

    await service.confirmPasswordReset('reset-token', 'NewSecret456');

    expect(calls[0]!.url).toBe(`${BASE}/v1/auth/password-reset/confirm`);
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      token: 'reset-token',
      password: 'NewSecret456',
    });
    expect(headersOf(calls[0]!.init).Authorization).toBeUndefined();
  });

  it('never puts a password or a token in the address', async () => {
    const { service, calls } = serviceWith(
      answer(200, { token: 't', user: anna }),
      answer(200, { user: anna }),
      answer(204),
    );

    await service.signIn({ email: 'anna@example.com', password: 'Secret123' });
    await service.getUser('session-token-xyz');
    await service.confirmPasswordReset('reset-token-xyz', 'NewSecret456');

    for (const { url } of calls) {
      for (const secret of ['Secret123', 'NewSecret456', 'session-token-xyz', 'reset-token-xyz']) {
        expect(url).not.toContain(secret);
      }
      expect(url).not.toContain('?');
    }
  });

  it('only sends the token to log out and to ask who it belongs to', async () => {
    const { service, calls } = serviceWith(
      answer(200, { token: 't', user: anna }),
      answer(201, { token: 't', user: anna }),
      answer(202, {}),
      answer(204),
    );

    await service.signIn({ email: 'a@b.co', password: 'x' });
    await service.signUp({ name: 'A', email: 'a@b.co', password: 'x1x1x1x1' });
    await service.requestPasswordReset('a@b.co');
    await service.confirmPasswordReset('t', 'x1x1x1x1');

    for (const { init } of calls) {
      expect(headersOf(init).Authorization).toBeUndefined();
    }
  });

  it('keeps a path in the address', async () => {
    const { fetchMock, calls } = makeFetch(answer(200, { token: 't', user: anna }));
    const service = createHttpAuthService({ baseUrl: 'https://example.com/api', fetch: fetchMock });

    await service.signIn({ email: 'a@b.co', password: 'x' });

    expect(calls[0]!.url).toBe('https://example.com/api/v1/auth/login');
  });

  it('uses the global fetch when none is given', async () => {
    const original = globalThis.fetch;
    const globalFetch = jest.fn(async () => answer(200, { token: 't', user: anna }) as unknown as Response);
    globalThis.fetch = globalFetch as unknown as typeof fetch;
    try {
      await createHttpAuthService({ baseUrl: BASE }).signIn({ email: 'a@b.co', password: 'x' });
    } finally {
      globalThis.fetch = original;
    }
    expect(globalFetch).toHaveBeenCalledTimes(1);
  });
});
