import { describe, expect, it } from 'vitest';

import { validRegistration } from '../test-utils/testApp.js';
import { type Json, ids, at, tripBody, bearer, useTestServer } from './routesTestKit.js';

const { t, call, signUp, putTrip, putStop } = useTestServer();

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
    t().advance(60_000);
    const since = t().clock.now.toISOString();
    t().advance(60_000);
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

    await t().db.query("DELETE FROM users WHERE email = 'anna@example.com'");

    expect(await t().db.query('SELECT id FROM trips')).toEqual([{ id: ids.trip2 }]);
    expect(await t().db.query('SELECT 1 FROM stops')).toHaveLength(0);
  });

  it('is done by the delete-account endpoint too: the trips and stops of that user are gone', async () => {
    const anna = await signUp();
    const jan = await signUp('jan@example.com');
    await putTrip(anna);
    await putStop(anna);
    await putTrip(jan, tripBody(), ids.trip2);

    const response = await t().app.inject({
      method: 'POST',
      url: '/v1/auth/delete-account',
      headers: bearer(anna),
      payload: { password: validRegistration.password },
    });

    expect(response.statusCode).toBe(204);
    expect(await t().db.query('SELECT id FROM trips')).toEqual([{ id: ids.trip2 }]);
    expect(await t().db.query('SELECT 1 FROM stops')).toHaveLength(0);
  });

  it('sends no-store, like every answer', async () => {
    const token = await signUp();
    expect((await call('GET', '/v1/sync', token)).headers['cache-control']).toBe('no-store');
  });
});
