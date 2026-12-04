import Constants from 'expo-constants';

import { resolveApiTarget } from './apiUrl';

// Without `EXPO_PUBLIC_API_URL` it is a stand-in that accepts any password: a release must set the server address (https).
export const apiTarget = resolveApiTarget({
  // Must be written exactly like this: Expo only replaces `process.env.EXPO_PUBLIC_...` when it
  // is spelled out in full.
  configured: process.env.EXPO_PUBLIC_API_URL,
  hostUri: Constants.expoConfig?.hostUri,
  isDev: __DEV__,
});

if (__DEV__) {
  console.info(
    apiTarget.kind === 'http'
      ? `[auth] Using the back end at ${apiTarget.baseUrl}`
      : '[auth] Using the built-in stand-in service (no server). Set EXPO_PUBLIC_API_URL to use the server.',
  );
}
