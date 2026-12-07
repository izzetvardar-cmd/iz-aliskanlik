import React from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import { Habit } from '../types';
import { colors, font, serif } from '../theme';
import { fmtBefore, planOf, planSummary } from '../plan';
import { isDoneNow, PERIOD_WORD, recentPeriods, strength, streak, TARGET, UNIT_WORD } from '../period';

interface Props {
  habit: Habit;
  calm: boolean;
  onBack: () => void;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onFocus: () => void;
}

function stageText(p: number): string {
  if (p === 0) return 'İz henüz boş. İlk halka her şeyi başlatır.';
  if (p < 0.25) return 'İlk halkalar belirdi. Beyin bu yolu fark ediyor.';
  if (p < 0.5) return 'İzin belirginleşiyor. Artık daha az çaba istiyor.';
  if (p < 0.85) return 'Derin bir iz oldu. Otomatikleşme başlıyor.';
  if (p < 1) return 'Neredeyse kalıcı. Bu artık senin bir parçan.';
  return 'İz tamamlandı. Bunu içselleştirdin.';
}

const CTA_WORD: Record<Habit['frequency'], string> = {
  daily: 'Bugünün halkasını ekle',
  weekly: 'Bu haftanın halkasını ekle',
  monthly: 'Bu ayın halkasını ekle',
};

export default function HabitScreen({ habit, calm, onBack, onToggle, onDelete, onEdit, onFocus }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const done = isDoneNow(habit);
  const p = strength(habit);
  const s = streak(habit);
  const total = habit.completions.length;
  const recent = recentPeriods(habit, habit.frequency === 'daily' ? 28 : 12);
  const recentDone = recent.filter(Boolean).length;
  const plan = planOf(habit);
  const before = plan.preReminders.length ? plan.preReminders.map((m) => fmtBefore(m)).join(' ve ') + ' önce hatırlatma' : 'ön hatırlatma yok';
  const markW = Math.min(width - 40, 360);
  const cols = habit.frequency === 'daily' ? 14 : 12;
  const dot = Math.floor((width - 40 - (cols - 1) * 7) / cols);

  const confirmDelete = () => {
    if (Platform.OS === 'web') return onDelete();
    Alert.alert('Alışkanlığı sil', 'Bu iz ve tüm geçmişi silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: onDelete },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 10, paddingBottom: 130 + insets.bottom }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable onPress={onBack} hitSlop={10} style={styles.round} accessibilityLabel="Geri">
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2.4} strokeLinecap="round">
              <Path d="M15 5l-7 7 7 7" />
            </Svg>
          </Pressable>
          <Pressable onPress={onEdit} hitSlop={10} style={styles.editBtn}>
            <Text style={styles.editText}>Düzenle</Text>
          </Pressable>
        </View>
        <Eyebrow style={{ marginTop: 16 }}>{planSummary(habit)}</Eyebrow>
        <Text style={[font.h1, { marginTop: 6 }]}>{habit.name}</Text>
        <Text style={[font.small, { marginTop: 4 }]}>{before}</Text>

        <View style={{ alignItems: 'center', marginTop: 6 }}>
          <RingMark progress={p} width={markW} height={250} rings={20} inner={50} seed={habit.id} wobble={0.14} strokeWidth={1.5} highlightLast />
          <View style={styles.center} pointerEvents="none">
            <Text style={styles.big}>{total}</Text>
            <Text style={styles.bigSub}>/ {TARGET[habit.frequency]} halka</Text>
          </View>
        </View>
        <Text style={styles.stage}>{stageText(p)}</Text>

        <View style={styles.stats}>
          {calm ? (
            <Stat value={String(TARGET[habit.frequency] - Math.min(total, TARGET[habit.frequency]))} label="halka kaldı" />
          ) : (
            <Stat value={String(s)} label={`${UNIT_WORD[habit.frequency]} seri`} />
          )}
          <Stat value={`%${Math.round(p * 100)}`} label="iz gücü" />
          <Stat value={`${recentDone}/${recent.length}`} label={`son ${recent.length} ${UNIT_WORD[habit.frequency]}`} />
        </View>

        <View style={styles.why}>
          <Eyebrow style={{ color: colors.nightMuted }}>Neden</Eyebrow>
          <Text style={styles.whyText}>“{habit.why}”</Text>
        </View>

        {!done && (
          <Pressable style={styles.focus} onPress={onFocus}>
            <View style={styles.focusIcon}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={2.2} strokeLinecap="round">
                <Path d="M12 7v5l3 2" />
                <Path d="M12 3a9 9 0 110 18 9 9 0 010-18z" />
              </Svg>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.focusText}>Odak zamanını başlat</Text>
              <Text style={font.small}>{plan.durationMin} dakikalık sakin bir sayaç</Text>
            </View>
            <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
          </Pressable>
        )}

        <Eyebrow style={{ marginTop: 22, marginBottom: 10 }}>
          Son {recent.length} {UNIT_WORD[habit.frequency]}
        </Eyebrow>
        <View style={styles.grid}>
          {recent.map((ok, i) => {
            const last = i === recent.length - 1;
            return (
              <View
                key={i}
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: dot / 2,
                  backgroundColor: last && !ok ? 'transparent' : ok ? colors.accent : colors.faint,
                  opacity: ok ? 0.55 + (0.45 * i) / recent.length : 1,
                  borderWidth: last && !ok ? 2 : 0,
                  borderColor: colors.accent,
                  borderStyle: 'dashed',
                }}
              />
            );
          })}
        </View>
        <Text style={[font.small, { marginTop: 14, lineHeight: 19 }]}>
          Araştırmalar bir davranışın otomatikleşmesinin ortalama 66 gün sürdüğünü gösteriyor. Hedefin {TARGET[habit.frequency]} halka.
        </Text>

        <Pressable onPress={confirmDelete} style={{ marginTop: 28, alignSelf: 'center' }}>
          <Text style={{ color: colors.warm, fontSize: 14 }}>Bu alışkanlığı sil</Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable onPress={onToggle} style={[styles.cta, done && styles.ctaDone]}>
          {!done && (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.bg} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M5 12.5l4.5 4.5L19 7" />
            </Svg>
          )}
          <Text style={[styles.ctaText, done && { color: colors.ink2 }]}>
            {done ? `${PERIOD_WORD[habit.frequency]} tamamlandı ✓  (geri al)` : CTA_WORD[habit.frequency]}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  round: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  editBtn: { height: 40, borderRadius: 20, paddingHorizontal: 16, backgroundColor: colors.card, justifyContent: 'center' },
  editText: { color: colors.ink2, fontSize: 14, fontWeight: '600' },
  center: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  big: { fontFamily: serif.medium, fontSize: 46, color: colors.ink, lineHeight: 52 },
  bigSub: { fontSize: 12, color: colors.ink2 },
  stage: { fontFamily: serif.italic, fontSize: 17, lineHeight: 24, color: colors.ink2, textAlign: 'center', marginTop: 2, paddingHorizontal: 10 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 18 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 20, padding: 12 },
  statValue: { fontFamily: serif.medium, fontSize: 26, color: colors.ink },
  statLabel: { fontSize: 11.5, color: colors.ink2, marginTop: 1 },
  why: { marginTop: 14, backgroundColor: colors.ink, borderRadius: 24, padding: 18 },
  whyText: { fontFamily: serif.italic, fontSize: 20, lineHeight: 27, color: colors.bg, marginTop: 6 },
  focus: { marginTop: 12, backgroundColor: colors.card, borderRadius: 22, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  focusIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.accentTint, alignItems: 'center', justifyContent: 'center' },
  focusText: { fontSize: 16, fontWeight: '600', color: colors.ink, marginBottom: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.bg },
  cta: { backgroundColor: colors.ink, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
  ctaDone: { backgroundColor: colors.faint },
  ctaText: { color: colors.bg, fontSize: 16, fontWeight: '700' },
});
