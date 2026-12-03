import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { usePinStatus, usePinStore } from '@/shared/auth/pinStore';
import { maxContentWidth, spacing, typography, useTheme } from '@/shared/theme';
import { PillButton } from '@/shared/ui/PillButton';

const ICON_CIRCLE = 88;
const ICON_SIZE = 40;

// Offered once, right after sign up: "Protect your trips" with a button to set a PIN and a link to
// skip. The PIN can still be turned on later in Settings > Security.
const ProtectTrips = () => {
  const { t } = useTranslation('auth');
  const { colors } = useTheme();
  const router = useRouter();
  const pinStatus = usePinStatus();
  const dismissOffer = usePinStore((state) => state.dismissPinOffer);

  // Once a PIN exists the offer is over, and the app takes the person on. This is how the screen
  // learns that Set a PIN finished, because that flow closes back to here.
  useEffect(() => {
    if (pinStatus === 'set') {
      dismissOffer();
    }
  }, [pinStatus, dismissOffer]);

  return (
    <SafeAreaView
      edges={['top', 'bottom']}
      style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.layout}>
        <View style={styles.body}>
          <View style={[styles.icon, { backgroundColor: colors.accentSecondary }]}>
            <SymbolView
              name={{ ios: 'lock.shield', android: 'security', web: 'security' }}
              tintColor={colors.onAccentSecondary}
              size={ICON_SIZE}
            />
          </View>
          <View style={styles.texts}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
              {t('protect.title')}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t('protect.subtitle')}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <PillButton label={t('protect.setPin')} onPress={() => router.push('/set-pin')} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('protect.notNow')}
            hitSlop={8}
            onPress={dismissOffer}
            style={styles.notNow}>
            <Text style={[styles.notNowLabel, { color: colors.accent }]}>{t('protect.notNow')}</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};

export default ProtectTrips;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  layout: {
    flex: 1,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  icon: {
    width: ICON_CIRCLE,
    height: ICON_CIRCLE,
    borderRadius: ICON_CIRCLE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
  },
  title: {
    ...typography.screenTitle,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.large,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.lg,
    alignItems: 'stretch',
  },
  notNow: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  notNowLabel: {
    ...typography.largeSemibold,
  },
});
