import { attemptsLeft, FREE_ATTEMPTS, lockoutSeconds, MAX_ATTEMPTS } from './pinLockout';

describe('lockoutSeconds', () => {
  it('lets the first guesses through without a wait', () => {
    for (let attempts = 0; attempts <= FREE_ATTEMPTS; attempts++) {
      expect(lockoutSeconds(attempts)).toBe(0);
    }
  });

  it('makes the wait longer with every wrong guess after that', () => {
    const waits = [5, 6, 7, 8, 9].map(lockoutSeconds);

    expect(waits).toEqual([30, 60, 300, 900, 3600]);
    expect([...waits].sort((a, b) => a - b)).toEqual(waits);
  });

  it('has no wait for the last guess, because that one logs the user out', () => {
    expect(lockoutSeconds(MAX_ATTEMPTS)).toBe(0);
  });
});

describe('attemptsLeft', () => {
  it('counts down to zero and never below', () => {
    expect(attemptsLeft(0)).toBe(MAX_ATTEMPTS);
    expect(attemptsLeft(4)).toBe(6);
    expect(attemptsLeft(MAX_ATTEMPTS)).toBe(0);
    expect(attemptsLeft(MAX_ATTEMPTS + 3)).toBe(0);
  });
});
