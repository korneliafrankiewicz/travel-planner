import { describe, expect, it } from 'vitest';

import { MAX_TRIPS_PER_USER } from './schemas.js';
import { type Json, ids, at, tripBody, errorOf, useTestServer } from './routesTestKit.js';

const { t, call, signUp, putTrip, putStop } = useTestServer();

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
    expect(await t().db.query('SELECT 1 FROM trips')).toHaveLength(1);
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
    expect(await t().db.query("SELECT 1 FROM trips WHERE title = 'Mine now'")).toHaveLength(0);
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
    const [user] = await t().db.query<{ id: string }>('SELECT id FROM users');
    await t().db.query(
      `INSERT INTO trips (id, user_id, title, destination, notes, start_date, end_date, updated_at, synced_at)
       SELECT gen_random_uuid(), $1, 'T', '', '', '2026-01-01', '2026-01-02', now(), now()
         FROM generate_series(1, $2)`,
      [user!.id, MAX_TRIPS_PER_USER],
    );

    const created = await putTrip(token);
    expect(created.statusCode).toBe(409);
    expect(errorOf(created).code).toBe('limitReached');

    const [{ id }] = await t().db.query<{ id: string }>('SELECT id FROM trips LIMIT 1') as [{ id: string }];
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
    expect(await t().db.query('SELECT 1 FROM trips WHERE deleted_at IS NULL')).toHaveLength(1);
  });

  it('refuses a time that is not valid, and other query parameters', async () => {
    const token = await signUp();
    await putTrip(token);
    expect((await call('DELETE', `/v1/trips/${ids.trip}?updatedAt=yesterday`, token)).statusCode).toBe(400);
    expect((await call('DELETE', `/v1/trips/${ids.trip}?force=1`, token)).statusCode).toBe(400);
  });
});
