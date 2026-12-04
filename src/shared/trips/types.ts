
export type StopType = 'lodging' | 'meal' | 'attraction' | 'other';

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

export type TripPayload = Omit<RemoteTrip, 'id' | 'deleted'>;
export type StopPayload = Omit<RemoteStop, 'id' | 'deleted'>;

export type RemoteChanges = {
  trips: RemoteTrip[];
  stops: RemoteStop[];
  // The `since` for the next call. Go back a few seconds from it (see docs/api.md).
  syncedAt: string;
};

export type TripsApiErrorCode =
  | 'invalidSession'
  | 'validation'
  | 'notFound'
  | 'limitReached'
  | 'rateLimited'
  | 'network'
  | 'unknown';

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
  deleteTrip: (token: string, id: string, at: string) => Promise<RemoteTrip>;
  putStop: (token: string, id: string, stop: StopPayload) => Promise<RemoteStop>;
  deleteStop: (token: string, id: string, at: string) => Promise<RemoteStop>;
  changesSince: (token: string, since: string | null) => Promise<RemoteChanges>;
};
