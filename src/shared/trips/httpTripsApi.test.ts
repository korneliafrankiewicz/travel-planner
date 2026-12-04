import { createHttpTripsApi } from './httpTripsApi';
import { TripsApiError, type RemoteStop, type RemoteTrip, type TripsApiErrorCode } from './types';

const BASE = 'https://api.example.com';

const trip: RemoteTrip = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'Lisbon',
  destination: 'Lisbon, Portugal',
  notes: '',
  startDate: '2026-12-13',
  endDate: '2026-12-15',
  updatedAt: '2026-12-03T10:00:00.000Z',
  deleted: false,
};

const stop: RemoteStop = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  tripId: trip.id,
  date: '2026-12-13',
  type: 'meal',
  title: 'Dinner',
  startTime: '19:30',
  durationMin: 90,
  notes: '',
  url: '',
  coordinates: { latitude: 38.7, longitude: -9.1 },
  updatedAt: '2026-12-03T10:00:00.000Z',
  deleted: false,
};

const { id: _tripId, deleted: _tripDeleted, ...tripPayload } = trip;
const { id: _stopId, deleted: _stopDeleted, ...stopPayload } = stop;

// Only what the client reads of an answer: its status and its text.
type Answer = { status: number; text: () => Promise<string> };
const answer = (status: number, body?: unknown): Answer => ({
  status,
  text: async () => (body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body)),
});
const errorAnswer = (status: number, code: string) => answer(status, { error: { code, message: 'x' } });

const apiWith = (...answers: (Answer | Error)[]) => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchMock = jest.fn(async (input: unknown, init?: RequestInit) => {
    calls.push({ url: String(input), init: init ?? {} });
    const next = answers.shift() ?? answer(500);
    if (next instanceof Error) {
      throw next;
    }
    return next as unknown as Response;
  });
  return { api: createHttpTripsApi({ baseUrl: BASE, fetch: fetchMock as unknown as typeof fetch }), calls };
};

const failureOf = async (action: Promise<unknown>): Promise<unknown> => {
  try {
    await action;
  } catch (error) {
    return error;
  }
  return null;
};

const headersOf = (init: RequestInit) => init.headers as Record<string, string>;

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('the requests', () => {
  it('save a trip: PUT /v1/trips/:id with the trip as JSON and the token', async () => {
    const { api, calls } = apiWith(answer(200, { trip }));

    const saved = await api.putTrip('the-token', trip.id, tripPayload);

    expect(saved).toEqual(trip);
    expect(calls[0]!.url).toBe(`${BASE}/v1/trips/${trip.id}`);
    expect(calls[0]!.init.method).toBe('PUT');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual(tripPayload);
    expect(headersOf(calls[0]!.init)).toMatchObject({
      Authorization: 'Bearer the-token',
      'Content-Type': 'application/json',
    });
  });

  it('delete a trip: DELETE /v1/trips/:id with the time of the deletion in the query', async () => {
    const { api, calls } = apiWith(answer(200, { trip: { ...trip, deleted: true } }));

    const result = await api.deleteTrip('t', trip.id, '2026-12-03T10:05:00.000Z');

    expect(result.deleted).toBe(true);
    expect(calls[0]!.url).toBe(`${BASE}/v1/trips/${trip.id}?updatedAt=2026-12-03T10%3A05%3A00.000Z`);
    expect(calls[0]!.init.method).toBe('DELETE');
    expect(calls[0]!.init.body).toBeUndefined();
  });

  it('save and delete a stop', async () => {
    const { api, calls } = apiWith(answer(200, { stop }), answer(200, { stop: { ...stop, deleted: true } }));

    expect(await api.putStop('t', stop.id, stopPayload)).toEqual(stop);
    expect((await api.deleteStop('t', stop.id, '2026-12-03T10:05:00.000Z')).deleted).toBe(true);

    expect(calls[0]!.url).toBe(`${BASE}/v1/stops/${stop.id}`);
    expect(calls[0]!.init.method).toBe('PUT');
    expect(calls[1]!.url).toContain(`/v1/stops/${stop.id}?updatedAt=`);
    expect(calls[1]!.init.method).toBe('DELETE');
  });

  it('a stop without a place is sent and read with null coordinates', async () => {
    const { api, calls } = apiWith(answer(200, { stop: { ...stop, coordinates: null } }));

    const saved = await api.putStop('t', stop.id, { ...stopPayload, coordinates: null });

    expect(saved.coordinates).toBeNull();
    expect(JSON.parse(calls[0]!.init.body as string).coordinates).toBeNull();
  });

  it('ask for the changes: GET /v1/sync, with the time to start from when there is one', async () => {
    const changes = { trips: [trip], stops: [stop], syncedAt: '2026-12-03T10:20:00.000Z' };
    const { api, calls } = apiWith(answer(200, changes), answer(200, changes));

    expect(await api.changesSince('t', null)).toEqual(changes);
    await api.changesSince('t', '2026-12-03T10:00:00.000Z');

    expect(calls[0]!.url).toBe(`${BASE}/v1/sync`);
    expect(calls[1]!.url).toBe(`${BASE}/v1/sync?since=2026-12-03T10%3A00%3A00.000Z`);
    expect(calls[1]!.init.method).toBe('GET');
  });

  it('put an id into the path safely', async () => {
    const { api, calls } = apiWith(answer(200, { trip }));

    await api.putTrip('t', 'a/b?c', tripPayload);

    expect(calls[0]!.url).toBe(`${BASE}/v1/trips/a%2Fb%3Fc`);
  });
});

describe('the errors of the server', () => {
  const cases: [string, number, string, TripsApiErrorCode][] = [
    ['a session that is not valid', 401, 'invalidSession', 'invalidSession'],
    ['input that is not valid', 400, 'validation', 'validation'],
    ['a trip that is not found', 404, 'notFound', 'notFound'],
    ['the limit of trips', 409, 'limitReached', 'limitReached'],
    ['too many requests', 429, 'rateLimited', 'rateLimited'],
    ['a failure of the server', 500, 'internal', 'unknown'],
    ['a code that is not known', 400, 'somethingNew', 'unknown'],
  ];

  it.each(cases)('%s becomes the code "%s" -> %s', async (_name, status, code, expected) => {
    const { api } = apiWith(errorAnswer(status, code));
    expect(await failureOf(api.putTrip('t', trip.id, tripPayload))).toMatchObject({ code: expected });
  });

  it('is a TripsApiError that says nothing of the request', async () => {
    const { api } = apiWith(answer(401, { error: { code: 'invalidSession', message: 'token abc is bad' } }));

    const error = (await failureOf(api.changesSince('secret-token', null))) as Error;

    expect(error).toBeInstanceOf(TripsApiError);
    expect(error.message).toBe('invalidSession');
    expect(error.message).not.toContain('secret-token');
    expect(error.message).not.toContain('abc');
  });

  it('treats a 429 without a body of ours as rateLimited (a proxy may answer it)', async () => {
    const { api } = apiWith(answer(429, '<html>slow down</html>'));
    expect(await failureOf(api.changesSince('t', null))).toMatchObject({ code: 'rateLimited' });
  });

  it('treats a status that is not 200 as a failure, even with a good body', async () => {
    const { api } = apiWith(answer(201, { trip }));
    expect(await failureOf(api.putTrip('t', trip.id, tripPayload))).toMatchObject({ code: 'unknown' });
  });
});

describe('answers that are not what was expected', () => {
  it.each([
    ['an empty body', answer(200)],
    ['text that is not JSON', answer(200, '<html>')],
    ['a trip with a field missing', answer(200, { trip: { ...trip, title: undefined } })],
    ['a wrong key', answer(200, { stop: trip })],
  ])('%s is "unknown"', async (_name, response) => {
    const { api } = apiWith(response);
    expect(await failureOf(api.putTrip('t', trip.id, tripPayload))).toMatchObject({ code: 'unknown' });
  });
});

describe('a stop that is not valid', () => {
  it('is "unknown", for example a type the app does not know', async () => {
    const { api } = apiWith(answer(200, { stop: { ...stop, type: 'museum' } }));
    expect(await failureOf(api.putStop('t', stop.id, stopPayload))).toMatchObject({ code: 'unknown' });
  });
});

describe('the network', () => {
  it('a failed connection is "network"', async () => {
    const { api } = apiWith(new TypeError('Network request failed'));
    expect(await failureOf(api.changesSince('t', null))).toMatchObject({ code: 'network' });
  });

  it('gives up after the timeout, also when the body never arrives', async () => {
    jest.useFakeTimers();
    const hang = jest.fn(
      (_input: unknown, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const api = createHttpTripsApi({ baseUrl: BASE, fetch: hang as unknown as typeof fetch, timeoutMs: 1000 });

    const result = failureOf(api.changesSince('t', null));
    await jest.advanceTimersByTimeAsync(1001);

    expect(await result).toMatchObject({ code: 'network' });
  });
});
