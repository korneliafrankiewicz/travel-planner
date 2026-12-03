import * as SecureStore from 'expo-secure-store';

import {
  clearPinRecord,
  isPinSupported,
  loadPinRecord,
  savePinRecord,
  type PinRecord,
} from './pinStorage';

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;
const isAvailable = jest.mocked(SecureStore.isAvailableAsync);

const record: PinRecord = {
  salt: 'salt',
  hash: 'hash',
  failedAttempts: 2,
  lockedUntil: 1000,
  biometric: false,
  lockAfter: 'tenMinutes',
};

beforeEach(() => {
  store.clear();
  jest.clearAllMocks();
  isAvailable.mockResolvedValue(true);
  // A record that cannot be read is reported in development; the tests that cause it expect that.
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('on a phone', () => {
  it('saves the record in secure storage and reads it back', async () => {
    expect(await savePinRecord(record)).toBe(true);

    expect(await loadPinRecord()).toEqual(record);
    expect([...store.keys()]).toEqual(['auth.pin']);
  });

  it('keeps it on this device only', async () => {
    await savePinRecord(record);

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('auth.pin', expect.any(String), {
      keychainAccessible: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    });
  });

  it('never keeps the PIN itself, only a salt and a hash', async () => {
    await savePinRecord({
      salt: 's',
      hash: 'h',
      failedAttempts: 0,
      lockedUntil: 0,
      biometric: false,
      lockAfter: 'tenMinutes',
    });

    expect(Object.keys(JSON.parse(store.get('auth.pin') as string)).sort()).toEqual([
      'biometric',
      'failedAttempts',
      'hash',
      'lockAfter',
      'lockedUntil',
      'salt',
    ]);
  });

  it('keeps whether biometric unlock is on', async () => {
    await savePinRecord({ ...record, biometric: true });

    expect(await loadPinRecord()).toMatchObject({ biometric: true });
  });

  it('reads a PIN saved before biometric unlock existed, with biometric unlock off', async () => {
    store.set(
      'auth.pin',
      JSON.stringify({ salt: 'salt', hash: 'hash', failedAttempts: 1, lockedUntil: 0 }),
    );

    expect(await loadPinRecord()).toEqual({
      salt: 'salt',
      hash: 'hash',
      failedAttempts: 1,
      lockedUntil: 0,
      biometric: false,
      lockAfter: 'tenMinutes',
    });
  });

  it('keeps how long the app may be away before it locks', async () => {
    await savePinRecord({ ...record, lockAfter: 'appStart' });

    expect(await loadPinRecord()).toMatchObject({ lockAfter: 'appStart' });
  });

  it('gives a PIN that was saved before "lock after" existed the default of 10 minutes', async () => {
    store.set(
      'auth.pin',
      JSON.stringify({ salt: 'salt', hash: 'hash', failedAttempts: 0, lockedUntil: 0, biometric: true }),
    );

    expect(await loadPinRecord()).toMatchObject({ biometric: true, lockAfter: 'tenMinutes' });
  });

  it('keeps the PIN, with the default, when "lock after" holds a value that is not an option', async () => {
    store.set('auth.pin', JSON.stringify({ ...record, lockAfter: 'oneMinute' }));

    expect(await loadPinRecord()).toMatchObject({ hash: 'hash', lockAfter: 'tenMinutes' });
  });

  it('reads nothing when no PIN was saved', async () => {
    expect(await loadPinRecord()).toBeNull();
  });

  it('forgets the PIN', async () => {
    await savePinRecord(record);
    await clearPinRecord();

    expect(await loadPinRecord()).toBeNull();
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['JSON of another shape', JSON.stringify({ pin: '123456' })],
    ['a negative counter', JSON.stringify({ ...record, failedAttempts: -1 })],
    ['an empty hash', JSON.stringify({ ...record, hash: '' })],
    ['a biometric flag that is not true or false', JSON.stringify({ ...record, biometric: 'yes' })],
  ])('treats %s as no PIN', async (_name, raw) => {
    store.set('auth.pin', raw);

    expect(await loadPinRecord()).toBeNull();
  });

  it('does not throw when secure storage fails', async () => {
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('keychain'));
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keychain'));
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('keychain'));

    expect(await loadPinRecord()).toBeNull();
    expect(await savePinRecord(record)).toBe(false);
    await expect(clearPinRecord()).resolves.toBeUndefined();
  });
});

describe('where there is no secure storage (the web)', () => {
  beforeEach(() => {
    isAvailable.mockResolvedValue(false);
  });

  it('is not supported', async () => {
    expect(await isPinSupported()).toBe(false);
  });

  it('saves nothing anywhere', async () => {
    expect(await savePinRecord(record)).toBe(false);

    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
    expect(await loadPinRecord()).toBeNull();
  });

  it('is not supported when asking fails either', async () => {
    isAvailable.mockRejectedValue(new Error('no module'));

    expect(await isPinSupported()).toBe(false);
  });
});
