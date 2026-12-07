import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import TabBar, { Tab, TAB_SPACE } from '../components/TabBar';
import { Habit } from '../types';
import { colors, font, serif } from '../theme';
import { doneOnDay, ringsInMonth, startOfWeek, strength, TARGET } from '../period';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const HEAD = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const LONG = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

interface Props {
  habits: Habit[];
  onOpen: (id: string) => void;
  onNav: (t: Tab) => void;
  onNew: () => void;
}

/** Yolum: aylık takvim, haftalık özet ve her izin gücü */
export default function PathScreen({ habits, onOpen, onNav, onNew }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const daily = habits.filter((h) => h.frequency === 'daily').length;
  const thisMonth = ringsInMonth(habits, now.getFullYear(), now.getMonth());

  const first = new Date(ym.y, ym.m, 1);
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(ym.y, ym.m + 1, 0).getDate();
  const cell = Math.floor((width - 40 - 36 - 6 * 6) / 7);
  const shift = (d: number) => setYm(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }));

  // Bu hafta (Pzt-Paz) her gün kaç günlük alışkanlık yapıldı
  const ws = startOfWeek(now);
  const bars = Array.from({ length: 7 }, (_, i) => doneOnDay(habits, new Date(ws.getFullYear(), ws.getMonth(), ws.getDate() + i)));
  const maxBar = Math.max(1, daily, ...bars);
  // Son 8 haftada en güçlü gün
  const byDay = Array(7).fill(0);
  for (let i = 0; i < 56; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    byDay[(d.getDay() + 6) % 7] += doneOnDay(habits, d);
  }
  const best = byDay.indexOf(Math.max(...byDay));
  const todayIdx = (now.getDay() + 6) % 7;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 14, paddingBottom: TAB_SPACE + insets.bottom }}>
        <Eyebrow>Yolum</Eyebrow>
        <Text style={[font.h1, { marginTop: 8 }]}>
          Bu ay <Text style={styles.em}>{thisMonth} halka</Text>
          {'\n'}ekledin.
        </Text>

        <View style={styles.card}>
          <View style={styles.calHead}>
            <Text style={styles.month}>
              {MONTHS[ym.m]} {ym.y}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable style={styles.nav} onPress={() => shift(-1)} hitSlop={6}>
                <Text style={styles.navText}>‹</Text>
              </Pressable>
              <Pressable style={styles.nav} onPress={() => shift(1)} hitSlop={6}>
                <Text style={styles.navText}>›</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.calGrid}>
            {HEAD.map((h) => (
              <Text key={h} style={[styles.head, { width: cell }]}>{h}</Text>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <View key={'b' + i} style={{ width: cell, height: 36 }} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const d = new Date(ym.y, ym.m, i + 1);
              const future = d > now;
              const isToday = d.toDateString() === now.toDateString();
              const n = future ? 0 : doneOnDay(habits, d);
              const ratio = daily ? n / daily : 0;
              const bg = n === 0 ? 'transparent' : ratio >= 1 ? colors.accent : ratio >= 0.5 ? '#E59877' : colors.accentSoft;
              return (
                <View
                  key={i}
                  style={[
                    styles.cell,
                    { width: cell, backgroundColor: bg },
                    isToday && { borderWidth: 2, borderColor: colors.ink },
                  ]}
                >
                  <Text style={[styles.cellText, future && { color: '#C2B3BC' }, ratio >= 1 && { color: '#fff' }]}>{i + 1}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <Eyebrow style={{ marginTop: 20, marginBottom: 10 }}>Bu hafta</Eyebrow>
        <View style={styles.dark}>
          <View style={styles.bars}>
            {bars.map((v, i) => (
              <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                <View
                  style={{
                    width: '100%',
                    height: 8 + (v / maxBar) * 62,
                    borderRadius: 8,
                    backgroundColor: i === todayIdx ? colors.accent : v > 0 ? colors.ink2 : colors.nightLine,
                  }}
                />
                <Text style={styles.barLabel}>{HEAD[i]}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.darkText}>
            {byDay[best] > 0 ? (
              <>
                Son iki ayda en güçlü günün <Text style={{ color: colors.accentSoft, fontWeight: '700' }}>{LONG[best]}</Text>. Zorlandığın günlerde
                hatırlatma saatini biraz değiştirmeyi deneyebilirsin.
              </>
            ) : (
              'Günlük alışkanlıkların tamamlandıkça burada haftanın ritmi belirecek.'
            )}
          </Text>
        </View>

        {habits.length > 0 && <Eyebrow style={{ marginTop: 20, marginBottom: 10 }}>İzlerin</Eyebrow>}
        {habits.map((h) => (
          <Pressable key={h.id} style={styles.row} onPress={() => onOpen(h.id)}>
            <RingMark progress={strength(h)} width={44} rings={9} seed={h.id} strokeWidth={1.1} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName} numberOfLines={1}>{h.name}</Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.round(strength(h) * 100)}%` }]} />
              </View>
            </View>
            <Text style={styles.rowVal}>
              {Math.min(h.completions.length, TARGET[h.frequency])}/{TARGET[h.frequency]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <TabBar active="path" onNav={onNav} onNew={onNew} />
    </View>
  );
}

const styles = StyleSheet.create({
  em: { fontFamily: serif.italic, color: colors.accent },
  card: { backgroundColor: colors.card, borderRadius: 26, padding: 18, marginTop: 18 },
  calHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  month: { fontFamily: serif.medium, fontSize: 19, color: colors.ink },
  nav: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  navText: { fontSize: 18, color: colors.ink2, marginTop: -2 },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  head: { textAlign: 'center', fontSize: 11, color: colors.muted, fontWeight: '600', marginBottom: 2 },
  cell: { height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cellText: { fontSize: 13.5, fontWeight: '500', color: colors.ink },
  dark: { backgroundColor: colors.ink, borderRadius: 26, padding: 18 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 92 },
  barLabel: { fontSize: 11, color: colors.nightMuted, marginTop: 6 },
  darkText: { fontSize: 13.5, color: colors.nightText, marginTop: 12, lineHeight: 20 },
  row: { backgroundColor: colors.card, borderRadius: 22, padding: 12, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowName: { fontSize: 15, fontWeight: '600', color: colors.ink, marginBottom: 7 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.faint, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  rowVal: { fontFamily: serif.medium, fontSize: 15, color: colors.ink2, minWidth: 42, textAlign: 'right' },
});
