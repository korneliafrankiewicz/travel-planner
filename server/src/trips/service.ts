import type { Database } from '../db/database.js';
import { HttpError } from '../errors.js';
import { listChanges } from './changeQueries.js';
import * as stopQueries from './stopQueries.js';
import * as tripQueries from './tripQueries.js';
import {
  MAX_STOPS_PER_TRIP,
  MAX_TRIPS_PER_USER,
  type PublicStop,
  type PublicTrip,
  type StopBody,
  type TripBody,
} from './schemas.js';

export type TripsServiceDeps = {
  db: Database;
  now: () => Date;
};

export type Changes = { trips: PublicTrip[]; stops: PublicStop[]; syncedAt: string };

const notFound = (what: string) => new HttpError(404, 'notFound', `There is no such ${what}`);

// A change dated in the future is taken as made now, so a wrong clock cannot win forever.
export const createTripsService = ({ db, now }: TripsServiceDeps) => {
  const notInTheFuture = (time: Date): Date => {
    const current = now();
    return time.getTime() > current.getTime() ? current : time;
  };

  return {
    putTrip: (userId: string, id: string, body: TripBody): Promise<PublicTrip> =>
      db.transaction(async (transaction) => {
        const existing = await tripQueries.findTrip(transaction, userId, id);
        if (
          (existing === null || existing.deleted) &&
          (await tripQueries.countLiveTrips(transaction, userId)) >= MAX_TRIPS_PER_USER
        ) {
          throw new HttpError(409, 'limitReached', `A person can have at most ${MAX_TRIPS_PER_USER} trips`);
        }
        const trip = { ...body, updatedAt: notInTheFuture(body.updatedAt) };
        const saved = await tripQueries.upsertTrip(transaction, userId, id, trip, now());
        // Nothing was saved and there is no trip of this user: the id is someone else's.
        const result = saved ?? existing;
        if (result === null) {
          throw notFound('trip');
        }
        return result;
      }),

    removeTrip: (userId: string, id: string, at: Date | undefined): Promise<PublicTrip> =>
      db.transaction(async (transaction) => {
        const trip = await tripQueries.deleteTrip(transaction, userId, id, notInTheFuture(at ?? now()), now());
        if (trip === null) {
          throw notFound('trip');
        }
        return trip;
      }),

    putStop: (userId: string, id: string, body: StopBody): Promise<PublicStop> =>
      db.transaction(async (transaction) => {
        if (!(await tripQueries.isLiveTripOf(transaction, userId, body.tripId))) {
          throw notFound('trip');
        }
        const existing = await stopQueries.findStop(transaction, userId, id);
        if (
          (existing === null || existing.deleted) &&
          (await stopQueries.countLiveStops(transaction, userId, body.tripId)) >= MAX_STOPS_PER_TRIP
        ) {
          throw new HttpError(409, 'limitReached', `A trip can have at most ${MAX_STOPS_PER_TRIP} stops`);
        }
        const stop = { ...body, updatedAt: notInTheFuture(body.updatedAt) };
        const saved = await stopQueries.upsertStop(transaction, userId, id, stop, now());
        const result = saved ?? existing;
        if (result === null) {
          throw notFound('stop');
        }
        return result;
      }),

    removeStop: (userId: string, id: string, at: Date | undefined): Promise<PublicStop> =>
      db.transaction(async (transaction) => {
        const stop = await stopQueries.deleteStop(transaction, userId, id, notInTheFuture(at ?? now()), now());
        if (stop === null) {
          throw notFound('stop');
        }
        return stop;
      }),

    // The app should go back a few seconds from `syncedAt`: a change still being saved when this was
    // read may be missed otherwise, and receiving a change twice does no harm.
    changesSince: async (userId: string, since: Date | undefined): Promise<Changes> => {
      const syncedAt = now();
      const changes = await listChanges(db, userId, since);
      return { ...changes, syncedAt: syncedAt.toISOString() };
    },
  };
};

export type TripsService = ReturnType<typeof createTripsService>;
