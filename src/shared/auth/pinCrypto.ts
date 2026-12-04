import * as Crypto from 'expo-crypto';

export const PIN_LENGTH = 6;

const SALT_BYTES = 16;

const toHex = (bytes: Uint8Array): string =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export const isValidPin = (pin: string): boolean => new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);

export const generateSalt = (): string => toHex(Crypto.getRandomBytes(SALT_BYTES));

// A six digit PIN has only a million values, so the hash alone does not protect it: the hash lives in secure storage
// and wrong guesses are limited (see `pinLockout.ts`).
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
