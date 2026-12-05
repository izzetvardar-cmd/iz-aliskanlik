export const colors = {
  bg: '#F6F2EC',
  card: '#FFFFFF',
  ink: '#1F2A37',
  muted: '#6B7280',
  faint: '#E5DED4',
  accent: '#3F7A6B',
  accentSoft: '#DCEBE6',
  warm: '#C8664B',
  night: '#14201D',
};

export const font = {
  h1: { fontSize: 30, fontWeight: '700' as const, color: colors.ink, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '700' as const, color: colors.ink },
  body: { fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontSize: 13, color: colors.muted },
};
