import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { radius, spacing, typography, useTheme } from '@/shared/theme';

type TripNotesProps = {
  notes: string;
};

export const TripNotes = ({ notes }: TripNotesProps) => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();

  return (
    <View style={styles.notes}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.textPrimary }]}>
        {t('form.fields.notes.label')}
      </Text>
      <View
        style={[styles.notesCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.notesText, { color: colors.textPrimary }]}>{notes}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  notes: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.bodySemibold,
  },
  notesCard: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
  notesText: {
    ...typography.body,
  },
});
