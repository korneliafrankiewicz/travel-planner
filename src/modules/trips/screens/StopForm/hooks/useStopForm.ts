import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { StopInput } from '../../../schema/stopSchema';
import { toIsoDate } from '@/shared/utils/date';
import { getTripDays, type DateRange } from '../../../utils/tripDates';
import { validateStopForm, type StopFormValues } from '../schema/stopFormSchema';

type UseStopFormOptions = {
  trip: DateRange;
  initialValues: StopFormValues;
  keepDate: string | null;
  onSave: (input: StopInput) => void;
};

export type DayOption = {
  date: string;
  dayNumber: number | null;
  disabled: boolean;
};

export const useStopForm = ({ trip, initialValues, keepDate, onSave }: UseStopFormOptions) => {
  const router = useRouter();

  const [values, setValues] = useState<StopFormValues>(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [today] = useState(() => toIsoDate(new Date()));

  const validation = validateStopForm(values, {
    today,
    tripStart: trip.startDate,
    tripEnd: trip.endDate,
    keepDate,
  });
  const errors = submitted && !validation.success ? validation.errors : {};

  const tripDays = getTripDays(trip);
  const dates =
    keepDate !== null && !tripDays.includes(keepDate) ? [...tripDays, keepDate].sort() : tripDays;
  const days: DayOption[] = dates.map((date) => {
    const index = tripDays.indexOf(date);
    return {
      date,
      dayNumber: index === -1 ? null : index + 1,
      disabled: date < today && date !== keepDate,
    };
  });

  const setField = <Field extends keyof StopFormValues>(
    field: Field,
    value: StopFormValues[Field],
  ) => setValues((current) => ({ ...current, [field]: value }));

  const close = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const submit = () => {
    setSubmitted(true);
    if (!validation.success) {
      return;
    }
    onSave(validation.data);
    close();
  };

  return { values, errors, days, setField, submit, close };
};

export type StopFormState = ReturnType<typeof useStopForm>;
