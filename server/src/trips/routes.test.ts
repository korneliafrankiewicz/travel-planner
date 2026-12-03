import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { closeTestDatabase, createTestApp, validRegistration, type TestApp } from '../test-utils/testApp.js';
import { MAX_STOPS_PER_TRIP, MAX_TRIPS_PER_USER } from './schemas.js';

let t: TestApp;

beforeEach(async () => {
  t = await createTestApp();
});

afterEach(async () => {
  await t.close();
});

afterAll(closeTestDatabase);

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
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

const ids = {
  trip: '11111111-1111-4111-8111-111111111111',
  trip2: '22222222-2222-4222-8222-222222222222',
  stop: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  stop2: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
};

// An hour before the clock of the test app (2026-12-01T12:00:00Z), plus some minutes.
const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 11, 0) + minutes * 60_000).toISOString();

const tripBody = (overrides: Record<string, unknown> = {}) => ({
  title: 'Lisbon city break',
  destination: 'Lisbon, Portugal',
  notes: '',
  startDate: '2026-12-13',
  endDate: '2026-12-15',
  updatedAt: at(0),
  ...overrides,
});

const stopBody = (overrides: Record<string, unknown> = {}) => ({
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

const putTrip = (token: string, body = tripBody(), id = ids.trip) => call('PUT', `/v1/trips/${id}`, token, body);
const putStop = (token: string, body = stopBody(), id = ids.stop) => call('PUT', `/v1/stops/${id}`, token, body);
const errorOf = (response: { json: () => unknown }) => (response.json() as Json).error as Json;

describe('PUT /v1/trips/:id', () => {
  it('creates a trip and answers with it', async () => {
    const token = await signUp();

    const response = await putTrip(token);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      trip: {
        id: ids.trip,
        title: 'Lisbon city break',
        destination: 'Lisbon, Portugal',
        notes: '',
        startDate: '2026-12-13',
        endDate: '2026-12-15',
        updatedAt: at(0),
        deleted: false,
      },
    });
  });

  it('replaces the trip when sent again with a newer time, and the same body twice changes nothing', async () => {
    const token = await signUp();
    await putTrip(token);
    await putTrip(token);

    const response = await putTrip(token, tripBody({ title: 'Lisbon and Sintra', updatedAt: at(5) }));

    expect((response.json() as Json).trip).toMatchObject({ title: 'Lisbon and Sintra', updatedAt: at(5) });
    expect(await t.db.query('SELECT 1 FROM trips')).toHaveLength(1);
  });

  it('keeps the newer saved trip when an older change arrives, and answers with the saved one', async () => {
    const token = await signUp();
    await putTrip(token, tripBody({ title: 'New', updatedAt: at(10) }));

    const response = await putTrip(token, tripBody({ title: 'Old', updatedAt: at(1) }));

    expect(response.statusCode).toBe(200);
    expect((response.json() as Json).trip).toMatchObject({ title: 'New', updatedAt: at(10) });
  });

  it('takes a change dated in the future as made now', async () => {
    const token = await signUp();

    const response = await putTrip(token, tripBody({ updatedAt: '2030-01-01T00:00:00.000Z' }));

    expect((response.json() as Json).trip.updatedAt).toBe('2026-12-01T12:00:00.000Z');
  });

  it('brings a deleted trip back when the change is newer than the deletion', async () => {
    const token = await signUp();
    await putTrip(token);
    await call('DELETE', `/v1/trips/${ids.trip}?updatedAt=${at(5)}`, token);

    const response = await putTrip(token, tripBody({ updatedAt: at(8) }));

    expect((response.json() as Json).trip).toMatchObject({ deleted: false, updatedAt: at(8) });
  });

  it('does not let a user touch the trip of another: it looks like a trip that does not exist', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);

    const response = await putTrip(jan, tripBody({ title: 'Mine now', updatedAt: at(30) }));

    expect(response.statusCode).toBe(404);
    expect(errorOf(response).code).toBe('notFound');
    expect(await t.db.query("SELECT 1 FROM trips WHERE title = 'Mine now'")).toHaveLength(0);
  });

  it('needs a session', async () => {
    expect((await putTrip('nope')).statusCode).toBe(401);
    expect((await call('PUT', `/v1/trips/${ids.trip}`, undefined, tripBody())).statusCode).toBe(401);
  });

  it.each([
    ['a title that is empty', { title: '  ' }, 'title'],
    ['a title that is too long', { title: 'x'.repeat(121) }, 'title'],
    ['a date that does not exist', { startDate: '2026-02-31' }, 'startDate'],
    ['an end before the start', { endDate: '2026-12-12' }, 'endDate'],
    ['a time without the zone', { updatedAt: '2026-12-01T11:00:00' }, 'updatedAt'],
    ['notes that are too long', { notes: 'x'.repeat(2001) }, 'notes'],
    ['a field that is not known', { owner: 'x' }, 'body'],
  ])('refuses %s', async (_name, overrides, field) => {
    const token = await signUp();

    const response = await putTrip(token, tripBody(overrides));

    expect(response.statusCode).toBe(400);
    expect(errorOf(response).code).toBe('validation');
    expect((errorOf(response).details as Json[]).map((detail) => detail.field)).toContain(field);
  });

  it('refuses an id that is not a uuid', async () => {
    const token = await signUp();
    expect((await putTrip(token, tripBody(), 'not-a-uuid')).statusCode).toBe(400);
  });

  it('stops at the limit of trips, but still lets an existing trip change', async () => {
    const token = await signUp();
    const [user] = await t.db.query<{ id: string }>('SELECT id FROM users');
    await t.db.query(
      `INSERT INTO trips (id, user_id, title, destination, notes, start_date, end_date, updated_at, synced_at)
       SELECT gen_random_uuid(), $1, 'T', '', '', '2026-01-01', '2026-01-02', now(), now()
         FROM generate_series(1, $2)`,
      [user!.id, MAX_TRIPS_PER_USER],
    );

    const created = await putTrip(token);
    expect(created.statusCode).toBe(409);
    expect(errorOf(created).code).toBe('limitReached');

    const [{ id }] = await t.db.query<{ id: string }>('SELECT id FROM trips LIMIT 1') as [{ id: string }];
    expect((await putTrip(token, tripBody({ updatedAt: at(2) }), id)).statusCode).toBe(200);
  });
});

describe('DELETE /v1/trips/:id', () => {
  it('marks the trip and its stops as deleted', async () => {
    const token = await signUp();
    await putTrip(token);
    await putStop(token);

    const response = await call('DELETE', `/v1/trips/${ids.trip}`, token);

    expect(response.statusCode).toBe(200);
    expect((response.json() as Json).trip).toMatchObject({ id: ids.trip, deleted: true });
    const sync = (await call('GET', `/v1/sync?since=${at(-60)}`, token)).json() as Json;
    expect(sync.stops).toEqual([expect.objectContaining({ id: ids.stop, deleted: true })]);
  });

  it('keeps the trip when the deletion is older than the last change', async () => {
    const token = await signUp();
    await putTrip(token, tripBody({ updatedAt: at(10) }));

    const response = await call('DELETE', `/v1/trips/${ids.trip}?updatedAt=${at(1)}`, token);

    expect((response.json() as Json).trip).toMatchObject({ deleted: false, updatedAt: at(10) });
  });

  it('answers the same when it is done twice', async () => {
    const token = await signUp();
    await putTrip(token);
    await call('DELETE', `/v1/trips/${ids.trip}`, token);

    const again = await call('DELETE', `/v1/trips/${ids.trip}`, token);

    expect(again.statusCode).toBe(200);
    expect((again.json() as Json).trip.deleted).toBe(true);
  });

  it('is a 404 for a trip that does not exist or belongs to another user, and changes nothing there', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);

    expect((await call('DELETE', `/v1/trips/${ids.trip}`, jan)).statusCode).toBe(404);
    expect((await call('DELETE', `/v1/trips/${ids.trip2}`, anna)).statusCode).toBe(404);
    expect(await t.db.query('SELECT 1 FROM trips WHERE deleted_at IS NULL')).toHaveLength(1);
  });

  it('refuses a time that is not valid, and other query parameters', async () => {
    const token = await signUp();
    await putTrip(token);
    expect((await call('DELETE', `/v1/trips/${ids.trip}?updatedAt=yesterday`, token)).statusCode).toBe(400);
    expect((await call('DELETE', `/v1/trips/${ids.trip}?force=1`, token)).statusCode).toBe(400);
  });
});

describe('PUT /v1/stops/:id', () => {
  it('creates a stop in a trip of the user, with and without a place', async () => {
    const token = await signUp();
    await putTrip(token);

    const first = await putStop(token);
    const second = await putStop(token, stopBody({ coordinates: null, url: 'https://example.com/x' }), ids.stop2);

    expect((first.json() as Json).stop).toEqual({
      id: ids.stop,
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
      deleted: false,
    });
    expect((second.json() as Json).stop).toMatchObject({ coordinates: null, url: 'https://example.com/x' });
  });

  it('is a 404 when the trip does not exist, was deleted, or belongs to another user', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    expect((await putStop(anna)).statusCode).toBe(404);

    await putTrip(anna);
    expect((await putStop(jan)).statusCode).toBe(404);

    await call('DELETE', `/v1/trips/${ids.trip}`, anna);
    expect((await putStop(anna)).statusCode).toBe(404);
  });

  it('keeps the newer saved stop when an older change arrives', async () => {
    const token = await signUp();
    await putTrip(token);
    await putStop(token, stopBody({ title: 'New', updatedAt: at(10) }));

    const response = await putStop(token, stopBody({ title: 'Old', updatedAt: at(1) }));

    expect((response.json() as Json).stop).toMatchObject({ title: 'New' });
  });

  it('does not let a user overwrite the stop of another', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);
    await putStop(anna);
    await putTrip(jan, tripBody(), ids.trip2);

    const response = await putStop(jan, stopBody({ tripId: ids.trip2, title: 'Mine now', updatedAt: at(30) }));

    expect(response.statusCode).toBe(404);
    expect(await t.db.query("SELECT 1 FROM stops WHERE title = 'Mine now'")).toHaveLength(0);
  });

  it.each([
    ['an unknown type', { type: 'museum' }, 'type'],
    ['a time that is not HH:mm', { startTime: '7pm' }, 'startTime'],
    ['a duration over a day', { durationMin: 1441 }, 'durationMin'],
    ['a duration that is not whole', { durationMin: 1.5 }, 'durationMin'],
    ['a link that is not https', { url: 'http://example.com' }, 'url'],
    ['a latitude out of range', { coordinates: { latitude: 91, longitude: 0 } }, 'coordinates.latitude'],
    ['a place with one coordinate', { coordinates: { latitude: 10 } }, 'coordinates.longitude'],
    ['a date that does not exist', { date: '2026-13-01' }, 'date'],
    ['a trip id that is not a uuid', { tripId: 'x' }, 'tripId'],
  ])('refuses %s', async (_name, overrides, field) => {
    const token = await signUp();
    await putTrip(token);

    const response = await putStop(token, stopBody(overrides));

    expect(response.statusCode).toBe(400);
    expect((errorOf(response).details as Json[]).map((detail) => detail.field)).toContain(field);
  });

  it('stops at the limit of stops in a trip', async () => {
    const token = await signUp();
    await putTrip(token);
    const [user] = await t.db.query<{ id: string }>('SELECT id FROM users');
    await t.db.query(
      `INSERT INTO stops (id, trip_id, user_id, date, type, title, start_time, duration_min, notes, url,
                          updated_at, synced_at)
       SELECT gen_random_uuid(), $1, $2, '2026-12-13', 'meal', 'S', '10:00', 10, '', '', now(), now()
         FROM generate_series(1, $3)`,
      [ids.trip, user!.id, MAX_STOPS_PER_TRIP],
    );

    const response = await putStop(token);

    expect(response.statusCode).toBe(409);
    expect(errorOf(response).code).toBe('limitReached');
  });
});

describe('DELETE /v1/stops/:id', () => {
  it('marks the stop as deleted, and a second time changes nothing', async () => {
    const token = await signUp();
    await putTrip(token);
    await putStop(token);

    const first = await call('DELETE', `/v1/stops/${ids.stop}`, token);
    const second = await call('DELETE', `/v1/stops/${ids.stop}`, token);

    expect((first.json() as Json).stop).toMatchObject({ id: ids.stop, deleted: true });
    expect(second.statusCode).toBe(200);
  });

  it('is a 404 for a stop of another user', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);
    await putStop(anna);

    expect((await call('DELETE', `/v1/stops/${ids.stop}`, jan)).statusCode).toBe(404);
  });
});

describe('GET /v1/sync', () => {
  it('without "since" gives everything that is alive, and a time to continue from', async () => {
    const token = await signUp();
    await putTrip(token);
    await putTrip(token, tripBody({ title: 'Gone' }), ids.trip2);
    await call('DELETE', `/v1/trips/${ids.trip2}`, token);
    await putStop(token);

    const body = (await call('GET', '/v1/sync', token)).json() as Json;

    expect(body.trips.map((trip: Json) => trip.id)).toEqual([ids.trip]);
    expect(body.stops.map((stop: Json) => stop.id)).toEqual([ids.stop]);
    expect(body.syncedAt).toBe('2026-12-01T12:00:00.000Z');
  });

  it('with "since" gives only what was stored after it, deleted rows included', async () => {
    const token = await signUp();
    await putTrip(token);
    t.advance(60_000);
    const since = t.clock.now.toISOString();
    t.advance(60_000);
    await putTrip(token, tripBody({ title: 'Changed', updatedAt: at(2) }));
    await putTrip(token, tripBody(), ids.trip2);
    await call('DELETE', `/v1/trips/${ids.trip2}`, token);

    const body = (await call('GET', `/v1/sync?since=${since}`, token)).json() as Json;

    expect(body.trips.map((trip: Json) => [trip.id, trip.deleted])).toEqual([
      [ids.trip, false],
      [ids.trip2, true],
    ]);
    const nothing = (await call('GET', `/v1/sync?since=${body.syncedAt}`, token)).json() as Json;
    expect(nothing.trips).toEqual([]);
  });

  it('only gives the rows of the user', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);
    await putStop(anna);

    const body = (await call('GET', '/v1/sync', jan)).json() as Json;

    expect(body).toMatchObject({ trips: [], stops: [] });
  });

  it('needs a session and a valid "since"', async () => {
    const token = await signUp();
    expect((await call('GET', '/v1/sync')).statusCode).toBe(401);
    expect((await call('GET', '/v1/sync?since=today', token)).statusCode).toBe(400);
  });
});

describe('the account and the trips', () => {
  it('deleting the account deletes its trips and stops, and no one else\'s', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);
    await putStop(anna);
    await putTrip(jan, tripBody(), ids.trip2);

    await t.db.query("DELETE FROM users WHERE email = 'anna@example.com'");

    expect(await t.db.query('SELECT id FROM trips')).toEqual([{ id: ids.trip2 }]);
    expect(await t.db.query('SELECT 1 FROM stops')).toHaveLength(0);
  });

  it('is done by the delete-account endpoint too: the trips and stops of that user are gone', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);
    await putStop(anna);
    await putTrip(jan, tripBody(), ids.trip2);

    const response = await t.app.inject({
      method: 'POST',
      url: '/v1/auth/delete-account',
      headers: bearer(anna),
      payload: { password: validRegistration.password },
    });

    expect(response.statusCode).toBe(204);
    expect(await t.db.query('SELECT id FROM trips')).toEqual([{ id: ids.trip2 }]);
    expect(await t.db.query('SELECT 1 FROM stops')).toHaveLength(0);
  });

  it('sends no-store, like every answer', async () => {
    const token = await signUp();
    expect((await call('GET', '/v1/sync', token)).headers['cache-control']).toBe('no-store');
  });
});
