// "Halka halka iz" tasarımı: kil, patlıcan mürekkebi ve zeytin.
export const colors = {
  bg: '#F5EDE4',
  card: '#FFFBF6',
  ink: '#2A1C2C',
  ink2: '#5E4A5C',
  muted: '#8C7984',
  faint: '#ECDFD1',
  accent: '#D4623A',
  accentSoft: '#F1C7B2',
  accentTint: '#FBEDE5',
  olive: '#7F8C5E',
  oliveSoft: '#DCE2C8',
  warm: '#B9472A',
  night: '#2A1C2C',
  nightText: '#CDBFCA',
  nightMuted: '#BFAEBB',
  nightLine: '#4A3848',
};

export const serif = {
  medium: 'Fraunces-Medium',
  italic: 'Fraunces-Italic',
  mediumItalic: 'Fraunces-MediumItalic',
};

export const font = {
  h1: { fontSize: 31, fontFamily: serif.medium, color: colors.ink, letterSpacing: -0.4, lineHeight: 36 },
  h2: { fontSize: 22, fontFamily: serif.medium, color: colors.ink },
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
  eyebrow: { fontSize: 11.5, letterSpacing: 1.6, color: colors.muted, fontWeight: '600' as const },
};
