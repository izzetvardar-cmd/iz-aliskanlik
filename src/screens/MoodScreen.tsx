import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import { Habit } from '../types';
import { colors, font, serif } from '../theme';
import { Mood, MoodDay, MOODS, Slot, todaysHabits } from '../mood';

interface Props {
  slot: Slot;
  day: MoodDay;
  habits: Habit[];
  date: Date;
  canToggle: boolean;
  onAnswer: (m: Mood) => void;
  onNote: (note: string) => void;
  onToggle: (id: string) => void;
  onClose: () => void;
}

const REPLY: Record<Mood, string> = {
  4: 'Ne güzel! Bu enerjiyi bir ize dönüştürelim.',
  3: 'Güzel bir başlangıç. Küçük adımlar yeter.',
  2: 'Olur böyle günler. Kendine nazik ol, tek bir halka bile yeter.',
  1: 'Zor bir gün olabilir, sorun değil. Bugün sadece en küçüğünü dene, o da olmazsa yarın var.',
};

/** Sabah ve akşam ruh hali sorusu. Akşam cevabından sonra günün özeti ve not alanı açılır. */
export default function MoodScreen({ slot, day, habits, date, canToggle, onAnswer, onNote, onToggle, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const answered = day[slot];
  const [note, setNote] = useState(day.note ?? '');
  const today = todaysHabits(habits, date);
  const done = today.filter((x) => x.done);
  const waiting = today.filter((x) => !x.done);
  const evening = slot === 'evening';

  const finish = () => {
    if (note.trim() !== (day.note ?? '')) onNote(note.trim());
    onClose();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 30 }}
      >
        <View style={styles.topRow}>
          <Eyebrow>{evening ? 'Akşam' : 'Sabah'} · Ruh hali</Eyebrow>
          <Pressable onPress={finish} hitSlop={10}>
            <Text style={styles.close}>Kapat</Text>
          </Pressable>
        </View>
        <Text style={[font.h1, { marginTop: 10 }]}>
          {evening ? (
            <>
              Günün <Text style={styles.em}>nasıl geçti?</Text>
            </>
          ) : (
            <>
              Günaydın, <Text style={styles.em}>nasılsın?</Text>
            </>
          )}
        </Text>

        <View style={styles.grid}>
          {MOODS.map((m) => {
            const on = answered === m.v;
            return (
              <Pressable
                key={m.v}
                onPress={() => onAnswer(m.v)}
                style={[styles.choice, { backgroundColor: on ? m.soft : colors.card, borderColor: on ? m.color : 'transparent' }]}
                accessibilityLabel={m.label}
              >
                <RingMark progress={m.v / 4} width={58} rings={8} seed={m.v * 7} color={m.color} strokeWidth={1.5} />
                <Text style={[styles.choiceText, on && { color: m.color }]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>

        {!!answered && !evening && (
          <View style={styles.reply}>
            <Text style={styles.replyText}>{REPLY[answered]}</Text>
            {waiting.length > 0 && (
              <Text style={styles.replySub}>
                Bugün {waiting.length === 1 ? 'bir iz' : `${waiting.length} iz`} seni bekliyor: {waiting.map((x) => x.habit.name).join(', ')}.
              </Text>
            )}
          </View>
        )}

        {!!answered && evening && (
          <>
            <Summary done={done.length} total={today.length} />
            {today.map(({ habit, done: d }) => (
              <View key={habit.id} style={styles.row}>
                <Text style={[styles.rowName, !d && { color: colors.ink2 }]} numberOfLines={2}>
                  {habit.name}
                </Text>
                {!canToggle ? (
                  <Text style={styles.laterText}>{d ? 'Yapıldı' : 'Bekledi'}</Text>
                ) : d ? (
                  <Pressable onPress={() => onToggle(habit.id)} hitSlop={8} style={[styles.check, styles.checkOn]} accessibilityLabel="Tamamlandı, geri al">
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                      <Path d="M5 12.5l4.5 4.5L19 7" />
                    </Svg>
                  </Pressable>
                ) : (
                  <Pressable onPress={() => onToggle(habit.id)} hitSlop={8} style={styles.later}>
                    <Text style={styles.laterText}>Aslında yaptım</Text>
                  </Pressable>
                )}
              </View>
            ))}
            {waiting.length > 0 && (
              <Text style={styles.soft}>
                {waiting.length === 1 ? `${waiting[0].habit.name} bugün bekledi.` : `${waiting.map((x) => x.habit.name).join(', ')} bugün bekledi.`} Yol
                kaybolmaz, yarın yeniden deneriz.
              </Text>
            )}

            <Eyebrow style={{ marginTop: 22, marginBottom: 8 }}>Not (isteğe bağlı)</Eyebrow>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Bugün aklında kalan bir şey var mı?"
              placeholderTextColor={colors.muted}
              multiline
              maxLength={600}
              style={styles.input}
            />
          </>
        )}

        {!!answered && (
          <Pressable style={styles.cta} onPress={finish}>
            <Text style={styles.ctaText}>{evening && note.trim() && note.trim() !== (day.note ?? '') ? 'Notu kaydet' : 'Tamam'}</Text>
          </Pressable>
        )}
        {!answered && (
          <Text style={[font.small, { textAlign: 'center', marginTop: 18 }]}>
            {evening ? 'Seçince günün özeti açılacak.' : 'Tek dokunuş yeter.'} Cevapların sadece bu telefonda kalır.
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Summary({ done, total }: { done: number; total: number }) {
  const all = total > 0 && done === total;
  return (
    <View style={styles.summary}>
      <View style={styles.summaryMark} pointerEvents="none">
        <RingMark progress={total ? done / total : 0} width={150} rings={10} seed={29} color={colors.accentSoft} strokeWidth={1.3} trackColor={colors.nightLine} />
      </View>
      <Eyebrow style={{ color: colors.nightMuted }}>Günün özeti</Eyebrow>
      <Text style={styles.summaryTitle}>
        {total === 0
          ? 'Bugün planlı bir iz yoktu.'
          : all
            ? 'Muhteşemsin 🎉'
            : done === 0
              ? 'Bugün dinlenme günü oldu.'
              : `Bugün ${done} iz bıraktın.`}
      </Text>
      <Text style={styles.summaryText}>
        {total === 0
          ? 'Kendine ayırdığın her an da sayılır.'
          : all
            ? `Bugünkü ${total} izin hepsi tamam. Yolun biraz daha derinleşti.`
            : done === 0
              ? 'Her gün aynı olmaz. Yarın tek bir halkayla yeniden başlamak yeter.'
              : `${total} izin ${done} tanesi tamam. Her halka sayılır.`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { fontSize: 14, fontWeight: '600', color: colors.ink2 },
  em: { fontFamily: serif.italic, color: colors.accent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 22 },
  choice: { width: '48%', flexGrow: 1, borderRadius: 24, paddingVertical: 16, alignItems: 'center', gap: 8, borderWidth: 2 },
  choiceText: { fontSize: 16, fontWeight: '600', color: colors.ink },
  reply: { backgroundColor: colors.card, borderRadius: 22, padding: 16, marginTop: 16 },
  replyText: { fontFamily: serif.italic, fontSize: 19, lineHeight: 26, color: colors.ink },
  replySub: { fontSize: 13.5, lineHeight: 20, color: colors.ink2, marginTop: 8 },
  summary: { backgroundColor: colors.ink, borderRadius: 26, padding: 20, marginTop: 18, marginBottom: 12, overflow: 'hidden' },
  summaryMark: { position: 'absolute', right: -40, top: -30, opacity: 0.4 },
  summaryTitle: { fontFamily: serif.medium, fontSize: 26, color: colors.bg, marginTop: 8 },
  summaryText: { fontSize: 14, lineHeight: 20, color: colors.nightText, marginTop: 6, maxWidth: '85%' },
  row: { backgroundColor: colors.card, borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowName: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink },
  check: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent },
  later: { backgroundColor: colors.faint, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6 },
  laterText: { fontSize: 12, fontWeight: '600', color: colors.ink2 },
  soft: { fontSize: 14, lineHeight: 21, color: colors.ink2, marginTop: 6, marginHorizontal: 4 },
  input: {
    backgroundColor: colors.card, borderRadius: 20, padding: 16, minHeight: 110, fontSize: 15.5, lineHeight: 22,
    color: colors.ink, textAlignVertical: 'top', borderWidth: 1, borderColor: colors.faint,
  },
  cta: { backgroundColor: colors.ink, borderRadius: 26, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  ctaText: { color: colors.bg, fontSize: 16, fontWeight: '700' },
});
