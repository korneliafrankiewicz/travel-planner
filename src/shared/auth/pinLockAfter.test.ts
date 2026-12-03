import { DEFAULT_LOCK_AFTER, LOCK_AFTER_VALUES, shouldLock } from './pinLockAfter';

const MINUTE = 60 * 1000;

describe('the options', () => {
  it('are immediately, 5, 10 and 15 minutes, and only when the app starts', () => {
    expect([...LOCK_AFTER_VALUES]).toEqual([
      'immediately',
      'fiveMinutes',
      'tenMinutes',
      'fifteenMinutes',
      'appStart',
    ]);
  });

  it('start with 10 minutes', () => {
    expect(DEFAULT_LOCK_AFTER).toBe('tenMinutes');
  });
});

describe('shouldLock', () => {
  it('locks at once, however short the time away, when set to immediately', () => {
    expect(shouldLock('immediately', 0)).toBe(true);
    expect(shouldLock('immediately', 1)).toBe(true);
  });

  it.each([
    ['fiveMinutes', 5],
    ['tenMinutes', 10],
    ['fifteenMinutes', 15],
  ] as const)('locks %s only after the time is up', (lockAfter, minutes) => {
    expect(shouldLock(lockAfter, minutes * MINUTE - 1)).toBe(false);
    expect(shouldLock(lockAfter, minutes * MINUTE)).toBe(true);
    expect(shouldLock(lockAfter, minutes * MINUTE + 1)).toBe(true);
  });

  it('does not lock a short trip to another app', () => {
    expect(shouldLock('tenMinutes', 30 * 1000)).toBe(false);
  });

  it('never locks on return when set to only when the app starts, however long the time away', () => {
    expect(shouldLock('appStart', 0)).toBe(false);
    expect(shouldLock('appStart', 24 * 60 * MINUTE)).toBe(false);
  });

  it('locks when the clock went back while the app was away, because the time cannot be trusted', () => {
    expect(shouldLock('tenMinutes', -1)).toBe(true);
    expect(shouldLock('fifteenMinutes', -5 * MINUTE)).toBe(true);
    expect(shouldLock('immediately', -1)).toBe(true);
  });

  it('still never locks on return when set to only when the app starts, even if the clock went back', () => {
    expect(shouldLock('appStart', -1)).toBe(false);
  });
});
