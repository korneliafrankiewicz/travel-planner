import { z } from 'zod';

// What the trips API accepts. The rules match the app's own (`tripSchema` and `stopSchema` there)
// and the CHECKs of the database, so a trip the app accepts is accepted here. Unknown fields are
// refused.

export const MAX_TITLE_LENGTH = 120;
export const MAX_DESTINATION_LENGTH = 200;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_URL_LENGTH = 2000;
export const MAX_DURATION_MINUTES = 1440;
// Limits per person, so one account cannot fill the database.
export const MAX_TRIPS_PER_USER = 200;
export const MAX_STOPS_PER_TRIP = 500;

export const stopTypes = ['lodging', 'meal', 'attraction', 'other'] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const HTTPS_URL_PATTERN = /^https:\/\/\S+$/i;

// A date that really exists (not 2026-02-31).
const isRealDate = (value: string): boolean => {
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

const date = z
  .string()
  .regex(DATE_PATTERN, 'must be a date as YYYY-MM-DD')
  .refine(isRealDate, 'must be a date that exists');

// When the person made the change, as an ISO time in UTC, e.g. 2026-12-03T10:15:00.000Z.
const updatedAt = z.iso.datetime({ message: 'must be an ISO time in UTC' }).transform((value) => new Date(value));

export const idSchema = z.uuid('must be a uuid');

// The text of a title is trimmed; the other texts are kept as they are.
const title = z.string().trim().min(1, 'is required').max(MAX_TITLE_LENGTH, 'is too long');

export const tripBodySchema = z
  .strictObject({
    title,
    destination: z.string().trim().max(MAX_DESTINATION_LENGTH, 'is too long'),
    notes: z.string().max(MAX_NOTES_LENGTH, 'is too long'),
    startDate: date,
    endDate: date,
    updatedAt,
  })
  .refine((trip) => trip.endDate >= trip.startDate, {
    path: ['endDate'],
    message: 'must not be before the start date',
  });

export const stopBodySchema = z.strictObject({
  tripId: idSchema,
  date,
  type: z.enum(stopTypes),
  title,
  startTime: z.string().regex(TIME_PATTERN, 'must be a time as HH:mm'),
  durationMin: z.number().int().min(0).max(MAX_DURATION_MINUTES),
  notes: z.string().max(MAX_NOTES_LENGTH, 'is too long'),
  url: z
    .string()
    .max(MAX_URL_LENGTH, 'is too long')
    .refine((value) => value === '' || HTTPS_URL_PATTERN.test(value), 'must be empty or an https link'),
  coordinates: z
    .strictObject({
      latitude: z.number().min(-90).max(90),
      longitude: z.number().min(-180).max(180),
    })
    .nullable(),
  updatedAt,
});

// DELETE takes the time of the deletion in the query, so a deletion made offline keeps its time.
export const deleteQuerySchema = z.strictObject({ updatedAt: updatedAt.optional() });

// `since` is a `syncedAt` the server gave before. Without it, everything that is alive.
export const syncQuerySchema = z.strictObject({
  since: z.iso.datetime({ message: 'must be an ISO time in UTC' }).transform((value) => new Date(value)).optional(),
});

export type TripBody = z.output<typeof tripBodySchema>;
export type StopBody = z.output<typeof stopBodySchema>;

// What the app gets back. `deleted` rows are tombstones: the app removes them.
export type PublicTrip = {
  id: string;
  title: string;
  destination: string;
  notes: string;
  startDate: string;
  endDate: string;
  updatedAt: string;
  deleted: boolean;
};

export type PublicStop = {
  id: string;
  tripId: string;
  date: string;
  type: (typeof stopTypes)[number];
  title: string;
  startTime: string;
  durationMin: number;
  notes: string;
  url: string;
  coordinates: { latitude: number; longitude: number } | null;
  updatedAt: string;
  deleted: boolean;
};
