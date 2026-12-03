import type { Queryable } from '../db/database.js';
import type { PublicStop, PublicTrip, StopBody, TripBody } from './schemas.js';

// All the SQL of trips and stops. Values always go in as parameters. Every query is limited to
// the rows of one user: another user's id is never found, so it cannot be told apart from an id
// that does not exist.

const TRIP_COLUMNS = `id, title, destination, notes,
  to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date,
  updated_at, deleted_at`;

const STOP_COLUMNS = `id, trip_id, to_char(date, 'YYYY-MM-DD') AS date, type, title, start_time,
  duration_min, notes, url, latitude, longitude, updated_at, deleted_at`;

type TripRow = {
  id: string;
  title: string;
  destination: string;
  notes: string;
  start_date: string;
  end_date: string;
  updated_at: Date | string;
  deleted_at: Date | string | null;
};

type StopRow = {
  id: string;
  trip_id: string;
  date: string;
  type: PublicStop['type'];
  title: string;
  start_time: string;
  duration_min: number;
  notes: string;
  url: string;
  latitude: number | null;
  longitude: number | null;
  updated_at: Date | string;
  deleted_at: Date | string | null;
};

const toTrip = (row: TripRow): PublicTrip => ({
  id: row.id,
  title: row.title,
  destination: row.destination,
  notes: row.notes,
  startDate: row.start_date,
  endDate: row.end_date,
  updatedAt: new Date(row.updated_at).toISOString(),
  deleted: row.deleted_at !== null,
});

const toStop = (row: StopRow): PublicStop => ({
  id: row.id,
  tripId: row.trip_id,
  date: row.date,
  type: row.type,
  title: row.title,
  startTime: row.start_time,
  durationMin: row.duration_min,
  notes: row.notes,
  url: row.url,
  coordinates:
    row.latitude === null || row.longitude === null
      ? null
      : { latitude: row.latitude, longitude: row.longitude },
  updatedAt: new Date(row.updated_at).toISOString(),
  deleted: row.deleted_at !== null,
});

export const findTrip = async (db: Queryable, userId: string, id: string): Promise<PublicTrip | null> => {
  const rows = await db.query<TripRow>(`SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1 AND user_id = $2`, [
    id,
    userId,
  ]);
  return rows[0] === undefined ? null : toTrip(rows[0]);
};

export const findStop = async (db: Queryable, userId: string, id: string): Promise<PublicStop | null> => {
  const rows = await db.query<StopRow>(`SELECT ${STOP_COLUMNS} FROM stops WHERE id = $1 AND user_id = $2`, [
    id,
    userId,
  ]);
  return rows[0] === undefined ? null : toStop(rows[0]);
};

export const countLiveTrips = async (db: Queryable, userId: string): Promise<number> => {
  const rows = await db.query<{ count: number | string }>(
    'SELECT count(*) AS count FROM trips WHERE user_id = $1 AND deleted_at IS NULL',
    [userId],
  );
  return Number(rows[0]?.count ?? 0);
};

export const countLiveStops = async (db: Queryable, userId: string, tripId: string): Promise<number> => {
  const rows = await db.query<{ count: number | string }>(
    'SELECT count(*) AS count FROM stops WHERE user_id = $1 AND trip_id = $2 AND deleted_at IS NULL',
    [userId, tripId],
  );
  return Number(rows[0]?.count ?? 0);
};

export const isLiveTripOf = async (db: Queryable, userId: string, tripId: string): Promise<boolean> => {
  const rows = await db.query('SELECT 1 FROM trips WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL', [
    tripId,
    userId,
  ]);
  return rows.length > 0;
};

// Saves a trip, or replaces it when the change is not older than the saved one. Returns null when
// the id belongs to someone else, or when the saved trip is newer (then nothing was changed).
export const upsertTrip = async (
  db: Queryable,
  userId: string,
  id: string,
  trip: TripBody,
  syncedAt: Date,
): Promise<PublicTrip | null> => {
  const rows = await db.query<TripRow>(
    `INSERT INTO trips (id, user_id, title, destination, notes, start_date, end_date, updated_at, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (id) DO UPDATE SET
       title = EXCLUDED.title, destination = EXCLUDED.destination, notes = EXCLUDED.notes,
       start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date,
       updated_at = EXCLUDED.updated_at, synced_at = EXCLUDED.synced_at, deleted_at = NULL
     WHERE trips.user_id = EXCLUDED.user_id AND trips.updated_at <= EXCLUDED.updated_at
     RETURNING ${TRIP_COLUMNS}`,
    [id, userId, trip.title, trip.destination, trip.notes, trip.startDate, trip.endDate, trip.updatedAt, syncedAt],
  );
  return rows[0] === undefined ? null : toTrip(rows[0]);
};

export const upsertStop = async (
  db: Queryable,
  userId: string,
  id: string,
  stop: StopBody,
  syncedAt: Date,
): Promise<PublicStop | null> => {
  const rows = await db.query<StopRow>(
    `INSERT INTO stops (id, trip_id, user_id, date, type, title, start_time, duration_min, notes, url,
                        latitude, longitude, updated_at, synced_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     ON CONFLICT (id) DO UPDATE SET
       trip_id = EXCLUDED.trip_id, date = EXCLUDED.date, type = EXCLUDED.type, title = EXCLUDED.title,
       start_time = EXCLUDED.start_time, duration_min = EXCLUDED.duration_min, notes = EXCLUDED.notes,
       url = EXCLUDED.url, latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude,
       updated_at = EXCLUDED.updated_at, synced_at = EXCLUDED.synced_at, deleted_at = NULL
     WHERE stops.user_id = EXCLUDED.user_id AND stops.updated_at <= EXCLUDED.updated_at
     RETURNING ${STOP_COLUMNS}`,
    [
      id,
      stop.tripId,
      userId,
      stop.date,
      stop.type,
      stop.title,
      stop.startTime,
      stop.durationMin,
      stop.notes,
      stop.url,
      stop.coordinates?.latitude ?? null,
      stop.coordinates?.longitude ?? null,
      stop.updatedAt,
      syncedAt,
    ],
  );
  return rows[0] === undefined ? null : toStop(rows[0]);
};

// Marks a trip as deleted when the deletion is not older than the saved trip. Returns the trip as
// it is afterwards, or null when it is not this user's.
export const deleteTrip = async (
  db: Queryable,
  userId: string,
  id: string,
  at: Date,
  syncedAt: Date,
): Promise<PublicTrip | null> => {
  const rows = await db.query<TripRow>(
    `UPDATE trips SET deleted_at = $3, updated_at = $3, synced_at = $4
      WHERE id = $1 AND user_id = $2 AND updated_at <= $3
      RETURNING ${TRIP_COLUMNS}`,
    [id, userId, at, syncedAt],
  );
  if (rows[0] !== undefined) {
    // The stops of a deleted trip go with it, and the app is told about each of them.
    await db.query(
      `UPDATE stops SET deleted_at = $3, updated_at = GREATEST(updated_at, $3), synced_at = $4
        WHERE trip_id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [id, userId, at, syncedAt],
    );
    return toTrip(rows[0]);
  }
  // Not changed: either the trip is newer than the deletion, or it is not this user's.
  return findTrip(db, userId, id);
};

export const deleteStop = async (
  db: Queryable,
  userId: string,
  id: string,
  at: Date,
  syncedAt: Date,
): Promise<PublicStop | null> => {
  const rows = await db.query<StopRow>(
    `UPDATE stops SET deleted_at = $3, updated_at = $3, synced_at = $4
      WHERE id = $1 AND user_id = $2 AND updated_at <= $3
      RETURNING ${STOP_COLUMNS}`,
    [id, userId, at, syncedAt],
  );
  return rows[0] === undefined ? findStop(db, userId, id) : toStop(rows[0]);
};

// What changed since `since` (deleted rows included), or, without it, everything that is alive.
export const listChanges = async (
  db: Queryable,
  userId: string,
  since: Date | undefined,
): Promise<{ trips: PublicTrip[]; stops: PublicStop[] }> => {
  const filter = since === undefined ? 'deleted_at IS NULL' : 'synced_at > $2';
  const params = since === undefined ? [userId] : [userId, since];
  const trips = await db.query<TripRow>(
    `SELECT ${TRIP_COLUMNS} FROM trips WHERE user_id = $1 AND ${filter} ORDER BY synced_at, id`,
    params,
  );
  const stops = await db.query<StopRow>(
    `SELECT ${STOP_COLUMNS} FROM stops WHERE user_id = $1 AND ${filter} ORDER BY synced_at, id`,
    params,
  );
  return { trips: trips.map(toTrip), stops: stops.map(toStop) };
};
