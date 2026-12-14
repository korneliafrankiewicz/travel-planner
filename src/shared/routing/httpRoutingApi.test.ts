import { createHttpRoutingApi, selectRoutingApi } from './httpRoutingApi';
import { RoutingApiError, type RoutingApiErrorCode } from './types';

const points = [
  { latitude: 38.7071, longitude: -9.1365 },
  { latitude: 38.6916, longitude: -9.216 },
];

const route = {
  legs: [{ distanceMeters: 7000, durationSeconds: 5000 }],
  totalMeters: 7000,
  totalSeconds: 5000,
  path: points,
};

const answer = (body: unknown, status = 200) =>
  Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));

const api = (fetchMock: jest.Mock, timeoutMs?: number) =>
  createHttpRoutingApi({ baseUrl: 'https://api.test', fetch: fetchMock as unknown as typeof fetch, timeoutMs });

const codeOf = async (promise: Promise<unknown>): Promise<RoutingApiErrorCode | undefined> => {
  try {
    await promise;
  } catch (error) {
    return error instanceof RoutingApiError ? error.code : undefined;
  }
  return undefined;
};

describe('createHttpRoutingApi', () => {
  it('posts the mode and places with the token in a header and returns the route', async () => {
    const fetchMock = jest.fn(() => answer({ route }));

    const result = await api(fetchMock).fetchRoute('tok', 'walking', points);

    expect(result).toEqual(route);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/v1/routes');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok' });
    expect(JSON.parse(init.body as string)).toEqual({ mode: 'walking', points });
    expect(url).not.toContain('tok');
  });

  it.each([
    [422, 'routeNotFound', 'noRoute'],
    [503, 'routingUnavailable', 'unavailable'],
    [401, 'invalidSession', 'invalidSession'],
    [400, 'validation', 'validation'],
    [429, 'rateLimited', 'rateLimited'],
  ])('maps %i %s to %s', async (status, code, expected) => {
    const fetchMock = jest.fn(() => answer({ error: { code, message: 'x' } }, status));

    expect(await codeOf(api(fetchMock).fetchRoute('t', 'driving', points))).toBe(expected);
  });

  it('treats a 429 without a body as rate limited and other failures as unknown', async () => {
    expect(await codeOf(api(jest.fn(() => answer('', 429))).fetchRoute('t', 'walking', points))).toBe('rateLimited');
    expect(await codeOf(api(jest.fn(() => answer('<html>', 502))).fetchRoute('t', 'walking', points))).toBe('unknown');
  });

  it('is "network" when the request fails', async () => {
    const fetchMock = jest.fn(() => Promise.reject(new TypeError('offline')));

    expect(await codeOf(api(fetchMock).fetchRoute('t', 'walking', points))).toBe('network');
  });

  it('is "unknown" when a good answer has an unexpected shape', async () => {
    expect(await codeOf(api(jest.fn(() => answer({ route: { legs: 1 } }))).fetchRoute('t', 'walking', points))).toBe(
      'unknown',
    );
  });

  it('stops when the caller aborts', async () => {
    const fetchMock = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const controller = new AbortController();

    const pending = codeOf(api(fetchMock).fetchRoute('t', 'walking', points, controller.signal));
    controller.abort();

    expect(await pending).toBe('network');
  });
});

describe('selectRoutingApi', () => {
  it('is only available with a real server', () => {
    expect(selectRoutingApi({ kind: 'fake' })).toBeNull();
    expect(selectRoutingApi({ kind: 'http', baseUrl: 'https://api.test' })).not.toBeNull();
  });
});
