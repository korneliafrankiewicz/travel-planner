import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PasswordField } from '@/modules/auth/components/PasswordField';
import { radius, spacing, typography, useTheme } from '@/shared/theme';
import { Spinner } from '@/shared/ui/Spinner';

import type { DeleteAccountErrorKey } from '../hooks/useDeleteAccount';

const SCRIM_OPACITY = 0.5;

type DeleteAccountDialogProps = {
  visible: boolean;
  password: string;
  busy: boolean;
  errorKey: DeleteAccountErrorKey | null;
  onChangePassword: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

// Asks for the password before the account and its data are deleted for good. It looks like
// `ConfirmDialog`, with a password field added.
export const DeleteAccountDialog = ({
  visible,
  password,
  busy,
  errorKey,
  onChangePassword,
  onConfirm,
  onCancel,
}: DeleteAccountDialogProps) => {
  const { t } = useTranslation('settings');
  const { colors } = useTheme();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('account.deleteAccount.dialog.cancel')}
          onPress={onCancel}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: SCRIM_OPACITY }]}
        />
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
            {t('account.deleteAccount.dialog.title')}
          </Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {t('account.deleteAccount.dialog.message')}
          </Text>
          <PasswordField
            label={t('account.deleteAccount.dialog.password')}
            value={password}
            onChangeText={onChangePassword}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={onConfirm}
            editable={!busy}
            error={errorKey === null ? undefined : t(`account.deleteAccount.dialog.errors.${errorKey}`)}
          />
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('account.deleteAccount.dialog.cancel')}
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={onCancel}
              style={({ pressed }) => [
                styles.action,
                { backgroundColor: colors.surfaceSelected },
                (pressed || busy) && styles.pressed,
              ]}>
              <Text style={[styles.actionLabel, { color: colors.textPrimary }]}>
                {t('account.deleteAccount.dialog.cancel')}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                busy
                  ? t('account.deleteAccount.dialog.confirming')
                  : t('account.deleteAccount.dialog.confirm')
              }
              accessibilityState={{ busy, disabled: busy }}
              disabled={busy}
              onPress={onConfirm}
              style={({ pressed }) => [
                styles.action,
                { borderColor: colors.danger, borderWidth: 1 },
                pressed && styles.pressed,
              ]}>
              {busy ? (
                <Spinner label={t('account.deleteAccount.dialog.confirming')} color={colors.danger} />
              ) : (
                <Text style={[styles.actionLabel, { color: colors.danger }]}>
                  {t('account.deleteAccount.dialog.confirm')}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {
    ...typography.dialogTitle,
  },
  message: {
    ...typography.body,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  action: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  actionLabel: {
    ...typography.bodyBold,
  },
  pressed: {
    opacity: 0.8,
  },
});
