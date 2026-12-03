import { firstStep, getCopyKeys, parseMode } from './pinFlow';

describe('parseMode', () => {
  it('reads change and remove', () => {
    expect(parseMode('change')).toBe('change');
    expect(parseMode('remove')).toBe('remove');
  });

  it.each([undefined, '', 'set', 'delete', 'CHANGE'])('means "set" for %p', (value) => {
    expect(parseMode(value)).toBe('set');
  });
});

describe('firstStep', () => {
  it('asks for the new PIN when there is no PIN yet', () => {
    expect(firstStep('set')).toBe('new');
  });

  it('asks for the current PIN before changing or removing it', () => {
    expect(firstStep('change')).toBe('current');
    expect(firstStep('remove')).toBe('current');
  });
});

describe('getCopyKeys', () => {
  it.each([
    ['set', 'new', 'pin.set.title'],
    ['set', 'confirm', 'pin.set.confirmTitle'],
    ['change', 'current', 'pin.change.currentTitle'],
    ['change', 'new', 'pin.change.newTitle'],
    ['change', 'confirm', 'pin.set.confirmTitle'],
    ['remove', 'current', 'pin.remove.title'],
  ] as const)('%s, step %s: %s', (mode, step, title) => {
    expect(getCopyKeys(mode, step).title).toBe(title);
  });
});
