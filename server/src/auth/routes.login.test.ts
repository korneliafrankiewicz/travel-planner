import { beforeEach, describe, expect, it } from 'vitest';

import { validRegistration } from '../test-utils/testApp.js';
import { hashPassword, paramsFor } from './password.js';
import { bearer, errorOf, useTestServer } from './routesTestKit.js';

const { t, post, get, register, logIn } = useTestServer();

describe('POST /v1/auth/login', () => {
  beforeEach(async () => {
    await register();
  });

  it('logs in with the right email and password', async () => {
    const { response, body } = await logIn();

    expect(response.statusCode).toBe(200);
    expect(body.user).toMatchObject({ name: 'Anna Nowak', email: 'anna@example.com' });
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('works with the email written in any case, with spaces around it', async () => {
    expect((await logIn('  ANNA@Example.com ')).response.statusCode).toBe(200);
  });

  it('gives a token that works, and a new one every time', async () => {
    const first = await logIn();
    const second = await logIn();

    expect(first.body.token).not.toBe(second.body.token);
    for (const { body } of [first, second]) {
      expect((await get('/v1/auth/me', bearer(body.token as string))).statusCode).toBe(200);
    }
  });

  it('does not apply the rules for a new password, so an older, weaker password still works', async () => {
    const weak = await hashPassword('1234', paramsFor(16));
    await t().db.query('UPDATE users SET password_hash = $1', [weak]);

    expect((await logIn('anna@example.com', '1234')).response.statusCode).toBe(200);
  });

  describe('when the details are wrong', () => {
    it('refuses a wrong password', async () => {
      const { response } = await logIn('anna@example.com', 'Secret124');

      expect(response.statusCode).toBe(401);
      expect(errorOf(response)).toMatchObject({ code: 'invalidCredentials' });
    });

    it('gives exactly the same answer for an email that has no account, so it does not tell who has one', async () => {
      const wrongPassword = await logIn('anna@example.com', 'Secret124');
      const unknownEmail = await logIn('nobody@example.com', 'Secret123');

      expect(unknownEmail.response.statusCode).toBe(wrongPassword.response.statusCode);
      expect(unknownEmail.response.body).toBe(wrongPassword.response.body);
    });

    it.each(['secret123', 'Secret123 ', ' Secret123', 'SECRET123'])('is strict about the password %p', async (password) => {
      expect((await logIn('anna@example.com', password)).response.statusCode).toBe(401);
    });

    it('does not give a token', async () => {
      const { body } = await logIn('anna@example.com', 'wrong');
      expect(body).not.toHaveProperty('token');
    });
  });

  describe('input that is not valid', () => {
    it.each([
      [{}],
      [{ email: 'anna@example.com' }],
      [{ password: 'Secret123' }],
      [{ email: 'not an email', password: 'x' }],
      [{ email: 'anna@example.com', password: '' }],
      [{ email: 'anna@example.com', password: 'x'.repeat(129) }],
      [{ email: 'anna@example.com', password: 'Secret123', extra: 1 }],
      [{ email: ['anna@example.com'], password: 'x' }],
    ])('is refused with a 400: %j', async (payload) => {
      const response = await post('/v1/auth/login', payload);
      expect(response.statusCode).toBe(400);
      expect(errorOf(response).code).toBe('validation');
    });

    it('does not let a value be treated as SQL', async () => {
      const response = await post('/v1/auth/login', {
        email: "anna@example.com' OR '1'='1",
        password: "' OR '1'='1",
      });
      expect(response.statusCode).toBeGreaterThanOrEqual(400);
      expect(response.json()).not.toHaveProperty('token');
    });
  });

  it('makes a hash again with the current settings when it was made with older ones', async () => {
    const older = await hashPassword('Secret123', paramsFor(32));
    await t().db.query('UPDATE users SET password_hash = $1', [older]);

    expect((await logIn()).response.statusCode).toBe(200);

    const [row] = await t().db.query<{ password_hash: string }>('SELECT password_hash FROM users');
    expect(row?.password_hash).toMatch(/^scrypt\$16\$8\$1\$/);
    expect((await logIn()).response.statusCode).toBe(200);
  });

  it('allows ten attempts a minute from one address, even when the password is right', async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      await logIn('anna@example.com', 'wrong');
    }

    const { response } = await logIn();

    expect(response.statusCode).toBe(429);
    expect(errorOf(response).code).toBe('rateLimited');
  });

  it('cannot be given more attempts by a header that claims another address', async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      await post('/v1/auth/login', { email: 'anna@example.com', password: 'wrong' }, {
        'x-forwarded-for': `203.0.113.${attempt}`,
      });
    }

    const response = await post('/v1/auth/login', validRegistration, { 'x-forwarded-for': '198.51.100.7' });

    expect(response.statusCode).toBe(429);
  });
});
