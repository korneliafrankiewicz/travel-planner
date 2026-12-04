import { afterAll, afterEach, beforeEach } from 'vitest';

import { closeTestDatabase, createTestApp, validRegistration, type TestApp } from '../test-utils/testApp.js';

export type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

export const ids = {
  trip: '11111111-1111-4111-8111-111111111111',
  trip2: '22222222-2222-4222-8222-222222222222',
  stop: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  stop2: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
};

// An hour before the clock of the test app (2026-12-01T12:00:00Z), plus some minutes.
export const at = (minutes: number) =>
  new Date(Date.UTC(2026, 11, 1, 11, 0) + minutes * 60_000).toISOString();

export const tripBody = (overrides: Record<string, unknown> = {}) => ({
  title: 'Lisbon city break',
  destination: 'Lisbon, Portugal',
  notes: '',
  startDate: '2026-12-13',
  endDate: '2026-12-15',
  updatedAt: at(0),
  ...overrides,
});

export const stopBody = (overrides: Record<string, unknown> = {}) => ({
  tripId: ids.trip,
  date: '2026-12-13',
  type: 'meal',
  title: 'Dinner',
  startTime: '19:30',
  durationMin: 90,
  notes: '',
  url: '',
  coordinates: { latitude: 38.7071, longitude: -9.1457 },
  updatedAt: at(0),
  ...overrides,
});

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

  const call = (method: 'GET' | 'PUT' | 'DELETE', url: string, token?: string, payload?: unknown) =>
    t.app.inject({
      method,
      url,
      payload: payload as never,
      headers: token === undefined ? {} : bearer(token),
    });

  const signUp = async (email = validRegistration.email): Promise<string> => {
    const response = await t.app.inject({
      method: 'POST',
      url: '/v1/auth/register',
      payload: { ...validRegistration, email },
    });
    return (response.json() as Json).token as string;
  };

  const putTrip = (token: string, body = tripBody(), id = ids.trip) => call('PUT', `/v1/trips/${id}`, token, body);
  const putStop = (token: string, body = stopBody(), id = ids.stop) => call('PUT', `/v1/stops/${id}`, token, body);

  return { t: () => t, call, signUp, putTrip, putStop };
};
