import { z } from 'zod';

const MAX_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
// A limit: hashing a huge password would keep the server busy.
export const MAX_PASSWORD_LENGTH = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_TOKEN_LENGTH = 200;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'is required')
  .max(MAX_EMAIL_LENGTH, 'is too long')
  .regex(EMAIL_PATTERN, 'must be an email address');

// Passwords are never trimmed: spaces can be part of one.
const newPassword = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `must be at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH, `must be at most ${MAX_PASSWORD_LENGTH} characters`)
  .refine((value) => /[\p{L}]/u.test(value) && /\d/.test(value), 'must have letters and numbers');

export const registerSchema = z.strictObject({
  name: z.string().trim().min(1, 'is required').max(MAX_NAME_LENGTH, 'is too long'),
  email,
  password: newPassword,
});

// Log in skips the new-password rules, so an older, weaker password keeps working.
export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'is required').max(MAX_PASSWORD_LENGTH, 'is too long'),
});

// Asks for the password again, so a stolen session alone cannot delete the account.
export const deleteAccountSchema = z.strictObject({
  password: z.string().min(1, 'is required').max(MAX_PASSWORD_LENGTH, 'is too long'),
});

export const passwordResetSchema = z.strictObject({ email });

export const passwordResetConfirmSchema = z.strictObject({
  token: z.string().min(1, 'is required').max(MAX_TOKEN_LENGTH, 'is too long'),
  password: newPassword,
});

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type DeleteAccountInput = z.output<typeof deleteAccountSchema>;

// The password hash never leaves the server.
export type PublicUser = { id: string; name: string; email: string };
