import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import { HttpError } from '../errors.js';
import { bearer, errorOf, type Json } from '../trips/routesTestKit.js';
import { closeTestDatabase, createTestApp, validRegistration, type TestApp } from '../test-utils/testApp.js';
import type { RoutingProvider } from './provider.js';
import { MAX_POINTS } from './schemas.js';

const points = [
  { latitude: 38.7071, longitude: -9.1457 },
  { latitude: 38.6979, longitude: -9.2062 },
];

const result = {
  legs: [{ distanceMeters: 5230, durationSeconds: 613 }],
  totalMeters: 5230,
  totalSeconds: 613,
  path: points,
};

let current: TestApp | undefined;

const setup = async (route: RoutingProvider['route'] = async () => result) => {
  const provider = { route: vi.fn(route) };
  current = await createTestApp({}, { routing: provider });
  const registered = await current.app.inject({
    method: 'POST',
    url: '/v1/auth/register',
    payload: validRegistration,
  });
  const token = (registered.json() as Json).token as string;
  const post = (payload: unknown, authorization: Record<string, string> = bearer(token)) =>
    current!.app.inject({ method: 'POST', url: '/v1/routes', payload: payload as never, headers: authorization });
  return { provider, post };
};

afterEach(async () => {
  await current?.close();
  current = undefined;
});
afterAll(closeTestDatabase);

describe('POST /v1/routes', () => {
  it('returns the route the provider found', async () => {
    const { provider, post } = await setup();

    const response = await post({ mode: 'walking', points });

    expect(response.statusCode).toBe(200);
    expect((response.json() as Json).route).toEqual(result);
    expect(provider.route).toHaveBeenCalledWith('walking', points);
  });

  it('needs a session', async () => {
    const { provider, post } = await setup();

    const response = await post({ mode: 'walking', points }, {});

    expect(response.statusCode).toBe(401);
    expect(provider.route).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown mode', { mode: 'flying', points }],
    ['one point', { mode: 'walking', points: points.slice(0, 1) }],
    ['too many points', { mode: 'walking', points: Array.from({ length: MAX_POINTS + 1 }, () => points[0]) }],
    ['a latitude out of range', { mode: 'walking', points: [points[0], { latitude: 91, longitude: 0 }] }],
    ['an extra field', { mode: 'walking', points, extra: true }],
    ['no body', undefined],
  ])('is a 400 for %s, without calling the provider', async (_name, body) => {
    const { provider, post } = await setup();

    const response = await post(body);

    expect(response.statusCode).toBe(400);
    expect(errorOf(response).code).toBe('validation');
    expect(provider.route).not.toHaveBeenCalled();
  });

  it('passes on "no route" as a 422 and "unavailable" as a 503', async () => {
    const missing = await setup(async () => {
      throw new HttpError(422, 'routeNotFound', 'No route was found between these places');
    });
    expect((await missing.post({ mode: 'driving', points })).statusCode).toBe(422);
    await current?.close();

    const down = await setup(async () => {
      throw new HttpError(503, 'routingUnavailable', 'Routes are not available right now');
    });
    const response = await down.post({ mode: 'driving', points });
    expect(response.statusCode).toBe(503);
    expect(errorOf(response).code).toBe('routingUnavailable');
  });

  it('limits one client to 20 requests a minute', async () => {
    const { post } = await setup();

    const statuses: number[] = [];
    for (let index = 0; index < 21; index += 1) {
      statuses.push((await post({ mode: 'walking', points })).statusCode);
    }

    expect(statuses.slice(0, 20).every((status) => status === 200)).toBe(true);
    expect(statuses[20]).toBe(429);
  });
});
