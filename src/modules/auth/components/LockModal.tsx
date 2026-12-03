import { Modal } from 'react-native';

import { useIsLocked } from '@/shared/auth/pinStore';
import { useSessionStatus } from '@/shared/auth/sessionStore';

import UnlockPin from '../screens/UnlockPin/UnlockPin';

// The lock: the Unlock screen, full screen, on top of everything while the app is locked.
//
// It is a modal over the app and not a route, for two reasons. The app underneath stays as it
// was (the screen, the scroll position, a form half filled in), so after unlocking the person is
// where they left off, which matters when the app locks after a while away. And a native modal
// (a form that was open) cannot show through, because this one is presented above it.
//
// There is no way to close it but the right PIN, a biometric pass, or logging out: the Android
// back button does nothing.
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
