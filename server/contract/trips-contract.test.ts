// The app's REAL trips client (src/shared/trips/httpTripsApi.ts) against the REAL server code. If
// the server changes an answer or a rule and the app does not, this test fails. No network port is
// opened: see `inMemoryFetch`.

import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createHttpAuthService } from '../../src/shared/auth/httpAuthService';
import { createHttpTripsApi } from '../../src/shared/trips/httpTripsApi';
import { TripsApiError, type StopPayload, type TripPayload, type TripsApi } from '../../src/shared/trips/types';
import { closeTestDatabase, createTestApp, type TestApp } from '../src/test-utils/testApp.js';
import { inMemoryFetch } from './inMemoryFetch';

const ORIGIN = 'http://api.test';
const TRIP = '11111111-1111-4111-8111-111111111111';
const STOP = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

// Times before the clock of the test app (2026-12-01T12:00:00Z).
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 11, 0) + minutes * 60_000).toISOString();

const tripPayload = (overrides: Partial<TripPayload> = {}): TripPayload => ({
  title: 'Lisbon city break',
  destination: 'Lisbon, Portugal',
  notes: '',
  startDate: '2026-12-13',
  endDate: '2026-12-15',
  updatedAt: at(0),
  ...overrides,
});

const stopPayload = (overrides: Partial<StopPayload> = {}): StopPayload => ({
  tripId: TRIP,
  date: '2026-12-13',
  type: 'meal',
  title: 'Dinner',
  startTime: '19:30',
  durationMin: 90,
  notes: '',
  url: 'https://example.com/dinner',
  coordinates: { latitude: 38.7071, longitude: -9.1457 },
  updatedAt: at(0),
  ...overrides,
});

let t: TestApp;
let api: TripsApi;
let signUp: (email: string) => Promise<string>;

beforeEach(async () => {
  t = await createTestApp();
  const fetchToServer = inMemoryFetch(t.app);
  api = createHttpTripsApi({ baseUrl: ORIGIN, fetch: fetchToServer, timeoutMs: 5000 });
  const auth = createHttpAuthService({ baseUrl: ORIGIN, fetch: fetchToServer, timeoutMs: 5000 });
  signUp = async (email) => (await auth.signUp({ name: 'Anna Nowak', email, password: 'Secret123' })).token;
});

afterEach(async () => {
  await t.close();
});

afterAll(closeTestDatabase);

const failureOf = async (action: Promise<unknown>): Promise<unknown> => {
  try {
    await action;
  } catch (error) {
    return error;
  }
  return null;
};

describe("the app's trips client against the server", () => {
  it('saves a trip and a stop, and reads them back in the shape the app expects', async () => {
    const token = await signUp('anna@example.com');

    const trip = await api.putTrip(token, TRIP, tripPayload());
    const stop = await api.putStop(token, STOP, stopPayload());

    expect(trip).toEqual({ id: TRIP, ...tripPayload(), deleted: false });
    expect(stop).toEqual({ id: STOP, ...stopPayload(), deleted: false });
    const changes = await api.changesSince(token, null);
    expect(changes.trips).toEqual([trip]);
    expect(changes.stops).toEqual([stop]);
    expect(changes.syncedAt).toBe('2026-12-01T12:00:00.000Z');
  });

  it('saves a stop without a place', async () => {
    const token = await signUp('anna@example.com');
    await api.putTrip(token, TRIP, tripPayload());

    const stop = await api.putStop(token, STOP, stopPayload({ coordinates: null, url: '' }));

    expect(stop).toMatchObject({ coordinates: null, url: '' });
  });

  it('gets only what changed since a time, deleted records included', async () => {
    const token = await signUp('anna@example.com');
    await api.putTrip(token, TRIP, tripPayload());
    const { syncedAt } = await api.changesSince(token, null);
    t.advance(60_000);

    await api.putStop(token, STOP, stopPayload());
    const deleted = await api.deleteTrip(token, TRIP, at(30));

    expect(deleted).toMatchObject({ id: TRIP, deleted: true });
    const changes = await api.changesSince(token, syncedAt);
    expect(changes.trips).toEqual([expect.objectContaining({ id: TRIP, deleted: true })]);
    expect(changes.stops).toEqual([expect.objectContaining({ id: STOP, deleted: true })]);
  });

  it('answers with the saved version when the change is older', async () => {
    const token = await signUp('anna@example.com');
    await api.putTrip(token, TRIP, tripPayload({ title: 'New', updatedAt: at(10) }));

    const result = await api.putTrip(token, TRIP, tripPayload({ title: 'Old', updatedAt: at(1) }));

    expect(result).toMatchObject({ title: 'New', updatedAt: at(10) });
  });

  it('deletes a stop', async () => {
    const token = await signUp('anna@example.com');
    await api.putTrip(token, TRIP, tripPayload());
    await api.putStop(token, STOP, stopPayload());

    expect(await api.deleteStop(token, STOP, at(5))).toMatchObject({ id: STOP, deleted: true });
  });

  it('turns the errors of the server into the codes the app knows', async () => {
    const anna = await signUp('anna@example.com');
    const jan = await signUp('jan@example.com');
    await api.putTrip(anna, TRIP, tripPayload());

    const errors = await Promise.all([
      failureOf(api.putTrip('A'.repeat(43), TRIP, tripPayload())),
      failureOf(api.putTrip(anna, TRIP, tripPayload({ endDate: '2026-12-01' }))),
      failureOf(api.putTrip(jan, TRIP, tripPayload({ updatedAt: at(30) }))),
      failureOf(api.deleteTrip(anna, '22222222-2222-4222-8222-222222222222', at(1))),
      failureOf(api.putStop(anna, STOP, stopPayload({ tripId: '22222222-2222-4222-8222-222222222222' }))),
    ]);

    expect(errors.every((error) => error instanceof TripsApiError)).toBe(true);
    expect(errors.map((error) => (error as TripsApiError).code)).toEqual([
      'invalidSession',
      'validation',
      'notFound',
      'notFound',
      'notFound',
    ]);
  });

  it("does not show one user's trips to another", async () => {
    const anna = await signUp('anna@example.com');
    const jan = await signUp('jan@example.com');
    await api.putTrip(anna, TRIP, tripPayload());

    expect((await api.changesSince(jan, null)).trips).toEqual([]);
  });
});
