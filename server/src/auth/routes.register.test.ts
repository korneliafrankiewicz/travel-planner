import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { validRegistration } from '../test-utils/testApp.js';
import { type Json, bearer, errorOf, useTestServer } from './routesTestKit.js';

const { t, post, get, register, logIn, signedUp } = useTestServer();

describe('POST /v1/auth/register', () => {
  it('creates the account and logs the user in', async () => {
    const { response, body } = await register();

    expect(response.statusCode).toBe(201);
    expect(body.user).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: 'Anna Nowak',
      email: 'anna@example.com',
    });
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('gives back nothing but the token and the user, and never a password or a hash', async () => {
    const { response, body } = await register();

    expect(Object.keys(body).sort()).toEqual(['token', 'user']);
    expect(Object.keys(body.user).sort()).toEqual(['email', 'id', 'name']);
    expect(response.body).not.toContain('Secret123');
    expect(response.body).not.toContain('scrypt');
  });

  it('trims the name and lower-cases and trims the email', async () => {
    const { body } = await register({ name: '  Anna Nowak ', email: '  Anna.Nowak@Example.COM ' });
    expect(body.user).toMatchObject({ name: 'Anna Nowak', email: 'anna.nowak@example.com' });
  });

  it('gives a token that works straight away', async () => {
    const token = await signedUp();
    const me = await get('/v1/auth/me', bearer(token));
    expect(me.statusCode).toBe(200);
    expect(me.json()).toEqual({ user: expect.objectContaining({ email: 'anna@example.com' }) });
  });

  it('gives every account its own id and token', async () => {
    const first = await register();
    const second = await register({ email: 'jan@example.com' });

    expect(first.body.user.id).not.toBe(second.body.user.id);
    expect(first.body.token).not.toBe(second.body.token);
  });

  it('accepts names and passwords in other alphabets, with spaces and symbols', async () => {
    const { response } = await register({ name: 'Zażółć Gęślą', password: ' Zażółć gęślą 9 ✓ ' });
    expect(response.statusCode).toBe(201);
  });

  it('accepts a password of the longest allowed length', async () => {
    const { response } = await register({ password: `a1${'x'.repeat(126)}` });
    expect(response.statusCode).toBe(201);
  });

  describe('what is stored', () => {
    it('is a hash of the password, never the password', async () => {
      await register();

      const [row] = await t().db.query<{ password_hash: string }>('SELECT password_hash FROM users');

      expect(row?.password_hash).toMatch(/^scrypt\$16\$8\$1\$/);
      expect(row?.password_hash).not.toContain('Secret123');
    });

    it('is a hash of the session token, never the token', async () => {
      const token = await signedUp();

      const [row] = await t().db.query<{ token_hash: string }>('SELECT token_hash FROM sessions');

      expect(row?.token_hash).toBe(createHash('sha256').update(token).digest('hex'));
      expect(row?.token_hash).not.toContain(token);
    });

    it('does not put the password anywhere in the database', async () => {
      await register();
      const dump = JSON.stringify([
        await t().db.query('SELECT * FROM users'),
        await t().db.query('SELECT * FROM sessions'),
        await t().db.query('SELECT * FROM password_resets'),
      ]);
      expect(dump).not.toContain('Secret123');
    });
  });

  describe('an address that already has an account', () => {
    it.each(['anna@example.com', 'ANNA@EXAMPLE.COM', '  Anna@Example.com  '])(
      'is refused, whatever its case or spaces: %p',
      async (email) => {
        await register();

        const { response } = await register({ email, name: 'Someone Else' });

        expect(response.statusCode).toBe(409);
        expect(errorOf(response)).toMatchObject({ code: 'emailTaken' });
      },
    );

    it('keeps the first account as it was', async () => {
      await register();
      await register({ name: 'Intruder', password: 'Intruder999' });

      const { body } = await logIn('anna@example.com', 'Secret123');

      expect(body.user.name).toBe('Anna Nowak');
      expect((await logIn('anna@example.com', 'Intruder999')).response.statusCode).toBe(401);
    });

    it('is also caught when two requests arrive at the same moment', async () => {
      const responses = await Promise.all([
        post('/v1/auth/register', validRegistration),
        post('/v1/auth/register', validRegistration),
      ]);

      expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409]);
      expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(1);
    });
  });

  describe('input that is not valid', () => {
    const fieldsOf = (response: { json: () => unknown }) =>
      ((errorOf(response).details as Json[]) ?? []).map((detail) => detail.field).sort();

    it('is refused with a 400 that names every field that is wrong', async () => {
      const { response } = await register({ name: '', email: 'nope', password: 'short' });

      expect(response.statusCode).toBe(400);
      expect(errorOf(response).code).toBe('validation');
      expect(fieldsOf(response)).toEqual(['email', 'name', 'password']);
    });

    it.each([
      ['an empty name', { name: '' }],
      ['a name of spaces', { name: '   ' }],
      ['a name that is too long', { name: 'a'.repeat(81) }],
      ['an email without @', { email: 'anna.example.com' }],
      ['an email without a domain', { email: 'anna@' }],
      ['an email with a space inside', { email: 'an na@example.com' }],
      ['an email that is too long', { email: `${'a'.repeat(250)}@example.com` }],
      ['a password that is too short', { password: 'Abc123' }],
      ['a password without numbers', { password: 'abcdefghij' }],
      ['a password without letters', { password: '1234567890' }],
      ['a password that is too long', { password: `a1${'x'.repeat(127)}` }],
      ['a name that is not text', { name: 42 }],
      ['a password that is not text', { password: 12345678 }],
      ['a name that is null', { name: null }],
    ])('refuses %s', async (_name, override) => {
      const { response } = await register(override);
      expect(response.statusCode).toBe(400);
      expect(errorOf(response).code).toBe('validation');
      expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(0);
    });

    it.each(['name', 'email', 'password'])('refuses a request without the %s', async (field) => {
      const { [field]: _removed, ...rest } = validRegistration as Record<string, string>;
      const response = await post('/v1/auth/register', rest);
      expect(response.statusCode).toBe(400);
      expect(fieldsOf(response)).toEqual([field]);
    });

    it('refuses fields it does not know, so a mistake is noticed', async () => {
      const { response } = await register({ isAdmin: true });
      expect(response.statusCode).toBe(400);
      expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(0);
    });

    it.each([[undefined], ['text'], [123], [[]], [null]])('refuses a body that is %p', async (payload) => {
      const response = await t().app.inject({
        method: 'POST',
        url: '/v1/auth/register',
        payload: payload as never,
        headers: payload === undefined ? {} : { 'content-type': 'application/json' },
      });
      expect(response.statusCode).toBeGreaterThanOrEqual(400);
      expect(response.statusCode).toBeLessThan(500);
    });

    it('does not repeat the password in the answer', async () => {
      const { response } = await register({ password: 'tooshort' });
      expect(response.body).not.toContain('tooshort');
    });

    it('does not let a value be treated as SQL', async () => {
      const { response } = await register({ email: "x'; DROP TABLE users; --@example.com" });
      expect(response.statusCode).toBe(400);
      expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(0);
    });

    it('stores a quote or a SQL-like name as plain text', async () => {
      const name = "Robert'); DROP TABLE users;--";
      const { body } = await register({ name });
      expect(body.user.name).toBe(name);
      expect(await t().db.query('SELECT 1 FROM users')).toHaveLength(1);
    });
  });

  it('allows five accounts a minute from one address, and then asks to wait', async () => {
    for (let index = 0; index < 5; index++) {
      expect((await register({ email: `user${index}@example.com` })).response.statusCode).toBe(201);
    }

    const { response } = await register({ email: 'one-too-many@example.com' });

    expect(response.statusCode).toBe(429);
    expect(errorOf(response).code).toBe('rateLimited');
    expect(response.headers['retry-after']).toBeDefined();
  });
});
