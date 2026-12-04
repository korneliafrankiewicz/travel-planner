import { describe, expect, it } from 'vitest';

import { MAX_STOPS_PER_TRIP } from './schemas.js';
import { type Json, ids, at, tripBody, stopBody, errorOf, useTestServer } from './routesTestKit.js';

const { t, call, signUp, putTrip, putStop } = useTestServer();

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
    expect(await t().db.query("SELECT 1 FROM stops WHERE title = 'Mine now'")).toHaveLength(0);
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
    const [user] = await t().db.query<{ id: string }>('SELECT id FROM users');
    await t().db.query(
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
