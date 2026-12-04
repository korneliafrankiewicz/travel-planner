import { z } from 'zod';

import {
  TripsApiError,
  type TripsApi,
  type TripsApiErrorCode,
} from './types';

// The trips API that talks to the back end in `server/` (see docs/api.md). Every answer is checked
// before it is used. A token is only ever sent in the Authorization header of a request to the
// configured address, and is never logged or put in a URL.

const DEFAULT_TIMEOUT_MS = 15_000;

type HttpTripsApiOptions = {
  // The address of the server, without a trailing slash (see `resolveApiTarget`).
  baseUrl: string;
  // Replaces `fetch`; tests use it.
  fetch?: typeof fetch;
  // How long to wait for an answer before giving up.
  timeoutMs?: number;
};

const tripSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  destination: z.string(),
  notes: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  updatedAt: z.string(),
  deleted: z.boolean(),
});

const stopSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  date: z.string(),
  type: z.enum(['lodging', 'meal', 'attraction', 'other']),
  title: z.string(),
  startTime: z.string(),
  durationMin: z.number(),
  notes: z.string(),
  url: z.string(),
  coordinates: z.object({ latitude: z.number(), longitude: z.number() }).nullable(),
  updatedAt: z.string(),
  deleted: z.boolean(),
});

const tripAnswer = z.object({ trip: tripSchema });
const stopAnswer = z.object({ stop: stopSchema });
const changesAnswer = z.object({
  trips: z.array(tripSchema),
  stops: z.array(stopSchema),
  syncedAt: z.string(),
});

// The codes of the server that the app tells apart. Anything else is "unknown".
const knownCodes: readonly TripsApiErrorCode[] = [
  'invalidSession',
  'validation',
  'notFound',
  'limitReached',
  'rateLimited',
];
const errorBodySchema = z.object({ error: z.object({ code: z.string() }) });

const codeFor = (status: number, body: unknown): TripsApiErrorCode => {
  const parsed = errorBodySchema.safeParse(body);
  const code = parsed.success ? parsed.data.error.code : undefined;
  const known = knownCodes.find((candidate) => candidate === code);
  if (known !== undefined) {
    return known;
  }
  // A limit can be hit before the server's own error body is made (for example by a proxy).
  return status === 429 ? 'rateLimited' : 'unknown';
};

type Method = 'GET' | 'PUT' | 'DELETE';

export const createHttpTripsApi = ({
  baseUrl,
  fetch: fetchOverride,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: HttpTripsApiOptions): TripsApi => {
  const send: typeof fetch = fetchOverride ?? ((input, init) => globalThis.fetch(input, init));

  // Sends a request and gives back the checked body of the answer. Every call of this API answers
  // 200; anything else is a failure.
  const request = async <Schema extends z.ZodType>(
    method: Method,
    path: string,
    token: string,
    schema: Schema,
    body?: unknown,
  ): Promise<z.output<Schema>> => {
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
          Authorization: `Bearer ${token}`,
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      status = response.status;
      text = await response.text();
    } catch {
      // No connection, a refused connection, or no answer in time.
      throw new TripsApiError('network');
    } finally {
      clearTimeout(timer);
    }

    let parsedBody: unknown = null;
    if (text !== '') {
      try {
        parsedBody = JSON.parse(text);
      } catch {
        // Not JSON, e.g. an error page of a proxy. Handled below by the status.
      }
    }
    if (status !== 200) {
      throw new TripsApiError(codeFor(status, parsedBody));
    }
    // An answer in another shape is a mistake of the server (or something in between).
    const result = schema.safeParse(parsedBody);
    if (!result.success) {
      throw new TripsApiError('unknown');
    }
    return result.data;
  };

  const idPath = (kind: 'trips' | 'stops', id: string) => `/v1/${kind}/${encodeURIComponent(id)}`;
  const withTime = (path: string, at: string) => `${path}?updatedAt=${encodeURIComponent(at)}`;

  return {
    putTrip: async (token, id, trip) =>
      (await request('PUT', idPath('trips', id), token, tripAnswer, trip)).trip,

    deleteTrip: async (token, id, at) =>
      (await request('DELETE', withTime(idPath('trips', id), at), token, tripAnswer)).trip,

    putStop: async (token, id, stop) =>
      (await request('PUT', idPath('stops', id), token, stopAnswer, stop)).stop,

    deleteStop: async (token, id, at) =>
      (await request('DELETE', withTime(idPath('stops', id), at), token, stopAnswer)).stop,

    changesSince: (token, since) =>
      request(
        'GET',
        since === null ? '/v1/sync' : `/v1/sync?since=${encodeURIComponent(since)}`,
        token,
        changesAnswer,
      ),
  };
};
