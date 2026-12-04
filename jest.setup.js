// AsyncStorage needs its native module, which does not exist in tests. Use the in-memory
// mock that ships with the package.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The device language comes from a native module. Tests run on an "English" device unless a
// test sets up something else.
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

// The map is a native view. In tests it is a plain view; tests tap it with
// `fireEvent(map, 'press', { nativeEvent: { coordinate } })`. Every marker is a button that
// calls `onCalloutPress` and shows its children (the numbers and distance labels of the day
// route). A marker with a title is found by "pin: <title>, <description>"; one without
// (the location picker's pin) by "pin at <latitude>, <longitude>". A polyline lists the
// points it joins as "line: lat,lng lat,lng".
jest.mock('react-native-maps', () => {
  const { createElement } = require('react');
  const { Pressable, View } = require('react-native');
  const MapView = ({ children, accessibilityLabel }) =>
    createElement(View, { testID: 'map-view', accessibilityLabel }, children);
  const Marker = ({ title, description, coordinate, onCalloutPress, children }) =>
    createElement(
      Pressable,
      {
        testID: 'map-pin',
        accessibilityRole: 'button',
        accessibilityLabel:
          title !== undefined
            ? `pin: ${title}${description !== undefined ? `, ${description}` : ''}`
            : `pin at ${coordinate.latitude}, ${coordinate.longitude}`,
        onPress: onCalloutPress,
      },
      children,
    );
  const Polyline = ({ coordinates }) =>
    createElement(View, {
      testID: 'map-line',
      accessibilityLabel: `line: ${coordinates.map((c) => `${c.latitude},${c.longitude}`).join(' ')}`,
    });
  return { __esModule: true, default: MapView, Marker, Polyline };
});

// Secure storage is a native module. In tests it is an in-memory store, and tests can read
// and clear it through the exported helper: `require('expo-secure-store').__store`.
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    __store: store,
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    isAvailableAsync: jest.fn(async () => true),
    getItemAsync: jest.fn(async (key) => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key) => {
      store.delete(key);
    }),
  };
});

// Hashing and random bytes come from a native module. In tests they come from Node's own crypto,
// so a hash is a real SHA-256 and two salts are really different.
jest.mock('expo-crypto', () => {
  const nodeCrypto = require('node:crypto');
  return {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    getRandomBytes: jest.fn((count) => new Uint8Array(nodeCrypto.randomBytes(count))),
    randomUUID: jest.fn(() => nodeCrypto.randomUUID()),
    digestStringAsync: jest.fn(async (algorithm, data) =>
      nodeCrypto.createHash('sha256').update(data).digest('hex'),
    ),
  };
});

// Face ID and fingerprints are a native module. In tests a device has biometrics set up and
// every try passes. A test changes that with `jest.mocked(...).mockResolvedValue(...)`.
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

// Tests never use a real auth service, or the stand-in: the module that picks one is replaced by
// methods that fail loudly. A test that needs the service mocks it itself (see authTestUtils).
jest.mock('@/shared/auth/authService', () => {
  const notMocked = (name) =>
    jest.fn(async () => {
      throw new Error(`authService.${name} was called in a test that did not mock it`);
    });
  return {
    authService: {
      signIn: notMocked('signIn'),
      signUp: notMocked('signUp'),
      signOut: notMocked('signOut'),
      getUser: notMocked('getUser'),
      requestPasswordReset: notMocked('requestPasswordReset'),
      confirmPasswordReset: notMocked('confirmPasswordReset'),
    },
  };
});
