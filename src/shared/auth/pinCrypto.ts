import * as Crypto from 'expo-crypto';

export const PIN_LENGTH = 6;

const SALT_BYTES = 16;

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

// True for exactly six digits.
export const isValidPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);

// A random value that is mixed into the hash, so the same PIN gives a different hash on every
// device.
export const generateSalt = (): string => toHex(Crypto.getRandomBytes(SALT_BYTES));

// SHA-256 of the salt and the PIN. The PIN itself is never stored.
//
// A six digit PIN has only a million possible values, so a hash alone cannot stop someone who
// has it from trying them all. What protects the PIN is that the hash lives in secure storage
// (Keychain, Keystore) and that wrong guesses in the app are limited (see `pinLockout.ts`).
export const hashPin = async (pin: string, salt: string): Promise<string> =>
  Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);

// Compares two hashes in a time that does not depend on where they first differ.
export const hashesMatch = (a: string, b: string): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < a.length; index++) {
    difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return difference === 0;
};
