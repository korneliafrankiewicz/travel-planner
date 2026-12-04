import { z } from 'zod';

import { AuthError, type AuthErrorCode, type AuthService } from './types';

// A password or a token is only sent in the body or the Authorization header to the configured address,
// and is never logged or put in a URL.

const DEFAULT_TIMEOUT_MS = 15_000;

type HttpAuthOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

const userSchema = z.object({ id: z.string().min(1), name: z.string(), email: z.string() });
const authResultSchema = z.object({ token: z.string().min(1), user: userSchema });
const meSchema = z.object({ user: userSchema });

const knownCodes: readonly AuthErrorCode[] = [
  'invalidCredentials',
  'emailTaken',
  'invalidSession',
  'invalidResetToken',
  'rateLimited',
];
const errorBodySchema = z.object({ error: z.object({ code: z.string() }) });

const codeFor = (status: number, body: unknown): AuthErrorCode => {
  const parsed = errorBodySchema.safeParse(body);
  const code = parsed.success ? parsed.data.error.code : undefined;
  const known = knownCodes.find((candidate) => candidate === code);
  if (known !== undefined) {
    return known;
  }
  // A limit can be hit before the server's own error body is made (for example by a proxy).
  return status === 429 ? 'rateLimited' : 'unknown';
};

type RequestOptions = {
  body?: unknown;
  token?: string;
  expectedStatus: number;
};

export const createHttpAuthService = ({
  baseUrl,
  fetch: fetchOverride,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: HttpAuthOptions): AuthService => {
  const send: typeof fetch = fetchOverride ?? ((input, init) => globalThis.fetch(input, init));

  const request = async (method: 'GET' | 'POST', path: string, options: RequestOptions): Promise<unknown> => {
    const controller = new AbortController();
    // The timer runs until the whole answer was read, so a server that sends the headers and then
    // stalls is given up on as well.
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let status: number;
    let text: string;
    try {
      const response = await send(`${baseUrl}${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(options.token !== undefined ? { Authorization: `Bearer ${options.token}` } : {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
      status = response.status;
      text = await response.text();
    } catch {
      throw new AuthError('network');
    } finally {
      clearTimeout(timer);
    }

    let body: unknown = null;
    if (text !== '') {
      try {
        body = JSON.parse(text);
      } catch {
        // Not JSON, e.g. an error page of a proxy. Handled below by the status.
      }
    }

    if (status !== options.expectedStatus) {
      throw new AuthError(codeFor(status, body));
    }
    return body;
  };

  const parse = <Schema extends z.ZodType>(schema: Schema, body: unknown): z.output<Schema> => {
    const result = schema.safeParse(body);
    if (!result.success) {
      throw new AuthError('unknown');
    }
    return result.data;
  };

  return {
    signIn: async (credentials) =>
      parse(
        authResultSchema,
        await request('POST', '/v1/auth/login', { body: credentials, expectedStatus: 200 }),
      ),

    signUp: async (input) =>
      parse(
        authResultSchema,
        await request('POST', '/v1/auth/register', { body: input, expectedStatus: 201 }),
      ),

    signOut: async (token) => {
      await request('POST', '/v1/auth/logout', { token, expectedStatus: 204 });
    },

    getUser: async (token) =>
      parse(meSchema, await request('GET', '/v1/auth/me', { token, expectedStatus: 200 })).user,

    deleteAccount: async (token, password) => {
      await request('POST', '/v1/auth/delete-account', {
        token,
        body: { password },
        expectedStatus: 204,
      });
    },

    requestPasswordReset: async (email) => {
      await request('POST', '/v1/auth/password-reset', { body: { email }, expectedStatus: 202 });
    },

    confirmPasswordReset: async (token, password) => {
      await request('POST', '/v1/auth/password-reset/confirm', {
        body: { token, password },
        expectedStatus: 204,
      });
    },
  };
};
