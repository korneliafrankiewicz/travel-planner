import { AuthError, type AuthErrorCode } from '@/shared/auth/types';

export type AuthFormErrorKey =
  | 'formErrors.invalidCredentials'
  | 'formErrors.emailTaken'
  | 'formErrors.invalidResetToken'
  | 'formErrors.rateLimited'
  | 'formErrors.network'
  | 'formErrors.unknown';

const keys: Record<AuthErrorCode, AuthFormErrorKey> = {
  invalidCredentials: 'formErrors.invalidCredentials',
  emailTaken: 'formErrors.emailTaken',
  invalidResetToken: 'formErrors.invalidResetToken',
  rateLimited: 'formErrors.rateLimited',
  network: 'formErrors.network',
  invalidSession: 'formErrors.unknown',
  unknown: 'formErrors.unknown',
};

export const toFormErrorKey = (error: unknown): AuthFormErrorKey =>
  error instanceof AuthError ? keys[error.code] : 'formErrors.unknown';
