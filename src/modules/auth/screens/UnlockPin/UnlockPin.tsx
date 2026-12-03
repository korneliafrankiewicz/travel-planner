import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useSessionStore } from '@/shared/auth/sessionStore';
import { spacing, typography, useTheme } from '@/shared/theme';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';

import { AuthScreen } from '../../components/AuthScreen';
import { FormMessage } from '../../components/FormMessage';
import { PinErrorMessage } from '../../components/PinErrorMessage';
import { PinPad } from '../../components/PinPad';
import { useBiometricUnlock } from './hooks/useBiometricUnlock';
import { useUnlockPin } from './hooks/useUnlockPin';

// Shown when the app opens and a PIN is set. There is no back button: the only ways on are the
// right PIN or a log in with the password.
const UnlockPin = () => {
  const { t } = useTranslation('auth');
  const { colors } = useTheme();
  const signOut = useSessionStore((state) => state.signOut);
  const { value, error, padDisabled, handleChange, handleComplete, clearError } = useUnlockPin();
  const biometric = useBiometricUnlock();
  const [confirmingLogOut, setConfirmingLogOut] = useState(false);

  return (
    <AuthScreen
      title={t('pin.unlock.title')}
      subtitle={t('pin.unlock.subtitle')}
      showBack={false}
      spacious
      centered>
      <View style={styles.body}>
        <PinPad
          value={value}
          onChange={handleChange}
          onComplete={(pin) => void handleComplete(pin)}
          disabled={padDisabled}
        />

        {error !== null && <PinErrorMessage error={error} onWaitOver={clearError} />}
        {biometric.error !== null && (
          <FormMessage message={t(`pin.biometric.errors.${biometric.error}`)} />
        )}

        <View style={styles.links}>
          {biometric.available && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('pin.biometric.useButton')}
              hitSlop={8}
              onPress={() => void biometric.unlock()}>
              <Text style={[styles.linkLabel, { color: colors.accent }]}>
                {t('pin.biometric.useButton')}
              </Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t('pin.unlock.forgot')}
            hitSlop={8}
            onPress={() => setConfirmingLogOut(true)}>
            <Text style={[styles.linkLabel, { color: colors.accent }]}>
              {t('pin.unlock.forgot')}
            </Text>
          </Pressable>
        </View>
      </View>

      <ConfirmDialog
        visible={confirmingLogOut}
        title={t('pin.unlock.forgotConfirm.title')}
        message={t('pin.unlock.forgotConfirm.message')}
        confirmLabel={t('pin.unlock.forgotConfirm.confirm')}
        cancelLabel={t('pin.unlock.forgotConfirm.cancel')}
        onConfirm={() => {
          setConfirmingLogOut(false);
          void signOut();
        }}
        onCancel={() => setConfirmingLogOut(false)}
      />
    </AuthScreen>
  );
};

export default UnlockPin;

const styles = StyleSheet.create({
  body: {
    gap: spacing.xl,
  },
  links: {
    alignItems: 'center',
    gap: spacing.lg,
    // Extra room above the links, on top of the gap between the parts of the screen.
    marginTop: spacing.xl,
  },
  linkLabel: {
    ...typography.smallSemibold,
  },
});
