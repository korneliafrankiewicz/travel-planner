import { z } from 'zod';

import type { ApiTarget } from '@/shared/auth/apiUrl';

import { RoutingApiError, type RoutingApi, type RoutingApiErrorCode } from './types';

// The server waits up to 8 s for the routing service, so this must be longer.
const DEFAULT_TIMEOUT_MS = 15_000;

type HttpRoutingApiOptions = {
  baseUrl: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
};

const coordinate = z.object({ latitude: z.number(), longitude: z.number() });

const answerSchema = z.object({
  route: z.object({
    legs: z.array(z.object({ distanceMeters: z.number(), durationSeconds: z.number() })),
    totalMeters: z.number(),
    totalSeconds: z.number(),
    path: z.array(coordinate),
  }),
});

const errorBodySchema = z.object({ error: z.object({ code: z.string() }) });

const knownCodes: readonly string[] = ['invalidSession', 'validation', 'rateLimited'];

const codeFor = (status: number, body: unknown): RoutingApiErrorCode => {
  const parsed = errorBodySchema.safeParse(body);
  const code = parsed.success ? parsed.data.error.code : undefined;
  if (code === 'routeNotFound') {
    return 'noRoute';
  }
  if (code === 'routingUnavailable') {
    return 'unavailable';
  }
  const known = knownCodes.find((candidate) => candidate === code);
  if (known !== undefined) {
    return known as RoutingApiErrorCode;
  }
  return status === 429 ? 'rateLimited' : 'unknown';
};

export const createHttpRoutingApi = ({
  baseUrl,
  fetch: fetchOverride,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: HttpRoutingApiOptions): RoutingApi => {
  const send: typeof fetch = fetchOverride ?? ((input, init) => globalThis.fetch(input, init));

  return {
    fetchRoute: async (token, mode, points, signal) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const cancel = () => controller.abort();
      signal?.addEventListener('abort', cancel);
      let status: number;
      let text: string;
      try {
        const response = await send(`${baseUrl}/v1/routes`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ mode, points }),
          signal: controller.signal,
        });
        status = response.status;
        text = await response.text();
      } catch {
        throw new RoutingApiError('network');
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener('abort', cancel);
      }

      let body: unknown = null;
      try {
        body = text === '' ? null : JSON.parse(text);
      } catch {
        // Not JSON, e.g. an error page of a proxy. Handled below by the status.
      }
      if (status !== 200) {
        throw new RoutingApiError(codeFor(status, body));
      }
      const result = answerSchema.safeParse(body);
      if (!result.success) {
        throw new RoutingApiError('unknown');
      }
      return result.data.route;
    },
  };
};

export const selectRoutingApi = (target: ApiTarget): RoutingApi | null =>
  target.kind === 'http' ? createHttpRoutingApi({ baseUrl: target.baseUrl }) : null;
