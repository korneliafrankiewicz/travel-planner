import { StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/shared/theme';

import { SettingsRow } from './SettingsRow';

type SettingsSwitchRowProps = {
  title: string;
  checked: boolean;
  onPress: () => void;
};

export const SettingsSwitchRow = ({ title, checked, onPress }: SettingsSwitchRowProps) => {
  const { colors } = useTheme();

  return (
    <SettingsRow
      title={title}
      accessibilityRole="switch"
      checked={checked}
      onPress={onPress}
      trailing={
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
    flexShrink: 0,
  },
});
