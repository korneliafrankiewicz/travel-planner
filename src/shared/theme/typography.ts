import type { Theme } from 'expo-router';
import type { TextStyle } from 'react-native';

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const;

export const typography = {
  screenTitle: { fontSize: 32, fontWeight: fontWeight.bold },
  modalTitle: { fontSize: 28, fontWeight: fontWeight.bold },
  dialogTitle: { fontSize: 20, fontWeight: fontWeight.bold },
  cardTitle: { fontSize: 18, fontWeight: fontWeight.bold },

  large: { fontSize: 16, fontWeight: fontWeight.regular },
  largeMedium: { fontSize: 16, fontWeight: fontWeight.medium },
  largeSemibold: { fontSize: 16, fontWeight: fontWeight.semibold },
  largeBold: { fontSize: 16, fontWeight: fontWeight.bold },

  body: { fontSize: 15, fontWeight: fontWeight.regular, lineHeight: 22 },
  bodyMedium: { fontSize: 15, fontWeight: fontWeight.medium },
  bodySemibold: { fontSize: 15, fontWeight: fontWeight.semibold },
  bodyBold: { fontSize: 15, fontWeight: fontWeight.bold },

  small: { fontSize: 14, fontWeight: fontWeight.regular },
  smallSemibold: { fontSize: 14, fontWeight: fontWeight.semibold },

  footnote: { fontSize: 13, fontWeight: fontWeight.regular },
  sectionHeader: {
    fontSize: 13,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },

  captionSemibold: { fontSize: 12, fontWeight: fontWeight.semibold },
  captionBold: { fontSize: 12, fontWeight: fontWeight.bold },
} as const satisfies Record<string, TextStyle>;

export const navigationFonts = {
  regular: { fontFamily: 'System', fontWeight: fontWeight.regular },
  medium: { fontFamily: 'System', fontWeight: fontWeight.medium },
  bold: { fontFamily: 'System', fontWeight: fontWeight.bold },
  heavy: { fontFamily: 'System', fontWeight: fontWeight.heavy },
} as const satisfies Theme['fonts'];
