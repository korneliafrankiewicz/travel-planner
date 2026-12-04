import { apiTarget } from './apiTarget';
import { selectAuthService } from './selectAuthService';
import type { AuthService } from './types';

export const authService: AuthService = selectAuthService(apiTarget);
