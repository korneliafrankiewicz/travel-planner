import { z } from 'zod';

import { createIsoDateSchema, updatedAtSchema } from './tripSchema';

export const stopTypes = ['lodging', 'meal', 'attraction', 'other'] as const;
export type StopType = (typeof stopTypes)[number];

export const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
// Links are only ever https, so they can be opened safely.
export const HTTPS_URL_PATTERN = /^https:\/\/[^\s/$.?#][^\s]*$/i;
export const MAX_DURATION_MINUTES = 1440;

export const MAX_LATITUDE = 90;
export const MAX_LONGITUDE = 180;

export const coordinatesSchema = z.object({
  latitude: z.number().min(-MAX_LATITUDE).max(MAX_LATITUDE),
  longitude: z.number().min(-MAX_LONGITUDE).max(MAX_LONGITUDE),
});

export type Coordinates = z.infer<typeof coordinatesSchema>;

export const stopSchema = z.object({
  id: z.string().min(1),
  tripId: z.string().min(1),
  date: createIsoDateSchema(),
  type: z.enum(stopTypes),
  title: z.string(),
  startTime: z.string().regex(TIME_PATTERN),
  durationMin: z.number().int().min(0).max(MAX_DURATION_MINUTES),
  notes: z.string(),
  url: z.string().refine((value) => value === '' || HTTPS_URL_PATTERN.test(value)),
  // Where the stop is. Stops saved before coordinates existed have none, hence the default.
  coordinates: coordinatesSchema.nullable().default(null),
  updatedAt: updatedAtSchema,
});

export type Stop = z.infer<typeof stopSchema>;

export type StopInput = Omit<Stop, 'id' | 'tripId' | 'updatedAt'>;

export const parseStoredStops = (value: unknown): Stop[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.flatMap((item) => {
    const result = stopSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
};
