import { apiTarget } from '@/shared/auth/apiTarget';

import { selectRoutingApi } from './httpRoutingApi';

export const routingApi = selectRoutingApi(apiTarget);
