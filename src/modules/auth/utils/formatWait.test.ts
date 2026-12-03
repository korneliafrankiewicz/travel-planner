import { formatWait } from './formatWait';

describe('formatWait', () => {
  it.each([
    [30, '0:30'],
    [59, '0:59'],
    [60, '1:00'],
    [300, '5:00'],
    [3600, '60:00'],
    [0, '0:00'],
  ])('shows %i seconds as %s', (seconds, text) => {
    expect(formatWait(seconds)).toBe(text);
  });

  it('rounds up, so the wait never reads 0:00 while there is still some left', () => {
    expect(formatWait(0.2)).toBe('0:01');
    expect(formatWait(29.1)).toBe('0:30');
  });

  it('never shows a negative wait', () => {
    expect(formatWait(-5)).toBe('0:00');
  });
});
