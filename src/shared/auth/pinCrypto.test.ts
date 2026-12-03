import { generateSalt, hashesMatch, hashPin, isValidPin, PIN_LENGTH } from './pinCrypto';

describe('isValidPin', () => {
  it('accepts exactly six digits', () => {
    expect(PIN_LENGTH).toBe(6);
    expect(isValidPin('123456')).toBe(true);
    expect(isValidPin('000000')).toBe(true);
  });

  it.each(['', '12345', '1234567', '12345a', '12 456', '１２３４５６', '12345\n'])(
    'refuses "%s"',
    (pin) => {
      expect(isValidPin(pin)).toBe(false);
    },
  );
});

describe('generateSalt', () => {
  it('gives a different hex value every time', () => {
    const salts = new Set(Array.from({ length: 20 }, generateSalt));

    expect(salts.size).toBe(20);
    for (const salt of salts) {
      expect(salt).toMatch(/^[0-9a-f]{32}$/);
    }
  });
});

describe('hashPin', () => {
  it('is the same for the same PIN and salt', async () => {
    expect(await hashPin('123456', 'salt')).toBe(await hashPin('123456', 'salt'));
  });

  it('changes with the PIN and with the salt', async () => {
    const base = await hashPin('123456', 'salt');

    expect(await hashPin('123457', 'salt')).not.toBe(base);
    expect(await hashPin('123456', 'other')).not.toBe(base);
  });

  it('does not contain the PIN', async () => {
    expect(await hashPin('123456', 'salt')).not.toContain('123456');
  });
});

describe('hashesMatch', () => {
  it('is true only for equal hashes', () => {
    expect(hashesMatch('abc', 'abc')).toBe(true);
    expect(hashesMatch('abc', 'abd')).toBe(false);
    expect(hashesMatch('abc', 'abcd')).toBe(false);
    expect(hashesMatch('', '')).toBe(true);
  });
});
