jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
}));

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

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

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
