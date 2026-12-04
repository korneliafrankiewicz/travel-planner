export type PasswordStrength = 'weak' | 'fair' | 'strong';

export const MIN_PASSWORD_LENGTH = 8;
const LONG_PASSWORD_LENGTH = 12;

export const getPasswordStrength = (password: string): PasswordStrength | null => {
  if (password === '') {
    return null;
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return 'weak';
  }
  const points = [
    true,
    password.length >= LONG_PASSWORD_LENGTH,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

  return points <= 2 ? 'weak' : points === 3 ? 'fair' : 'strong';
};
