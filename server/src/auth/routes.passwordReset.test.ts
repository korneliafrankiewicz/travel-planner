import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { bearer, errorOf, useTestServer } from './routesTestKit.js';

const { t, replace, post, get, register, logIn, signedUp } = useTestServer();

describe('password reset', () => {
  beforeEach(async () => {
    await register();
  });

  const requestReset = async (email = 'anna@example.com') => {
    const response = await post('/v1/auth/password-reset', { email });
    await t().auth.settled();
    return response;
  };

  const confirm = (token: string, password = 'NewSecret456') =>
    post('/v1/auth/password-reset/confirm', { token, password });

  describe('asking for a link', () => {
    it('answers 202 with an empty body and sends the link to the account', async () => {
      const response = await requestReset();

      expect(response.statusCode).toBe(202);
      expect(response.json()).toEqual({});
      expect(t().sentResets).toHaveLength(1);
      expect(t().sentResets[0]?.to).toEqual({ email: 'anna@example.com', name: 'Anna Nowak' });
      expect(t().sentResets[0]?.resetUrl).toMatch(
        /^travel-planner:\/\/reset-password\?token=[A-Za-z0-9_-]{43}$/,
      );
    });

    it('gives exactly the same answer for an email that has no account, and sends nothing', async () => {
      const known = await requestReset('anna@example.com');
      const unknown = await requestReset('nobody@example.com');

      expect(unknown.statusCode).toBe(known.statusCode);
      expect(unknown.body).toBe(known.body);
      expect(t().sentResets).toHaveLength(1);
    });

    it('answers before the email is sent, so how long it takes does not tell either', async () => {
      let release!: () => void;
      const blocked = new Promise<void>((resolve) => {
        release = resolve;
      });
      await t().close();
      await replace(
        {},
        {
          mailer: {
            sendPasswordReset: async () => {
              await blocked;
            },
          },
        },
      );
      await register();

      const response = await post('/v1/auth/password-reset', { email: 'anna@example.com' });

      // The mailer is still waiting, and the answer is already here.
      expect(response.statusCode).toBe(202);
      release();
      await t().auth.settled();
    });

    it('still answers 202 when sending the email fails', async () => {
      await t().close();
      await replace(
        {},
        {
          mailer: {
            sendPasswordReset: async () => {
              throw new Error('SMTP is down');
            },
          },
        },
      );
      await register();

      const response = await post('/v1/auth/password-reset', { email: 'anna@example.com' });
      await expect(t().auth.settled()).resolves.toBeUndefined();

      expect(response.statusCode).toBe(202);
      expect(response.body).not.toContain('SMTP');
    });

    it('keeps only the token\'s hash in the database', async () => {
      await requestReset();

      const [row] = await t().db.query<{ token_hash: string }>('SELECT token_hash FROM password_resets');

      expect(row?.token_hash).toBe(createHash('sha256').update(t().sentResets[0]!.token).digest('hex'));
    });

    it.each([{}, { email: '' }, { email: 'nope' }, { email: 'a@b.co', extra: true }])(
      'refuses %j with a 400',
      async (payload) => {
        const response = await post('/v1/auth/password-reset', payload);
        expect(response.statusCode).toBe(400);
        expect(t().sentResets).toHaveLength(0);
      },
    );

    it('finds the account whatever the case of the email', async () => {
      await requestReset('  ANNA@Example.com ');
      expect(t().sentResets).toHaveLength(1);
    });

    it('adds the token with & when the link already has a query', async () => {
      await t().close();
      await replace({ PASSWORD_RESET_URL: 'https://app.example.com/reset?lang=pl' });
      await register();

      await requestReset();

      expect(t().sentResets[0]?.resetUrl).toMatch(/^https:\/\/app\.example\.com\/reset\?lang=pl&token=/);
    });

    it('allows five requests a minute from one address', async () => {
      for (let index = 0; index < 5; index++) {
        expect((await post('/v1/auth/password-reset', { email: 'anna@example.com' })).statusCode).toBe(202);
      }
      expect((await post('/v1/auth/password-reset', { email: 'anna@example.com' })).statusCode).toBe(429);
    });
  });

  describe('choosing a new password', () => {
    it('works with the link, and the new password is the one that works from then on', async () => {
      await requestReset();

      const response = await confirm(t().sentResets[0]!.token);

      expect(response.statusCode).toBe(204);
      expect((await logIn('anna@example.com', 'NewSecret456')).response.statusCode).toBe(200);
      expect((await logIn('anna@example.com', 'Secret123')).response.statusCode).toBe(401);
    });

    it('ends every session of the user, so whoever had the old password is logged out', async () => {
      const phone = (await logIn()).body.token as string;
      const laptop = (await logIn()).body.token as string;
      await requestReset();

      await confirm(t().sentResets[0]!.token);

      expect((await get('/v1/auth/me', bearer(phone))).statusCode).toBe(401);
      expect((await get('/v1/auth/me', bearer(laptop))).statusCode).toBe(401);
    });

    it('does not end the sessions of other users', async () => {
      const jan = await signedUp({ email: 'jan@example.com' });
      await requestReset();

      await confirm(t().sentResets[0]!.token);

      expect((await get('/v1/auth/me', bearer(jan))).statusCode).toBe(200);
    });

    it('works only once', async () => {
      await requestReset();
      const { token } = t().sentResets[0]!;

      expect((await confirm(token)).statusCode).toBe(204);
      const second = await confirm(token, 'Another789');

      expect(second.statusCode).toBe(400);
      expect(errorOf(second)).toMatchObject({ code: 'invalidResetToken' });
      expect((await logIn('anna@example.com', 'Another789')).response.statusCode).toBe(401);
    });

    it('lets only one of two requests with the same token through', async () => {
      await requestReset();
      const { token } = t().sentResets[0]!;

      const responses = await Promise.all([confirm(token, 'First12345'), confirm(token, 'Second12345')]);

      expect(responses.map((response) => response.statusCode).sort()).toEqual([204, 400]);
    });

    it('stops working after the time it was given', async () => {
      await requestReset();
      t().advance(60 * 60_000);

      const response = await confirm(t().sentResets[0]!.token);

      expect(response.statusCode).toBe(400);
      expect(errorOf(response).code).toBe('invalidResetToken');
    });

    it('works up to the last moment', async () => {
      await requestReset();
      t().advance(60 * 60_000 - 1);
      expect((await confirm(t().sentResets[0]!.token)).statusCode).toBe(204);
    });

    it('only works with the newest link when another was asked for', async () => {
      await requestReset();
      await requestReset();
      const [older, newer] = t().sentResets;

      expect((await confirm(older!.token)).statusCode).toBe(400);
      expect((await confirm(newer!.token)).statusCode).toBe(204);
    });

    it.each(['nonsense', 'A'.repeat(43), "' OR '1'='1"])(
      'refuses the token %p as not valid, the same way whatever is wrong with it',
      async (token) => {
        const response = await confirm(token);

        expect(response.statusCode).toBe(400);
        expect(errorOf(response).code).toBe('invalidResetToken');
      },
    );

    it('refuses an empty token as a request that is not valid', async () => {
      const response = await confirm('');
      expect(response.statusCode).toBe(400);
      expect(errorOf(response).code).toBe('validation');
    });

    it('refuses a new password that is not strong enough, and does not use up the link', async () => {
      await requestReset();
      const { token } = t().sentResets[0]!;

      for (const password of ['short1', 'onlyletters', '123456789', 'x'.repeat(129)]) {
        const response = await confirm(token, password);
        expect(response.statusCode).toBe(400);
        expect(errorOf(response).code).toBe('validation');
      }

      expect((await confirm(token, 'GoodPass123')).statusCode).toBe(204);
    });

    it('keeps the old password when the link is refused', async () => {
      await confirm('A'.repeat(43));
      expect((await logIn()).response.statusCode).toBe(200);
    });

    it('refuses fields it does not know', async () => {
      await requestReset();
      const response = await post('/v1/auth/password-reset/confirm', {
        token: t().sentResets[0]!.token,
        password: 'NewSecret456',
        email: 'jan@example.com',
      });
      expect(response.statusCode).toBe(400);
    });

    it('stores the new password as a hash too', async () => {
      await requestReset();
      await confirm(t().sentResets[0]!.token, 'NewSecret456');

      const [row] = await t().db.query<{ password_hash: string }>('SELECT password_hash FROM users');
      expect(row?.password_hash).toMatch(/^scrypt\$/);
      expect(row?.password_hash).not.toContain('NewSecret456');
    });
  });
});
