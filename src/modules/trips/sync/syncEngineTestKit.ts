import {
  TripsApiError,
  type RemoteStop,
  type RemoteTrip,
  type StopPayload,
  type TripPayload,
  type TripsApi,
} from '@/shared/trips/types';

export type FakeServer = TripsApi & {
  trips: Map<string, RemoteTrip>;
  stops: Map<string, RemoteStop>;
  calls: string[];
  failWith: (code: ConstructorParameters<typeof TripsApiError>[0] | null, only?: string) => void;
};

const newest = <Row extends { updatedAt: string }>(existing: Row | undefined, incoming: Row): Row =>
  existing !== undefined && existing.updatedAt > incoming.updatedAt ? existing : incoming;

export const createFakeServer = (): FakeServer => {
  const trips = new Map<string, RemoteTrip>();
  const stops = new Map<string, RemoteStop>();
  const calls: string[] = [];
  let failure: { code: ConstructorParameters<typeof TripsApiError>[0]; only?: string } | null = null;

  const record = (call: string) => {
    calls.push(call);
    if (failure !== null && (failure.only === undefined || call.startsWith(failure.only))) {
      throw new TripsApiError(failure.code);
    }
  };

  return {
    trips,
    stops,
    calls,
    failWith: (code, only) => {
      failure = code === null ? null : { code, only };
    },
    putTrip: async (_token, id, payload: TripPayload) => {
      record(`putTrip ${id}`);
      const row = newest(trips.get(id), { ...payload, id, deleted: false });
      trips.set(id, row);
      return row;
    },
    deleteTrip: async (_token, id, at) => {
      record(`deleteTrip ${id}`);
      const existing = trips.get(id);
      if (existing === undefined) {
        throw new TripsApiError('notFound');
      }
      const row = newest(existing, { ...existing, updatedAt: at, deleted: true });
      trips.set(id, row);
      return row;
    },
    putStop: async (_token, id, payload: StopPayload) => {
      record(`putStop ${id}`);
      const row = newest(stops.get(id), { ...payload, id, deleted: false });
      stops.set(id, row);
      return row;
    },
    deleteStop: async (_token, id, at) => {
      record(`deleteStop ${id}`);
      const existing = stops.get(id);
      if (existing === undefined) {
        throw new TripsApiError('notFound');
      }
      const row = newest(existing, { ...existing, updatedAt: at, deleted: true });
      stops.set(id, row);
      return row;
    },
    changesSince: async (_token, since) => {
      record(`changesSince ${since ?? 'start'}`);
      const live = since === null;
      return {
        trips: [...trips.values()].filter((row) => !live || !row.deleted),
        stops: [...stops.values()].filter((row) => !live || !row.deleted),
        syncedAt: new Date().toISOString(),
      };
    },
  };
};
