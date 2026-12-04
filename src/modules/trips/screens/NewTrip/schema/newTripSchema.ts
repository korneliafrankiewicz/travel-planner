import { z } from 'zod';

import { createIsoDateSchema } from '../../../schema/tripSchema';
import type { NewTripInput } from '../../../store/tripsStore';

export type NewTripValues = {
  title: string;
  destination: string;
  notes: string;
  startDate: string | null;
  endDate: string | null;
};

export const emptyNewTripValues: NewTripValues = {
  title: '',
  destination: '',
  notes: '',
  startDate: null,
  endDate: null,
};

const TITLE_REQUIRED = 'form.errors.titleRequired';
const DATES_REQUIRED = 'form.errors.datesRequired';
const PAST_DATE = 'form.errors.pastDate';
const END_BEFORE_START = 'form.errors.endBeforeStart';

type DateErrorKey = typeof DATES_REQUIRED | typeof PAST_DATE | typeof END_BEFORE_START;
const dateErrorKeys: readonly string[] = [DATES_REQUIRED, PAST_DATE, END_BEFORE_START];

export type NewTripErrors = {
  title?: typeof TITLE_REQUIRED;
  dates?: DateErrorKey;
};

type NewTripSchemaOptions = {
  today: string;
  keepStartDate?: string | null;
};

export const createNewTripSchema = ({ today, keepStartDate = null }: NewTripSchemaOptions) =>
  z
    .object({
      title: z.string().trim().min(1, { error: TITLE_REQUIRED }),
      destination: z.string().trim(),
      notes: z.string().trim(),
      startDate: createIsoDateSchema(DATES_REQUIRED),
      endDate: createIsoDateSchema(DATES_REQUIRED),
    })
    .superRefine((values, context) => {
      if (values.endDate < values.startDate) {
        context.addIssue({ code: 'custom', path: ['endDate'], message: END_BEFORE_START });
      }
      if (values.startDate < today && values.startDate !== keepStartDate) {
        context.addIssue({ code: 'custom', path: ['startDate'], message: PAST_DATE });
      }
    });

export type NewTripResult =
  | { success: true; data: NewTripInput }
  | { success: false; errors: NewTripErrors };

const isDateErrorKey = (message: string): message is DateErrorKey =>
  dateErrorKeys.includes(message);

export const validateNewTrip = (
  values: NewTripValues,
  options: NewTripSchemaOptions,
): NewTripResult => {
  const result = createNewTripSchema(options).safeParse(values);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: NewTripErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field === 'title' && issue.message === TITLE_REQUIRED) {
      errors.title ??= TITLE_REQUIRED;
    } else if ((field === 'startDate' || field === 'endDate') && isDateErrorKey(issue.message)) {
      errors.dates ??= issue.message;
    }
  }
  return { success: false, errors };
};
