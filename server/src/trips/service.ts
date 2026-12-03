import type { Database } from '../db/database.js';
import { HttpError } from '../errors.js';
import * as repository from './repository.js';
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
  // The clock, so tests can move time.
  now: () => Date;
};

export type Changes = { trips: PublicTrip[]; stops: PublicStop[]; syncedAt: string };

const notFound = (what: string) => new HttpError(404, 'notFound', `There is no such ${what}`);

// The rules of trips and stops. The app keeps its own copy and syncs it, so every write is safe to
// send twice, and when two changes meet the newer one (by the time the person made it) wins. A
// change that is dated in the future is taken as made now, so a clock that is wrong cannot win
// forever. The HTTP side (routes.ts) only turns requests into calls of this.
export const createTripsService = ({ db, now }: TripsServiceDeps) => {
  const notInTheFuture = (time: Date): Date => {
    const current = now();
    return time.getTime() > current.getTime() ? current : time;
  };

  return {
    // Saves a trip. Answers with the trip as it is afterwards: when the saved one was newer, that
    // is the saved one, and the app should take it.
    putTrip: (userId: string, id: string, body: TripBody): Promise<PublicTrip> =>
      db.transaction(async (transaction) => {
        const existing = await repository.findTrip(transaction, userId, id);
        if (
          (existing === null || existing.deleted) &&
          (await repository.countLiveTrips(transaction, userId)) >= MAX_TRIPS_PER_USER
        ) {
          throw new HttpError(409, 'limitReached', `A person can have at most ${MAX_TRIPS_PER_USER} trips`);
        }
        const trip = { ...body, updatedAt: notInTheFuture(body.updatedAt) };
        const saved = await repository.upsertTrip(transaction, userId, id, trip, now());
        // Nothing was saved and there is no trip of this user: the id is someone else's.
        const result = saved ?? existing;
        if (result === null) {
          throw notFound('trip');
        }
        return result;
      }),

    removeTrip: (userId: string, id: string, at: Date | undefined): Promise<PublicTrip> =>
      db.transaction(async (transaction) => {
        const trip = await repository.deleteTrip(transaction, userId, id, notInTheFuture(at ?? now()), now());
        if (trip === null) {
          throw notFound('trip');
        }
        return trip;
      }),

    putStop: (userId: string, id: string, body: StopBody): Promise<PublicStop> =>
      db.transaction(async (transaction) => {
        if (!(await repository.isLiveTripOf(transaction, userId, body.tripId))) {
          throw notFound('trip');
        }
        const existing = await repository.findStop(transaction, userId, id);
        if (
          (existing === null || existing.deleted) &&
          (await repository.countLiveStops(transaction, userId, body.tripId)) >= MAX_STOPS_PER_TRIP
        ) {
          throw new HttpError(409, 'limitReached', `A trip can have at most ${MAX_STOPS_PER_TRIP} stops`);
        }
        const stop = { ...body, updatedAt: notInTheFuture(body.updatedAt) };
        const saved = await repository.upsertStop(transaction, userId, id, stop, now());
        const result = saved ?? existing;
        if (result === null) {
          throw notFound('stop');
        }
        return result;
      }),

    removeStop: (userId: string, id: string, at: Date | undefined): Promise<PublicStop> =>
      db.transaction(async (transaction) => {
        const stop = await repository.deleteStop(transaction, userId, id, notInTheFuture(at ?? now()), now());
        if (stop === null) {
          throw notFound('stop');
        }
        return stop;
      }),

    // Everything that changed since `since`, deleted rows included. Without `since`, everything that
    // is alive. `syncedAt` is the `since` of the next call; the app should go back a few seconds
    // from it, because a change that was still being saved when this was read may be missed
    // otherwise, and receiving a change twice does no harm.
    changesSince: async (userId: string, since: Date | undefined): Promise<Changes> => {
      const syncedAt = now();
      const changes = await repository.listChanges(db, userId, since);
      return { ...changes, syncedAt: syncedAt.toISOString() };
    },
  };
};

export type TripsService = ReturnType<typeof createTripsService>;
