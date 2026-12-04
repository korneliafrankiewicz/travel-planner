// What the app needs from the trips part of the back end (see docs/api.md, "Trips and stops").
// The app only talks to this interface, so the sync code can be tested without a server.

export type StopType = 'lodging' | 'meal' | 'attraction' | 'other';

// A trip as the server keeps it. `updatedAt` is when the person made the change (an ISO time in
// UTC); `deleted` marks a record that was deleted, which the app removes.
export type RemoteTrip = {
  id: string;
  title: string;
  destination: string;
  notes: string;
  startDate: string;
  endDate: string;
  updatedAt: string;
  deleted: boolean;
};

export type RemoteStop = {
  id: string;
  tripId: string;
  date: string;
  type: StopType;
  title: string;
  startTime: string;
  durationMin: number;
  notes: string;
  url: string;
  coordinates: { latitude: number; longitude: number } | null;
  updatedAt: string;
  deleted: boolean;
};

// What is sent to save one: everything but the id (which is in the address) and `deleted`.
export type TripPayload = Omit<RemoteTrip, 'id' | 'deleted'>;
export type StopPayload = Omit<RemoteStop, 'id' | 'deleted'>;

export type RemoteChanges = {
  trips: RemoteTrip[];
  stops: RemoteStop[];
  // The `since` for the next call. Go back a few seconds from it (see docs/api.md).
  syncedAt: string;
};

// Why a call failed. A change that fails for a reason a person cannot fix by waiting
// (`validation`, `notFound`, `limitReached`) must not be sent again unchanged; the others may work
// later.
export type TripsApiErrorCode =
  | 'invalidSession'
  | 'validation'
  | 'notFound'
  | 'limitReached'
  | 'rateLimited'
  | 'network'
  | 'unknown';

// Every failure of the trips API. The message is for developers only.
export class TripsApiError extends Error {
  readonly code: TripsApiErrorCode;

  constructor(code: TripsApiErrorCode, message = code) {
    super(message);
    this.name = 'TripsApiError';
    this.code = code;
  }
}

export type TripsApi = {
  // Saving is safe to repeat. The answer is the trip as it is afterwards: when the server had a
  // newer one, that is the one it answers with, and the app should take it.
  putTrip: (token: string, id: string, trip: TripPayload) => Promise<RemoteTrip>;
  // `at` is when the person deleted it (an ISO time in UTC).
  deleteTrip: (token: string, id: string, at: string) => Promise<RemoteTrip>;
  putStop: (token: string, id: string, stop: StopPayload) => Promise<RemoteStop>;
  deleteStop: (token: string, id: string, at: string) => Promise<RemoteStop>;
  // Everything that changed after `since`, deleted records included. With `null`, everything
  // that is alive.
  changesSince: (token: string, since: string | null) => Promise<RemoteChanges>;
};
