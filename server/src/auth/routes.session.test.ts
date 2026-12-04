import { describe, expect, it } from 'vitest';
import { type Json, bearer, errorOf, useTestServer } from './routesTestKit.js';

const { t, replace, post, get, logIn, signedUp } = useTestServer();

describe('GET /v1/auth/me', () => {
  it('gives the user of the token', async () => {
    const token = await signedUp();
    const response = await get('/v1/auth/me', bearer(token));

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      user: { id: expect.any(String), name: 'Anna Nowak', email: 'anna@example.com' },
    });
  });

  it('never gives the password hash', async () => {
    const token = await signedUp();
    const response = await get('/v1/auth/me', bearer(token));
    expect(response.body).not.toContain('scrypt');
    expect(response.body).not.toContain('password');
  });

  it('keeps the sessions of two users apart', async () => {
    const anna = await signedUp();
    const jan = await signedUp({ email: 'jan@example.com', name: 'Jan Kowalski' });

    expect(((await get('/v1/auth/me', bearer(anna))).json() as Json).user.name).toBe('Anna Nowak');
    expect(((await get('/v1/auth/me', bearer(jan))).json() as Json).user.name).toBe('Jan Kowalski');
  });

  describe('without a session that is valid', () => {
    it.each([
      ['no header', {}],
      ['an empty header', { authorization: '' }],
      ['a header without a token', { authorization: 'Bearer' }],
      ['a header with an empty token', { authorization: 'Bearer ' }],
      ['another scheme', { authorization: 'Basic YW5uYTpTZWNyZXQxMjM=' }],
      ['a token that is not known', { authorization: `Bearer ${'A'.repeat(43)}` }],
      ['a token with characters that are not allowed', { authorization: 'Bearer abc def' }],
      ['a token that is far too long', { authorization: `Bearer ${'a'.repeat(500)}` }],
      ['a token in SQL form', { authorization: "Bearer ' OR '1'='1" }],
    ])('is refused with %s', async (_name, headers) => {
      const response = await get('/v1/auth/me', headers);

      expect(response.statusCode).toBe(401);
      expect(errorOf(response)).toMatchObject({ code: 'invalidSession' });
    });

    it('does not accept the token of a session as a query value or a cookie', async () => {
      const token = await signedUp();
      expect((await get(`/v1/auth/me?token=${token}`)).statusCode).toBe(401);
      expect((await get('/v1/auth/me', { cookie: `token=${token}` })).statusCode).toBe(401);
    });
  });

  it('accepts the word Bearer in any case', async () => {
    const token = await signedUp();
    const response = await get('/v1/auth/me', { authorization: `bearer ${token}` });
    expect(response.statusCode).toBe(200);
  });
});

describe('sessions end', () => {
  const DAY = 24 * 60 * 60 * 1000;

  it('after the time they were given, and not before', async () => {
    const token = await signedUp();

    t().advance(30 * DAY - 1);
    expect((await get('/v1/auth/me', bearer(token))).statusCode).toBe(200);

    t().advance(1);
    const response = await get('/v1/auth/me', bearer(token));
    expect(response.statusCode).toBe(401);
    expect(errorOf(response).code).toBe('invalidSession');
  });

  it('after the time that is configured', async () => {
    await t().close();
    await replace({ SESSION_TTL_DAYS: '1' });
    const token = await signedUp();

    t().advance(DAY);

    expect((await get('/v1/auth/me', bearer(token))).statusCode).toBe(401);
  });

  it('is removed from the database once it has expired and the server cleans up', async () => {
    await signedUp();
    t().advance(31 * DAY);

    await t().auth.purgeExpired();

    expect(await t().db.query('SELECT 1 FROM sessions')).toHaveLength(0);
  });

  it('does not remove sessions that are still alive', async () => {
    await signedUp();
    t().advance(DAY);

    await t().auth.purgeExpired();

    expect(await t().db.query('SELECT 1 FROM sessions')).toHaveLength(1);
  });
});

describe('POST /v1/auth/logout', () => {
  it('ends the session, so the token no longer works', async () => {
    const token = await signedUp();

    const response = await post('/v1/auth/logout', undefined, bearer(token));

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
    expect((await get('/v1/auth/me', bearer(token))).statusCode).toBe(401);
  });

  it('removes the session from the database', async () => {
    const token = await signedUp();
    await post('/v1/auth/logout', undefined, bearer(token));
    expect(await t().db.query('SELECT 1 FROM sessions')).toHaveLength(0);
  });

  it('ends only that session: the same user stays logged in elsewhere', async () => {
    const phone = await signedUp();
    const laptop = (await logIn()).body.token as string;

    await post('/v1/auth/logout', undefined, bearer(phone));

    expect((await get('/v1/auth/me', bearer(phone))).statusCode).toBe(401);
    expect((await get('/v1/auth/me', bearer(laptop))).statusCode).toBe(200);
  });

  it('does not touch the sessions of other users', async () => {
    const anna = await signedUp();
    const jan = await signedUp({ email: 'jan@example.com' });

    await post('/v1/auth/logout', undefined, bearer(anna));

    expect((await get('/v1/auth/me', bearer(jan))).statusCode).toBe(200);
  });

  it('needs a session, and a second logout with the same token is refused', async () => {
    const token = await signedUp();

    expect((await post('/v1/auth/logout')).statusCode).toBe(401);
    expect((await post('/v1/auth/logout', undefined, bearer(token))).statusCode).toBe(204);
    expect((await post('/v1/auth/logout', undefined, bearer(token))).statusCode).toBe(401);
  });
});
