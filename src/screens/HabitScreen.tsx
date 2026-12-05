import React from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PathVisual from '../components/PathVisual';
import { Habit } from '../types';
import { colors, font } from '../theme';
import { fmtBefore, planOf, planSummary } from '../plan';
import { isDoneNow, PERIOD_WORD, recentPeriods, strength, streak, TARGET, UNIT_WORD } from '../period';

interface Props {
  habit: Habit;
  onBack: () => void;
  onToggle: () => void;
  onDelete: () => void;
  onEdit: () => void;
  onFocus: () => void;
}

function stageText(p: number): string {
  if (p === 0) return 'Yol henüz bir patika. İlk adım her şeyi başlatır.';
  if (p < 0.25) return 'Patika belirmeye başladı. Beyin bu yolu fark ediyor.';
  if (p < 0.5) return 'Yol genişliyor. Tekrar ettikçe daha az çaba istiyor.';
  if (p < 0.85) return 'Güçlü bir yol oldu. Otomatikleşme başlıyor.';
  if (p < 1) return 'Neredeyse kalıcı. Bu artık senin bir parçan.';
  return 'Bu yol artık bir otoyol. İçselleştirdin.';
}

export default function HabitScreen({ habit, onBack, onToggle, onDelete, onEdit, onFocus }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const done = isDoneNow(habit);
  const p = strength(habit);
  const s = streak(habit);
  const recent = recentPeriods(habit, habit.frequency === 'daily' ? 28 : 12);
  const plan = planOf(habit);
  const before = plan.preReminders.length ? plan.preReminders.map((m) => fmtBefore(m)).join(' ve ') + ' önce hatırlatma' : 'ön hatırlatma yok';

  const confirmDelete = () => {
    if (Platform.OS === 'web') return onDelete();
    Alert.alert('Alışkanlığı sil', 'Bu yol ve tüm geçmişi silinsin mi?', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: onDelete },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 10, paddingBottom: 140 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable onPress={onBack} hitSlop={12}>
            <Text style={styles.link}>‹ Geri</Text>
          </Pressable>
          <Pressable onPress={onEdit} hitSlop={12}>
            <Text style={styles.link}>Düzenle</Text>
          </Pressable>
        </View>
        <Text style={[font.h1, { marginTop: 14 }]}>{habit.name}</Text>
        <Text style={[font.small, { marginTop: 4 }]}>
          {planSummary(habit)} · {before}
        </Text>

        <View style={styles.whyBox}>
          <Text style={styles.whyLabel}>NEDEN</Text>
          <Text style={styles.whyText}>{habit.why}</Text>
        </View>

        {!done && (
          <Pressable style={styles.focusBtn} onPress={onFocus}>
            <Text style={styles.focusText}>Odak zamanını başlat</Text>
            <Text style={styles.focusSub}>{plan.durationMin} dakikalık sakin bir sayaç</Text>
          </Pressable>
        )}

        <View style={styles.pathCard}>
          <PathVisual progress={p} width={width - 72} height={150} />
          <Text style={styles.stage}>{stageText(p)}</Text>
          <View style={styles.stats}>
            <Stat value={String(habit.completions.length)} label="toplam tekrar" />
            <Stat value={String(s)} label={`${UNIT_WORD[habit.frequency]} seri`} />
            <Stat value={`%${Math.round(p * 100)}`} label="yol gücü" />
          </View>
          <Text style={[font.small, { marginTop: 10 }]}>
            Araştırmalar bir davranışın otomatikleşmesinin ortalama 66 gün sürdüğünü gösteriyor. Hedef: {TARGET[habit.frequency]} tekrar.
          </Text>
        </View>

        <Text style={[font.small, { marginTop: 22, marginBottom: 8 }]}>
          Son {recent.length} {UNIT_WORD[habit.frequency]}
        </Text>
        <View style={styles.grid}>
          {recent.map((ok, i) => (
            <View key={i} style={[styles.cell, ok && styles.cellOn]} />
          ))}
        </View>

        <Pressable onPress={confirmDelete} style={{ marginTop: 34, alignSelf: 'center' }}>
          <Text style={{ color: colors.warm, fontSize: 14 }}>Bu alışkanlığı sil</Text>
        </Pressable>
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable onPress={onToggle} style={[styles.cta, done && styles.ctaDone]}>
          <Text style={[styles.ctaText, done && { color: colors.accent }]}>
            {done ? `${PERIOD_WORD[habit.frequency]} tamamlandı ✓  (geri al)` : 'Tamamladım'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: colors.ink }}>{value}</Text>
      <Text style={font.small}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  whyBox: { marginTop: 18, backgroundColor: colors.accentSoft, borderRadius: 16, padding: 16 },
  whyLabel: { fontSize: 11, letterSpacing: 2, color: colors.accent, fontWeight: '700', marginBottom: 6 },
  whyText: { fontSize: 18, lineHeight: 26, color: colors.ink, fontStyle: 'italic' },
  focusBtn: { marginTop: 14, backgroundColor: colors.night, borderRadius: 16, padding: 16 },
  focusText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  focusSub: { color: 'rgba(255,255,255,0.65)', fontSize: 13, marginTop: 2 },
  pathCard: { marginTop: 16, backgroundColor: colors.card, borderRadius: 20, padding: 16 },
  stage: { ...font.body, marginTop: 6 },
  stats: { flexDirection: 'row', marginTop: 16 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: 22, height: 22, borderRadius: 6, backgroundColor: colors.faint },
  cellOn: { backgroundColor: colors.accent },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: 20, backgroundColor: colors.bg },
  cta: { backgroundColor: colors.accent, paddingVertical: 17, borderRadius: 16, alignItems: 'center' },
  ctaDone: { backgroundColor: colors.accentSoft },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
