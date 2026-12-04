import { z } from 'zod';

import {
  HTTPS_URL_PATTERN,
  MAX_DURATION_MINUTES,
  MAX_LATITUDE,
  MAX_LONGITUDE,
  stopTypes,
  TIME_PATTERN,
  type StopInput,
  type StopType,
} from '../../../schema/stopSchema';
import { createIsoDateSchema } from '../../../schema/tripSchema';
import { timeToMinutes } from '@/shared/utils/time';

export type StopFormValues = {
  type: StopType;
  title: string;
  date: string;
  startTime: string;
  duration: string;
  notes: string;
  url: string;
  latitude: string;
  longitude: string;
};

const TITLE_REQUIRED = 'stop.errors.titleRequired';
const DATE_INVALID = 'stop.errors.dateInvalid';
const DAY_OUT_OF_RANGE = 'stop.errors.dayOutOfRange';
const PAST_DATE = 'stop.errors.pastDate';
const TIME_INVALID = 'stop.errors.timeInvalid';
const DURATION_INVALID = 'stop.errors.durationInvalid';
const ENDS_AFTER_MIDNIGHT = 'stop.errors.endsAfterMidnight';
const URL_INVALID = 'stop.errors.urlInvalid';
const LATITUDE_INVALID = 'stop.errors.latitudeInvalid';
const LONGITUDE_INVALID = 'stop.errors.longitudeInvalid';

const errorKeys = [
  TITLE_REQUIRED,
  DATE_INVALID,
  DAY_OUT_OF_RANGE,
  PAST_DATE,
  TIME_INVALID,
  DURATION_INVALID,
  ENDS_AFTER_MIDNIGHT,
  URL_INVALID,
  LATITUDE_INVALID,
  LONGITUDE_INVALID,
] as const;
export type StopErrorKey = (typeof errorKeys)[number];

const isErrorKey = (message: string): message is StopErrorKey =>
  (errorKeys as readonly string[]).includes(message);

const errorFields = [
  'title',
  'date',
  'startTime',
  'duration',
  'url',
  'latitude',
  'longitude',
] as const;
type ErrorField = (typeof errorFields)[number];
export type StopFormErrors = Partial<Record<ErrorField, StopErrorKey>>;

const isErrorField = (field: unknown): field is ErrorField =>
  (errorFields as readonly unknown[]).includes(field);

// Accepts a comma as well as a dot, because the Polish decimal separator is a comma.
export const parseCoordinate = (value: string, max: number): number | null => {
  const text = value.trim().replace(',', '.');
  if (!/^-?\d{1,3}(\.\d+)?$/.test(text)) {
    return null;
  }
  const number = Number(text);
  return Math.abs(number) <= max ? number : null;
};

type StopFormSchemaOptions = {
  today: string;
  tripStart: string;
  tripEnd: string;
  keepDate: string | null;
};

export const createStopFormSchema = ({
  today,
  tripStart,
  tripEnd,
  keepDate,
}: StopFormSchemaOptions) =>
  z
    .object({
      type: z.enum(stopTypes),
      title: z.string().trim().min(1, { error: TITLE_REQUIRED }),
      date: createIsoDateSchema(DATE_INVALID),
      startTime: z.string().trim().regex(TIME_PATTERN, { error: TIME_INVALID }),
      duration: z
        .string()
        .trim()
        .regex(/^\d{1,4}$/, { error: DURATION_INVALID })
        .transform(Number)
        .pipe(z.number().max(MAX_DURATION_MINUTES, { error: DURATION_INVALID })),
      notes: z.string().trim(),
      url: z
        .string()
        .trim()
        .refine((value) => value === '' || HTTPS_URL_PATTERN.test(value), { error: URL_INVALID }),
      latitude: z.string().trim(),
      longitude: z.string().trim(),
    })
    .superRefine((values, context) => {
      if (values.latitude !== '' || values.longitude !== '') {
        if (parseCoordinate(values.latitude, MAX_LATITUDE) === null) {
          context.addIssue({ code: 'custom', path: ['latitude'], message: LATITUDE_INVALID });
        }
        if (parseCoordinate(values.longitude, MAX_LONGITUDE) === null) {
          context.addIssue({ code: 'custom', path: ['longitude'], message: LONGITUDE_INVALID });
        }
      }
      if (values.date !== keepDate) {
        if (values.date < tripStart || values.date > tripEnd) {
          context.addIssue({ code: 'custom', path: ['date'], message: DAY_OUT_OF_RANGE });
        } else if (values.date < today) {
          context.addIssue({ code: 'custom', path: ['date'], message: PAST_DATE });
        }
      }
      if (timeToMinutes(values.startTime) + values.duration > MAX_DURATION_MINUTES) {
        context.addIssue({ code: 'custom', path: ['duration'], message: ENDS_AFTER_MIDNIGHT });
      }
    })
    .transform(({ duration, latitude, longitude, ...rest }): StopInput => {
      const parsedLatitude = parseCoordinate(latitude, MAX_LATITUDE);
      const parsedLongitude = parseCoordinate(longitude, MAX_LONGITUDE);
      return {
        ...rest,
        durationMin: duration,
        coordinates:
          parsedLatitude !== null && parsedLongitude !== null
            ? { latitude: parsedLatitude, longitude: parsedLongitude }
            : null,
      };
    });

export type StopFormResult =
  | { success: true; data: StopInput }
  | { success: false; errors: StopFormErrors };

export const validateStopForm = (
  values: StopFormValues,
  options: StopFormSchemaOptions,
): StopFormResult => {
  const result = createStopFormSchema(options).safeParse(values);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: StopFormErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (isErrorField(field) && isErrorKey(issue.message)) {
      errors[field] ??= issue.message;
    }
  }
  return { success: false, errors };
};
