import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, spacing, typography, useTheme } from '@/shared/theme';

const SCRIM_OPACITY = 0.5;

type MessageDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  closeLabel: string;
  onClose: () => void;
};

// Themed dialog that tells the person something and has one button. Used instead of
// `Alert.alert`, which does nothing on web and cannot follow the app theme. For a question with
// two answers see `ConfirmDialog`.
export const MessageDialog = ({
  visible,
  title,
  message,
  closeLabel,
  onClose,
}: MessageDialogProps) => {
  const { colors } = useTheme();

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={styles.container}>
        {/* Tapping next to the dialog closes it, like the button does. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: SCRIM_OPACITY }]}
        />
        <View
          accessibilityViewIsModal
          style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
            {title}
          </Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            onPress={onClose}
            style={({ pressed }) => [
              styles.action,
              { backgroundColor: colors.accent },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.actionLabel, { color: colors.onAccent }]}>{closeLabel}</Text>
          </Pressable>
        </View>
      </View>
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
  action: {
    minHeight: 48,
    marginTop: spacing.md,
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
