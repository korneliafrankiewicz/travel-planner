import { describe, expect, it } from 'vitest';

import { validRegistration } from '../test-utils/testApp.js';
import { bearer, errorOf, useTestServer } from './routesTestKit.js';

const { t, post, get, register, logIn, signedUp } = useTestServer();

describe('POST /v1/auth/delete-account', () => {
  const deleteAccount = (token: string, password = validRegistration.password) =>
    post('/v1/auth/delete-account', { password }, bearer(token));

  it('deletes the account, so the user can no longer log in or use the token', async () => {
    const token = await signedUp();

    const response = await deleteAccount(token);

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect((await get('/v1/auth/me', bearer(token))).statusCode).toBe(401);
    expect((await logIn()).response.statusCode).toBe(401);
    expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(0);
  });

  it('ends every session of the user and removes their reset links', async () => {
    const phone = await signedUp();
    const laptop = (await logIn()).body.token as string;
    await post('/v1/auth/password-reset', { email: validRegistration.email });
    await t().auth.settled();

    await deleteAccount(phone);

    expect((await get('/v1/auth/me', bearer(laptop))).statusCode).toBe(401);
    expect(await t().db.query('SELECT 1 FROM sessions')).toHaveLength(0);
    expect(await t().db.query('SELECT 1 FROM password_resets')).toHaveLength(0);
  });

  it('frees the email address for a new account', async () => {
    const token = await signedUp();
    await deleteAccount(token);
    expect((await register()).response.statusCode).toBe(201);
  });

  it('does not touch other users', async () => {
    const anna = await signedUp();
    const jan = await signedUp({ email: 'jan@example.com' });

    await deleteAccount(anna);

    expect((await get('/v1/auth/me', bearer(jan))).statusCode).toBe(200);
    expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(1);
  });

  it('refuses a wrong password and keeps the account', async () => {
    const token = await signedUp();

    const response = await deleteAccount(token, 'Wrong-Secret-456');

    expect(response.statusCode).toBe(401);
    expect(errorOf(response).code).toBe('invalidCredentials');
    expect((await get('/v1/auth/me', bearer(token))).statusCode).toBe(200);
  });

  it('needs a session', async () => {
    await register();
    const response = await post('/v1/auth/delete-account', { password: validRegistration.password });
    expect(response.statusCode).toBe(401);
    expect(errorOf(response).code).toBe('invalidSession');
    expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(1);
  });

  it('refuses a body without a password, or with other fields', async () => {
    const token = await signedUp();

    const missing = await post('/v1/auth/delete-account', {}, bearer(token));
    expect(missing.statusCode).toBe(400);
    expect(errorOf(missing).details).toEqual([{ field: 'password', message: expect.any(String) }]);

    const extra = await post(
      '/v1/auth/delete-account',
      { password: validRegistration.password, userId: 'x' },
      bearer(token),
    );
    expect(extra.statusCode).toBe(400);
    expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(1);
  });

  it('limits the tries per minute, so the password cannot be guessed here', async () => {
    const token = await signedUp();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await deleteAccount(token, 'Wrong-Secret-456')).statusCode).toBe(401);
    }
    const response = await deleteAccount(token, 'Wrong-Secret-456');
    expect(response.statusCode).toBe(429);
    expect(errorOf(response).code).toBe('rateLimited');
  });
});
