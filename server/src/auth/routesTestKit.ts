import { afterAll, afterEach, beforeEach } from 'vitest';

import {
  closeTestDatabase,
  createTestApp,
  validRegistration,
  type TestApp,
} from '../test-utils/testApp.js';

export type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

export const errorOf = (response: { json: () => unknown }) => (response.json() as Json).error as Json;

export const useTestServer = () => {
  let t: TestApp;

  beforeEach(async () => {
    t = await createTestApp();
  });

  afterEach(async () => {
    await t.close();
  });

  afterAll(closeTestDatabase);

  const replace = async (...args: Parameters<typeof createTestApp>) => {
    t = await createTestApp(...args);
  };

  const post = (url: string, payload?: unknown, headers: Record<string, string> = {}) =>
    t.app.inject({ method: 'POST', url, payload: payload as never, headers });
  const get = (url: string, headers: Record<string, string> = {}) =>
    t.app.inject({ method: 'GET', url, headers });

  const register = async (overrides: Record<string, unknown> = {}) => {
    const response = await post('/v1/auth/register', { ...validRegistration, ...overrides });
    return { response, body: response.json() as Json };
  };

  const logIn = async (email = validRegistration.email, password = validRegistration.password) => {
    const response = await post('/v1/auth/login', { email, password });
    return { response, body: response.json() as Json };
  };

  const signedUp = async (overrides: Record<string, unknown> = {}): Promise<string> =>
    (await register(overrides)).body.token as string;

  return { t: () => t, replace, post, get, register, logIn, signedUp };
};
