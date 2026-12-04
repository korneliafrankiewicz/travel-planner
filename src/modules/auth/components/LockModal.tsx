import { Modal } from 'react-native';

import { useIsLocked } from '@/shared/auth/pinStore';
import { useSessionStatus } from '@/shared/auth/sessionStore';

import UnlockPin from '../screens/UnlockPin/UnlockPin';

// A modal over the app, not a route: the app underneath keeps its state, and a native modal
// (a form that was open) cannot show through. The Android back button does nothing.
export const LockModal = () => {
  const status = useSessionStatus();
  const locked = useIsLocked();

  return (
    <Modal
      visible={status === 'signedIn' && locked}
      animationType="none"
      presentationStyle="fullScreen"
      onRequestClose={() => {}}>
      <UnlockPin />
    </Modal>
  );
};
