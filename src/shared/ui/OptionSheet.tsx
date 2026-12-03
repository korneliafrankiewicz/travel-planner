import { SymbolView } from 'expo-symbols';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, spacing, typography, useTheme } from '@/shared/theme';

const SCRIM_OPACITY = 0.5;
const SHEET_RADIUS = 28;
const CHECK_SIZE = 20;

export type OptionSheetOption<Value extends string> = {
  value: Value;
  label: string;
};

type OptionSheetProps<Value extends string> = {
  visible: boolean;
  title: string;
  options: OptionSheetOption<Value>[];
  // The chosen option, shown highlighted and with a check mark.
  value: Value;
  // The name of the area around the sheet, which closes it too.
  closeLabel: string;
  // Called with the tapped option. The sheet closes by itself afterwards.
  onSelect: (value: Value) => void;
  onClose: () => void;
};

// A sheet that slides up from the bottom to choose one of a few options. Tapping an option
// chooses it and closes the sheet; tapping next to the sheet closes it without a choice.
export const OptionSheet = <Value extends string>({
  visible,
  title,
  options,
  value,
  closeLabel,
  onSelect,
  onClose,
}: OptionSheetProps<Value>) => {
  const { colors } = useTheme();

  return (
    <Modal transparent animationType="slide" visible={visible} onRequestClose={onClose}>
      <View style={styles.container}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: SCRIM_OPACITY }]}
        />
        <SafeAreaView
          edges={['bottom']}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
            {title}
          </Text>
          <View accessibilityRole="radiogroup" style={styles.options}>
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    onSelect(option.value);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    selected && { backgroundColor: colors.surfaceSelected },
                    pressed && styles.pressed,
                  ]}>
                  <Text style={[styles.label, { color: colors.textPrimary }]}>{option.label}</Text>
                  {selected && (
                    <SymbolView
                      name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                      tintColor={colors.accent}
                      size={CHECK_SIZE}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: SHEET_RADIUS,
    borderTopRightRadius: SHEET_RADIUS,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    ...typography.cardTitle,
    paddingHorizontal: spacing.sm,
  },
  options: {
    gap: spacing.xs,
  },
  option: {
    minHeight: 56,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  label: {
    flexShrink: 1,
    ...typography.largeMedium,
  },
  pressed: {
    opacity: 0.7,
  },
});
