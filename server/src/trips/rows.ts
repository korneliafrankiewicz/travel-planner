import type { PublicStop, PublicTrip } from './schemas.js';

// Every query is limited to one user's rows, so another user's id answers like one that does not exist.

export const TRIP_COLUMNS = `id, title, destination, notes,
  to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date,
  updated_at, deleted_at`;

export const STOP_COLUMNS = `id, trip_id, to_char(date, 'YYYY-MM-DD') AS date, type, title, start_time,
  duration_min, notes, url, latitude, longitude, updated_at, deleted_at`;

export type TripRow = {
  id: string;
  title: string;
  destination: string;
  notes: string;
  start_date: string;
  end_date: string;
  updated_at: Date | string;
  deleted_at: Date | string | null;
};

export type StopRow = {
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

export const toTrip = (row: TripRow): PublicTrip => ({
  id: row.id,
  title: row.title,
  destination: row.destination,
  notes: row.notes,
  startDate: row.start_date,
  endDate: row.end_date,
  updatedAt: new Date(row.updated_at).toISOString(),
  deleted: row.deleted_at !== null,
});

export const toStop = (row: StopRow): PublicStop => ({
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
