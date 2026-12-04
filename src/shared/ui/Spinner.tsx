import { ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

type SpinnerProps = {
  label: string;
  size?: 'small' | 'large';
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export const Spinner = ({ label, size = 'small', color, style }: SpinnerProps) => {
  const { colors } = useTheme();

  return (
    <ActivityIndicator
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      size={size}
      color={color ?? colors.accent}
      style={style}
    />
  );
};
