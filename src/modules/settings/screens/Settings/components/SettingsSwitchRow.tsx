import { StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import { SettingsRow } from './SettingsRow';

type SettingsSwitchRowProps = {
  title: string;
  checked: boolean;
  // Called when the row is tapped. The switch does not change by itself: it shows `checked`, so
  // the row can first find out whether the change is possible (and say why it is not).
  onPress: () => void;
};

// A settings row with a switch at its end. The whole row is the control, so it is one big target
// for fingers and for screen readers.
export const SettingsSwitchRow = ({ title, checked, onPress }: SettingsSwitchRowProps) => {
  const { colors } = useTheme();

  return (
    <SettingsRow
      title={title}
      accessibilityRole="switch"
      checked={checked}
      onPress={onPress}
      trailing={
        // The row takes the tap, so the switch only shows the state.
        <View pointerEvents="none" style={styles.switch}>
          <Switch
            value={checked}
            trackColor={{ false: colors.border, true: colors.accent }}
            thumbColor={colors.surface}
          />
        </View>
      }
    />
  );
};

const styles = StyleSheet.create({
  switch: {
    // Keeps the switch where it is whatever the row's text does.
    flexShrink: 0,
  },
});
