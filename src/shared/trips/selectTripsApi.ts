import type { ApiTarget } from '@/shared/auth/apiUrl';

import { createHttpTripsApi } from './httpTripsApi';
import type { TripsApi } from './types';

// The trips API for a back end, or null when there is none. Without a server (the stand-in is in
// use) trips stay on the device only, so there is nothing to sync with.
export const selectTripsApi = (target: ApiTarget): TripsApi | null =>
  target.kind === 'http' ? createHttpTripsApi({ baseUrl: target.baseUrl }) : null;
