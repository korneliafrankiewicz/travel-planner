import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { NewTripInput } from '../../../store/tripsStore';
import { toIsoDate } from '@/shared/utils/date';
import { validateNewTrip, type NewTripValues } from '../schema/newTripSchema';
import { selectDateInRange } from '../utils/calendar';

export const useTripForm = (
  initialValues: NewTripValues,
  onSave: (input: NewTripInput) => void,
) => {
  const router = useRouter();

  const [values, setValues] = useState<NewTripValues>(initialValues);
  const [submitted, setSubmitted] = useState(false);
  const [today] = useState(() => toIsoDate(new Date()));

  const validation = validateNewTrip(values, {
    today,
    keepStartDate: initialValues.startDate,
  });
  const errors = submitted && !validation.success ? validation.errors : {};

  const setField = (field: 'title' | 'destination' | 'notes', value: string) =>
    setValues((current) => ({ ...current, [field]: value }));

  const selectDate = (date: string) => {
    if (date < today) {
      return;
    }
    setValues((current) => ({ ...current, ...selectDateInRange(current, date) }));
  };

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

  return { values, errors, today, setField, selectDate, submit, close };
};

export type TripFormState = ReturnType<typeof useTripForm>;
