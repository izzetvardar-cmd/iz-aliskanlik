import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../theme';

export type Tab = 'home' | 'path' | 'me';

const ON = colors.bg;
const OFF = colors.nightMuted;

function Icon({ tab, color }: { tab: Tab; color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}>
      {tab === 'home' && (
        <>
          <Circle cx={12} cy={12} r={3} />
          <Circle cx={12} cy={12} r={7} />
          <Circle cx={12} cy={12} r={10.5} opacity={0.5} />
        </>
      )}
      {tab === 'path' && (
        <>
          <Path d="M4 19c4-1 5-6 8-8s6-2 8-6" strokeLinecap="round" />
          <Circle cx={4} cy={19} r={1.6} fill={color} />
        </>
      )}
      {tab === 'me' && (
        <>
          <Circle cx={12} cy={8} r={3.5} />
          <Path d="M5 20c1.5-4 4-5.5 7-5.5s5.5 1.5 7 5.5" strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

const LABEL: Record<Tab, string> = { home: 'Bugün', path: 'Yolum', me: 'Ben' };

export default function TabBar({ active, onNav, onNew }: { active: Tab; onNav: (t: Tab) => void; onNew: () => void }) {
  const insets = useSafeAreaInsets();
  const item = (t: Tab) => {
    const on = t === active;
    return (
      <Pressable key={t} style={styles.tab} onPress={() => onNav(t)} hitSlop={6} accessibilityLabel={LABEL[t]}>
        <Icon tab={t} color={on ? ON : OFF} />
        <Text style={[styles.label, { color: on ? ON : OFF }]}>{LABEL[t]}</Text>
        <View style={[styles.dot, !on && { opacity: 0 }]} />
      </Pressable>
    );
  };
  return (
    <View style={[styles.bar, { bottom: insets.bottom + 14 }]}>
      {item('home')}
      {item('path')}
      <Pressable style={styles.fab} onPress={onNew} accessibilityLabel="Yeni alışkanlık">
        <Text style={styles.fabText}>+</Text>
      </Pressable>
      {item('me')}
    </View>
  );
}

export const TAB_SPACE = 110;

const styles = StyleSheet.create({
  bar: {
    position: 'absolute', left: 18, right: 18, height: 66, borderRadius: 33, backgroundColor: colors.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 10,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  tab: { alignItems: 'center', gap: 2, minWidth: 56, paddingTop: 4 },
  label: { fontSize: 11, fontWeight: '500' },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accent, marginTop: 1 },
  fab: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  fabText: { color: '#fff', fontSize: 30, fontWeight: '300', marginTop: -3 },
});
