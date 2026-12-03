import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { PIN_LENGTH } from '@/shared/auth/pinCrypto';
import { spacing, typography, useTheme } from '@/shared/theme';

const KEY_SIZE = 72;
const DOT_SIZE = 14;
const DELETE_ICON_SIZE = 24;
const DISABLED_OPACITY = 0.5;

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;

type PinPadProps = {
  // The digits entered so far.
  value: string;
  onChange: (value: string) => void;
  // Called once, with the whole PIN, when the last digit is entered.
  onComplete: (pin: string) => void;
  // Ignores presses, e.g. while the PIN is being checked or after too many wrong guesses.
  disabled?: boolean;
};

// Six dots that fill up and a keypad to fill them. The keypad is the only way to enter a PIN, so
// the system keyboard never shows (and cannot offer to remember or suggest anything).
export const PinPad = ({ value, onChange, onComplete, disabled = false }: PinPadProps) => {
  const { t } = useTranslation('auth');
  const { colors } = useTheme();

  const pressDigit = (digit: string) => {
    if (disabled || value.length >= PIN_LENGTH) {
      return;
    }
    const next = `${value}${digit}`;
    onChange(next);
    if (next.length === PIN_LENGTH) {
      onComplete(next);
    }
  };

  const pressDelete = () => {
    if (!disabled && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const renderDigit = (digit: string) => (
    <Pressable
      key={digit}
      accessibilityRole="button"
      accessibilityLabel={digit}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => pressDigit(digit)}
      style={({ pressed }) => [
        styles.key,
        styles.digitKey,
        { backgroundColor: colors.surface, borderColor: colors.border },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <Text style={[styles.digit, { color: colors.textPrimary }]}>{digit}</Text>
    </Pressable>
  );

  return (
    <View style={styles.pad}>
      <View
        accessible
        accessibilityLabel={t('pin.keypad.progress', { count: value.length, total: PIN_LENGTH })}
        style={styles.dots}>
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              {
                borderColor: index < value.length ? colors.accent : colors.border,
                backgroundColor: index < value.length ? colors.accent : colors.surface,
              },
            ]}
          />
        ))}
      </View>

      <View accessibilityLabel={t('pin.keypad.label')} style={styles.keys}>
        {ROWS.map((row) => (
          <View key={row.join('')} style={styles.row}>
            {row.map(renderDigit)}
          </View>
        ))}
        <View style={styles.row}>
          <View style={styles.key} />
          {renderDigit('0')}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('pin.keypad.delete')}
            accessibilityState={{ disabled: disabled || value.length === 0 }}
            disabled={disabled || value.length === 0}
            onPress={pressDelete}
            style={({ pressed }) => [styles.key, pressed && styles.pressed]}>
            <SymbolView
              name={{ ios: 'delete.left', android: 'backspace', web: 'backspace' }}
              tintColor={colors.textSecondary}
              size={DELETE_ICON_SIZE}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  pad: {
    alignItems: 'center',
    gap: spacing.xxl,
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.lg,
    // Room above and below the dots, so they do not crowd the text or the keypad.
    paddingVertical: spacing.lg,
    minHeight: DOT_SIZE + spacing.lg * 2,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    borderWidth: 1,
  },
  keys: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  digitKey: {
    borderWidth: 1,
  },
  digit: {
    ...typography.modalTitle,
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
  pressed: {
    opacity: 0.7,
  },
});
