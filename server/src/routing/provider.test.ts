import { describe, expect, it, vi } from 'vitest';

import { HttpError } from '../errors.js';
import { createOrsProvider } from './provider.js';

const points = [
  { latitude: 38.7071, longitude: -9.1457 },
  { latitude: 38.6979, longitude: -9.2062 },
  { latitude: 38.6916, longitude: -9.2160 },
];

const okBody = {
  features: [
    {
      properties: {
        segments: [
          { distance: 5230.4, duration: 612.6 },
          { distance: 1200.2, duration: 150.1 },
        ],
      },
      geometry: {
        coordinates: [
          [-9.1457123, 38.7071123],
          [-9.2062, 38.6979],
          [-9.216, 38.6916],
        ],
      },
    },
  ],
};

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const build = (fetchImpl: typeof fetch, options: { apiKey?: string } = { apiKey: 'secret-key' }) =>
  createOrsProvider({ apiKey: options.apiKey, baseUrl: 'https://ors.test', timeoutMs: 1000, fetch: fetchImpl });

const failureOf = async (promise: Promise<unknown>): Promise<HttpError> => {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(HttpError);
  return error as HttpError;
};

describe('createOrsProvider', () => {
  it('asks for the walking profile with longitude first and the key in a header', async () => {
    const fetchMock = vi.fn(() => json(okBody));

    await build(fetchMock as unknown as typeof fetch).route('walking', points);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://ors.test/v2/directions/foot-walking/geojson');
    expect(init.headers).toMatchObject({ Authorization: 'secret-key' });
    expect(JSON.parse(init.body as string)).toMatchObject({
      coordinates: [
        [-9.1457, 38.7071],
        [-9.2062, 38.6979],
        [-9.216, 38.6916],
      ],
    });
    expect(url).not.toContain('secret-key');
  });

  it('uses the car profile for driving', async () => {
    const fetchMock = vi.fn(() => json(okBody));

    await build(fetchMock as unknown as typeof fetch).route('driving', points);

    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toContain('/driving-car/');
  });

  it('returns rounded legs, totals and a path of rounded latitude and longitude', async () => {
    const result = await build((() => json(okBody)) as unknown as typeof fetch).route('walking', points);

    expect(result.legs).toEqual([
      { distanceMeters: 5230, durationSeconds: 613 },
      { distanceMeters: 1200, durationSeconds: 150 },
    ]);
    expect(result.totalMeters).toBe(6430);
    expect(result.totalSeconds).toBe(763);
    expect(result.path[0]).toEqual({ latitude: 38.70711, longitude: -9.14571 });
    expect(result.path).toHaveLength(3);
  });

  it.each([404, 400])('is "no route" when the provider answers %i', async (status) => {
    const error = await failureOf(build((() => json({}, status)) as unknown as typeof fetch).route('walking', points));

    expect(error).toMatchObject({ statusCode: 422, code: 'routeNotFound' });
  });

  it.each([401, 403, 429, 500, 503])('is "unavailable" when the provider answers %i', async (status) => {
    const error = await failureOf(build((() => json({}, status)) as unknown as typeof fetch).route('walking', points));

    expect(error).toMatchObject({ statusCode: 503, code: 'routingUnavailable' });
  });

  it('is "unavailable" when the provider cannot be reached or is too slow', async () => {
    const error = await failureOf(
      build((() => Promise.reject(new TypeError('network'))) as unknown as typeof fetch).route('walking', points),
    );

    expect(error).toMatchObject({ statusCode: 503, code: 'routingUnavailable' });
  });

  it.each([
    ['not JSON', () => Promise.resolve(new Response('<html>', { status: 200 }))],
    ['an unknown shape', () => json({ features: [{}] })],
    ['the wrong number of legs', () => json({ features: [{ ...okBody.features[0], properties: { segments: [{ distance: 1, duration: 1 }] } }] })],
  ])('is "unavailable" when the answer is %s', async (_name, answer) => {
    const error = await failureOf(build(answer as unknown as typeof fetch).route('walking', points));

    expect(error).toMatchObject({ code: 'routingUnavailable' });
  });

  it('is "unavailable" without a key, and never calls the provider', async () => {
    const fetchMock = vi.fn();

    const error = await failureOf(build(fetchMock as unknown as typeof fetch, {}).route('walking', points));

    expect(error).toMatchObject({ code: 'routingUnavailable' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('createOrsProvider logging', () => {
  it('logs why it failed, without the key or the places', async () => {
    const warn = vi.fn();
    const provider = createOrsProvider({
      apiKey: 'secret-key',
      baseUrl: 'https://ors.test',
      timeoutMs: 1000,
      log: { warn },
      fetch: (() => json({}, 403)) as unknown as typeof fetch,
    });

    await failureOf(provider.route('walking', points));

    expect(warn).toHaveBeenCalledWith({ status: 403, mode: 'walking' }, expect.any(String));
    expect(JSON.stringify(warn.mock.calls)).not.toContain('secret-key');
    expect(JSON.stringify(warn.mock.calls)).not.toContain('38.7');
  });
});
