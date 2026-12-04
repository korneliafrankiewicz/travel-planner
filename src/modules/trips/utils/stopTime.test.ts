import { formatTimeSpan, getStopEndMinutes } from './stopTime';

// Newer ICU versions put narrow no-break spaces in times such as "9:30 AM".
const normalizeSpaces = (text: string) => text.replace(/[   ]/g, ' ');

describe('getStopEndMinutes', () => {
  it('is the start plus the duration', () => {
    expect(getStopEndMinutes({ startTime: '09:00', durationMin: 90 })).toBe(630);
  });

  it('is the start for a stop without duration', () => {
    expect(getStopEndMinutes({ startTime: '09:00', durationMin: 0 })).toBe(540);
  });

  it('can reach midnight exactly', () => {
    expect(getStopEndMinutes({ startTime: '23:00', durationMin: 60 })).toBe(1440);
  });
});

describe('formatTimeSpan', () => {
  it('shows the start and the end', () => {
    expect(formatTimeSpan({ startTime: '09:00', durationMin: 90 }, 'pl')).toBe('9:00 – 10:30');
    expect(normalizeSpaces(formatTimeSpan({ startTime: '09:00', durationMin: 90 }, 'en'))).toBe(
      '9:00 AM – 10:30 AM',
    );
  });

  it('shows only the start for a stop without duration', () => {
    const text = formatTimeSpan({ startTime: '09:00', durationMin: 0 }, 'pl');
    expect(text).toBe('9:00');
    expect(text).not.toContain('–');
  });
});
