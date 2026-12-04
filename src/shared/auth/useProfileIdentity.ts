import { useCurrentUser } from '@/shared/auth/sessionStore';

export const useProfileIdentity = (): { displayName: string; email: string } => {
  const user = useCurrentUser();
  return { displayName: user?.name ?? '', email: user?.email ?? '' };
};
