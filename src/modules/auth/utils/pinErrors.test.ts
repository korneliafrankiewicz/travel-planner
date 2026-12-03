import { toPinError } from './pinErrors';

const NOW = 1_000_000;

describe('toPinError', () => {
  it('says "wrong PIN" for the first wrong guesses', () => {
    expect(toPinError({ type: 'wrong', failedAttempts: 1, lockedUntil: 0 }, NOW)).toEqual({
      type: 'wrong',
    });
    expect(toPinError({ type: 'wrong', failedAttempts: 3, lockedUntil: 0 }, NOW)).toEqual({
      type: 'wrong',
    });
  });

  it('starts counting the attempts that are left from the fourth wrong guess', () => {
    expect(toPinError({ type: 'wrong', failedAttempts: 4, lockedUntil: 0 }, NOW)).toEqual({
      type: 'wrongWithAttempts',
      attemptsLeft: 6,
    });
    expect(toPinError({ type: 'wrong', failedAttempts: 9, lockedUntil: 0 }, NOW)).toEqual({
      type: 'wrongWithAttempts',
      attemptsLeft: 1,
    });
  });

  it('asks the user to wait when a wait has started, whatever else is true', () => {
    const lockedUntil = NOW + 30_000;

    expect(toPinError({ type: 'wrong', failedAttempts: 5, lockedUntil }, NOW)).toEqual({
      type: 'waiting',
      lockedUntil,
    });
    expect(toPinError({ type: 'waiting', lockedUntil }, NOW)).toEqual({
      type: 'waiting',
      lockedUntil,
    });
  });

  it('does not ask for a wait that is already over', () => {
    expect(toPinError({ type: 'waiting', lockedUntil: NOW - 1 }, NOW)).toEqual({ type: 'wrong' });
  });
});
