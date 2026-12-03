// How wrong PIN guesses are slowed down. After the last attempt the user is logged out, so a
// stolen phone cannot be used to try every PIN.
export const FREE_ATTEMPTS = 4;
export const MAX_ATTEMPTS = 10;

// Seconds to wait after the given number of wrong guesses in a row.
const WAITS_IN_SECONDS: Record<number, number> = {
  5: 30,
  6: 60,
  7: 5 * 60,
  8: 15 * 60,
  9: 60 * 60,
};

// 0 means "try again right away".
export const lockoutSeconds = (failedAttempts: number): number =>
  WAITS_IN_SECONDS[failedAttempts] ?? 0;

export const attemptsLeft = (failedAttempts: number): number =>
  Math.max(0, MAX_ATTEMPTS - failedAttempts);
