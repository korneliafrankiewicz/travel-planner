import { createHash, randomBytes } from 'node:crypto';

// Only a hash is stored, so a copy of the database cannot be used to act as a user. A fast hash is
// fine here: unlike passwords, tokens are random, not chosen by a person.

export const generateToken = (): string => randomBytes(32).toString('base64url');

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
