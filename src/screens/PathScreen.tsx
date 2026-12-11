import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import TabBar, { Tab, TAB_SPACE } from '../components/TabBar';
import { Habit } from '../types';
import { colors, font, serif } from '../theme';
import { doneOnDay, ringsInMonth, startOfWeek, strength, TARGET, ymdKey } from '../period';
import { bestInsight, Mood, MoodLog, MOODS, moodInfo, topFeelings } from '../mood';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const HEAD = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const LONG = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

interface Props {
  habits: Habit[];
  moodLog: MoodLog;
  onOpen: (id: string) => void;
  onNav: (t: Tab) => void;
  onNew: () => void;
}

/** Yolum: aylık takvim, haftalık özet ve her izin gücü */
export default function PathScreen({ habits, moodLog, onOpen, onNav, onNew }: Props) {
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

        <MoodSection habits={habits} log={moodLog} now={now} />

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

const SHORT = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];

function Dot({ v }: { v?: Mood }) {
  return <View style={[styles.mDot, v ? { backgroundColor: moodInfo(v).color } : { borderWidth: 1.5, borderColor: colors.faint }]} />;
}

/** Ruh halin: son 7 gün şeridi, ay dağılımı, alışkanlık bağı ve notlar */
function MoodSection({ habits, log, now }: { habits: Habit[]; log: MoodLog; now: Date }) {
  const last7 = Array.from({ length: 7 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i));
  const counts: Record<Mood, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let total = 0;
  const notes: { d: Date; text: string; v?: Mood; feel: string[] }[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const e = log[ymdKey(d)];
    if (!e) continue;
    for (const v of [e.morning, e.evening]) if (v) (counts[v]++, total++);
    if (e.note && notes.length < 3) notes.push({ d, text: e.note, v: e.evening ?? e.morning, feel: [...new Set([...(e.morningFeel ?? []), ...(e.eveningFeel ?? [])])] });
  }
  const ins = bestInsight(habits, log);
  const maxC = Math.max(1, ...Object.values(counts));
  const feels = topFeelings(log, 30, now).slice(0, 6);

  return (
    <>
      <Eyebrow style={{ marginTop: 20, marginBottom: 10 }}>Ruh halin</Eyebrow>
      <View style={styles.card2}>
        <View style={styles.strip}>
          {last7.map((d, i) => {
            const e = log[ymdKey(d)];
            const today = i === 6;
            return (
              <View key={i} style={[styles.sDay, today && { backgroundColor: colors.bg }]}>
                <Text style={[styles.sName, today && { color: colors.ink }]}>{SHORT[d.getDay()]}</Text>
                <Dot v={e?.morning} />
                <Dot v={e?.evening} />
              </View>
            );
          })}
        </View>
        <Text style={styles.legend}>Üstte sabah, altta akşam</Text>
        {total > 0 && (
          <View style={{ marginTop: 14, gap: 8 }}>
            {MOODS.map((m) => (
              <View key={m.v} style={styles.dist}>
                <Text style={styles.distLabel}>{m.label}</Text>
                <View style={styles.distTrack}>
                  <View style={{ width: `${(counts[m.v] / maxC) * 100}%`, height: 8, borderRadius: 4, backgroundColor: m.color }} />
                </View>
                <Text style={styles.distVal}>{counts[m.v]}</Text>
              </View>
            ))}
            <Text style={styles.legend}>Son 30 günde {total} cevap</Text>
          </View>
        )}
        {feels.length > 0 && (
          <View style={styles.feelWrap}>
            <Text style={styles.feelHead}>En sık hissettiklerin</Text>
            <View style={styles.feelRow}>
              {feels.map((f) => {
                const m = f.mood ? moodInfo(f.mood) : undefined;
                return (
                  <View key={f.word} style={[styles.feelPill, { backgroundColor: m?.soft ?? colors.faint }]}>
                    <Text style={[styles.feelText, { color: f.mood === 2 ? '#8A6A35' : m?.color ?? colors.ink2 }]}>{f.word}</Text>
                    <Text style={styles.feelN}>{f.n}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </View>

      <View style={[styles.dark, { marginTop: 12 }]}>
        <Eyebrow style={{ color: colors.nightMuted }}>İyi hissettiğin günlerde</Eyebrow>
        <Text style={[styles.darkText, { fontSize: 15, lineHeight: 22 }]}>
          {ins ? (
            <>
              <Text style={{ color: colors.accentSoft, fontWeight: '700' }}>{ins.habit.name}</Text> yaptığın günler daha iyi geçiyor gibi.
              Böyle günlerde ortalaman {moodWord(ins.withIt)}, yapmadığın günlerde {moodWord(ins.without)}.
            </>
          ) : total > 0 ? (
            'Birkaç gün daha cevap verdikçe hangi alışkanlığın sana iyi geldiğini burada göreceksin.'
          ) : (
            'Sabah ve akşam "Nasılsın?" sorusuna cevap verdikçe ruh halinle alışkanlıkların arasındaki bağ burada belirecek.'
          )}
        </Text>
      </View>

      {notes.length > 0 && (
        <>
          <Eyebrow style={{ marginTop: 20, marginBottom: 10 }}>Notların</Eyebrow>
          {notes.map((n, i) => (
            <View key={i} style={styles.note}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                {n.v && <Dot v={n.v} />}
                <Text style={styles.noteDate}>{n.d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</Text>
              </View>
              {n.feel.length > 0 && <Text style={styles.noteFeel}>{n.feel.join(' · ')}</Text>}
              <Text style={styles.noteText}>{n.text}</Text>
            </View>
          ))}
        </>
      )}
    </>
  );
}

function moodWord(x: number): string {
  if (x >= 3.5) return '“harika”';
  if (x >= 2.5) return '“iyi”';
  if (x >= 1.5) return '“eh işte”';
  return '“zor”';
}

const styles = StyleSheet.create({
  card2: { backgroundColor: colors.card, borderRadius: 26, padding: 16 },
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  sDay: { alignItems: 'center', gap: 7, paddingVertical: 8, width: 40, borderRadius: 20 },
  sName: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  mDot: { width: 16, height: 16, borderRadius: 8 },
  legend: { fontSize: 11.5, color: colors.muted, textAlign: 'center', marginTop: 8 },
  dist: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  distLabel: { width: 58, fontSize: 12.5, color: colors.ink2, fontWeight: '500' },
  distTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.faint, overflow: 'hidden' },
  distVal: { width: 22, textAlign: 'right', fontSize: 12.5, color: colors.ink2 },
  note: { backgroundColor: colors.card, borderRadius: 20, padding: 14, marginBottom: 8 },
  noteDate: { fontSize: 12, color: colors.muted, fontWeight: '600' },
  noteFeel: { fontSize: 12.5, color: colors.ink2, fontWeight: '600', marginBottom: 4 },
  feelWrap: { marginTop: 16, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.faint },
  feelHead: { fontSize: 12.5, color: colors.ink2, fontWeight: '600', marginBottom: 10 },
  feelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  feelPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 6 },
  feelText: { fontSize: 13, fontWeight: '700' },
  feelN: { fontSize: 11.5, color: colors.muted, fontWeight: '600' },
  noteText: { fontFamily: serif.italic, fontSize: 16, lineHeight: 22, color: colors.ink },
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
