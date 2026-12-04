import { addDays, daysBetween, parseLocalDate, startOfDay, toIsoDate } from './date';

describe('parseLocalDate / toIsoDate', () => {
  it('parses a date as local midnight', () => {
    const date = parseLocalDate('2026-12-13');
    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([2026, 11, 13]);
    expect([date.getHours(), date.getMinutes()]).toEqual([0, 0]);
  });

  it('round-trips through toIsoDate', () => {
    for (const iso of ['2026-01-01', '2026-12-31', '2028-02-29', '2027-03-28']) {
      expect(toIsoDate(parseLocalDate(iso))).toBe(iso);
    }
  });

  it('pads month and day with zeros', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('daysBetween', () => {
  it('counts whole calendar days', () => {
    expect(daysBetween(new Date(2026, 10, 20), new Date(2026, 11, 13))).toBe(23);
    expect(daysBetween(new Date(2026, 11, 13), new Date(2026, 10, 20))).toBe(-23);
    expect(daysBetween(new Date(2026, 10, 20), new Date(2026, 10, 20))).toBe(0);
  });

  it('ignores the time of day', () => {
    expect(daysBetween(new Date(2026, 10, 20, 23, 59), new Date(2026, 10, 21, 0, 1))).toBe(1);
  });

  it('is not skewed by daylight saving changes', () => {
    // The clocks change in Poland on 2027-03-28 (spring) and 2026-10-25 (autumn).
    expect(daysBetween(parseLocalDate('2027-03-27'), parseLocalDate('2027-03-29'))).toBe(2);
    expect(daysBetween(parseLocalDate('2026-10-24'), parseLocalDate('2026-10-26'))).toBe(2);
  });
});

describe('startOfDay / addDays', () => {
  it('drops the time', () => {
    const date = startOfDay(new Date(2026, 5, 10, 17, 45, 12));
    expect([date.getHours(), date.getMinutes(), date.getSeconds()]).toEqual([0, 0, 0]);
  });

  it('adds days across month and year boundaries', () => {
    expect(toIsoDate(addDays(parseLocalDate('2026-12-30'), 3))).toBe('2027-01-02');
    expect(toIsoDate(addDays(parseLocalDate('2026-03-01'), -1))).toBe('2026-02-28');
  });
});
