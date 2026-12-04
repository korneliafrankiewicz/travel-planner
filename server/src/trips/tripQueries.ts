import type { Queryable } from '../db/database.js';
import { TRIP_COLUMNS, toTrip, type TripRow } from './rows.js';
import type { PublicTrip, TripBody } from './schemas.js';

export const findTrip = async (db: Queryable, userId: string, id: string): Promise<PublicTrip | null> => {
  const rows = await db.query<TripRow>(`SELECT ${TRIP_COLUMNS} FROM trips WHERE id = $1 AND user_id = $2`, [
    id,
    userId,
  ]);
  return rows[0] === undefined ? null : toTrip(rows[0]);
};

export const countLiveTrips = async (db: Queryable, userId: string): Promise<number> => {
  const rows = await db.query<{ count: number | string }>(
    'SELECT count(*) AS count FROM trips WHERE user_id = $1 AND deleted_at IS NULL',
    [userId],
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
    await db.query(
      `UPDATE stops SET deleted_at = $3, updated_at = GREATEST(updated_at, $3), synced_at = $4
        WHERE trip_id = $1 AND user_id = $2 AND deleted_at IS NULL`,
      [id, userId, at, syncedAt],
    );
    return toTrip(rows[0]);
  }
  return findTrip(db, userId, id);
};
