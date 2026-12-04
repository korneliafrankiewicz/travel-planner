import { describe, expect, it } from 'vitest';
import { bearer, useTestServer } from './routesTestKit.js';

const { t, replace, post, get, register } = useTestServer();

describe('the log', () => {
  it('never holds a password, a session token, a reset token or the authorization header', async () => {
    await t().close();
    await replace({}, { captureLogs: true });

    const registered = await register({ password: 'LogCheck-Secret-123' });
    const token = registered.body.token as string;
    await get('/v1/auth/me', bearer(token));
    await post('/v1/auth/login', { email: 'anna@example.com', password: 'Wrong-Secret-456' });
    await post('/v1/auth/password-reset', { email: 'anna@example.com' });
    await t().auth.settled();
    const resetToken = t().sentResets[0]!.token;
    await post('/v1/auth/password-reset/confirm', { token: resetToken, password: 'Reset-Secret-789' });
    await post('/v1/auth/logout', undefined, bearer(token));

    const everything = t().logs.join('\n');
    expect(t().logs.length).toBeGreaterThan(0);
    for (const secret of [
      'LogCheck-Secret-123',
      'Wrong-Secret-456',
      'Reset-Secret-789',
      token,
      resetToken,
      'authorization',
      'Bearer',
    ]) {
      expect(everything).not.toContain(secret);
    }
  });
});
