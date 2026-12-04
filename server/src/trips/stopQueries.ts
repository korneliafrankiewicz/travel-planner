import type { Queryable } from '../db/database.js';
import { STOP_COLUMNS, toStop, type StopRow } from './rows.js';
import type { PublicStop, StopBody } from './schemas.js';

export const findStop = async (db: Queryable, userId: string, id: string): Promise<PublicStop | null> => {
  const rows = await db.query<StopRow>(`SELECT ${STOP_COLUMNS} FROM stops WHERE id = $1 AND user_id = $2`, [
    id,
    userId,
  ]);
  return rows[0] === undefined ? null : toStop(rows[0]);
};

export const countLiveStops = async (db: Queryable, userId: string, tripId: string): Promise<number> => {
  const rows = await db.query<{ count: number | string }>(
    'SELECT count(*) AS count FROM stops WHERE user_id = $1 AND trip_id = $2 AND deleted_at IS NULL',
    [userId, tripId],
  );
  return Number(rows[0]?.count ?? 0);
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
