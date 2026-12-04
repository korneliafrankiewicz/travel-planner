import type { ApiTarget } from '@/shared/auth/apiUrl';

import { createHttpTripsApi } from './httpTripsApi';
import type { TripsApi } from './types';

export const selectTripsApi = (target: ApiTarget): TripsApi | null =>
  target.kind === 'http' ? createHttpTripsApi({ baseUrl: target.baseUrl }) : null;
