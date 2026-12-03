import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { spacing } from '@/shared/theme';

import { AuthScreen } from '../../components/AuthScreen';
import { PinErrorMessage } from '../../components/PinErrorMessage';
import { PinPad } from '../../components/PinPad';
import { useSetPinFlow } from './hooks/useSetPinFlow';
import { parseMode } from './utils/pinFlow';

// Set, change or remove the PIN, depending on `?mode=`. Opened from Settings > Security.
const SetPin = () => {
  const { t } = useTranslation('auth');
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { copy, value, error, padDisabled, handleChange, handleComplete, clearError } =
    useSetPinFlow(parseMode(mode));

  return (
    <AuthScreen title={t(copy.title)} subtitle={t(copy.subtitle)} spacious centered>
      <View style={styles.body}>
        <PinPad
          value={value}
          onChange={handleChange}
          onComplete={(pin) => void handleComplete(pin)}
          disabled={padDisabled}
        />
        {error !== null && <PinErrorMessage error={error} onWaitOver={clearError} />}
      </View>
    </AuthScreen>
  );
};

export default SetPin;

const styles = StyleSheet.create({
  body: {
    gap: spacing.xl,
  },
});
