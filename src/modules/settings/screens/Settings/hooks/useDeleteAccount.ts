import { useState } from 'react';

import { useSessionStore } from '@/shared/auth/sessionStore';
import { AuthError } from '@/shared/auth/types';
import { clearTripData } from '@/modules/trips/screens/TripList/store/clearTripData';

// Translation keys (in the `settings` namespace) for what can go wrong.
export type DeleteAccountErrorKey =
  | 'required'
  | 'invalidCredentials'
  | 'rateLimited'
  | 'network'
  | 'unknown';

// A session that is no longer valid means the account cannot be reached with this device, which
// the person cannot fix here, so it gets the general message like any other failure.
const errorKeyFor = (error: unknown): DeleteAccountErrorKey => {
  if (error instanceof AuthError) {
    switch (error.code) {
      case 'invalidCredentials':
      case 'rateLimited':
      case 'network':
        return error.code;
    }
  }
  return 'unknown';
};

// The state of the "Delete account" dialog: the password typed, whether the request is
// running, and what went wrong. When it works the session ends and the app leaves Settings.
export const useDeleteAccount = () => {
  const deleteAccount = useSessionStore((state) => state.deleteAccount);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorKey, setErrorKey] = useState<DeleteAccountErrorKey | null>(null);

  const openDialog = () => {
    setPassword('');
    setErrorKey(null);
    setOpen(true);
  };

  // Not while the request runs: the account could be gone with the dialog already closed.
  const closeDialog = () => {
    if (!busy) {
      setOpen(false);
      setPassword('');
      setErrorKey(null);
    }
  };

  const changePassword = (value: string) => {
    setPassword(value);
    setErrorKey(null);
  };

  const submit = async () => {
    if (busy) {
      return;
    }
    if (password === '') {
      setErrorKey('required');
      return;
    }
    setBusy(true);
    setErrorKey(null);
    try {
      await deleteAccount(password, clearTripData);
      setOpen(false);
      setPassword('');
    } catch (error) {
      setErrorKey(errorKeyFor(error));
    } finally {
      setBusy(false);
    }
  };

  return { open, password, busy, errorKey, openDialog, closeDialog, changePassword, submit };
};
