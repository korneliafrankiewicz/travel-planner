import { useState } from 'react';

import { useSessionStore } from '@/shared/auth/sessionStore';

import { useAuthSubmit } from '../../../hooks/useAuthSubmit';
import { emptyLogInValues, validateLogIn, type LogInValues } from '../../../schema/authSchemas';

export const useLoginForm = () => {
  const signIn = useSessionStore((state) => state.signIn);
  const [values, setValues] = useState<LogInValues>(emptyLogInValues);
  const [submitted, setSubmitted] = useState(false);
  const { submitting, errorKey, run, clearError } = useAuthSubmit();

  const validation = validateLogIn(values);
  const errors = submitted && !validation.success ? validation.errors : {};

  const setField = (field: keyof LogInValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    clearError();
  };

  const submit = () => {
    setSubmitted(true);
    if (validation.success) {
      void run(() => signIn(validation.data));
    }
  };

  return { values, errors, formErrorKey: errorKey, submitting, setField, submit };
};
