import { z } from 'zod';

import { parseLocalDate, toIsoDate } from '@/shared/utils/date';

export const createIsoDateSchema = (error?: string) =>
  z
    .string({ error })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error })
    .refine((value) => toIsoDate(parseLocalDate(value)) === value, { error });

const isoDateSchema = createIsoDateSchema();

export const NEVER_CHANGED = '1970-01-01T00:00:00.000Z';

export const updatedAtSchema = z.iso.datetime().default(NEVER_CHANGED);

export const tripSchema = z
  .object({
    id: z.string().min(1),
    title: z.string(),
    destination: z.string(),
    notes: z.string(),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    updatedAt: updatedAtSchema,
  })
  .refine((trip) => trip.endDate >= trip.startDate);

export type Trip = z.infer<typeof tripSchema>;

export const parseStoredTrips = (value: unknown): Trip[] | null => {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.flatMap((item) => {
    const result = tripSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });
};
