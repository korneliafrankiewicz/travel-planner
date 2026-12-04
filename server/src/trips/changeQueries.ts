import type { Queryable } from '../db/database.js';
import { STOP_COLUMNS, TRIP_COLUMNS, toStop, toTrip, type StopRow, type TripRow } from './rows.js';
import type { PublicStop, PublicTrip } from './schemas.js';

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
