import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { maxContentWidth, spacing, useTheme } from '@/shared/theme';
import { IconButton } from '@/shared/ui/IconButton';

type TripDetailsHeaderProps = {
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export const TripDetailsHeader = ({ onBack, onEdit, onDelete }: TripDetailsHeaderProps) => {
  const { t } = useTranslation('trips');
  const { colors } = useTheme();

  return (
    <View style={styles.header}>
      <IconButton
        label={t('details.back')}
        symbol={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
        onPress={onBack}
      />
      <View style={styles.headerActions}>
        <IconButton
          label={t('details.edit')}
          symbol={{ ios: 'pencil', android: 'edit', web: 'edit' }}
          onPress={onEdit}
        />
        <IconButton
          label={t('details.delete')}
          symbol={{ ios: 'trash', android: 'delete', web: 'delete' }}
          tintColor={colors.danger}
          onPress={onDelete}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
