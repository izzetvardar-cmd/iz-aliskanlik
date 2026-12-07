import React, { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Frequency, Habit } from '../types';
import { colors, font } from '../theme';
import { FREQ_LABEL } from '../period';
import { fmtBefore, fmtDuration, fmtTime, planOf, WEEKDAYS, whenText } from '../plan';

const EXAMPLES = ['20 dakika kitap okumak', 'Telefonsuz yürüyüş', '10 dakika meditasyon', 'Bir film izlemek, baştan sona', 'Günlük yazmak'];
const WHY_EXAMPLES = ['Odağımı geri kazanmak için', 'Kendime zaman ayırmak için', 'Daha sakin bir zihin için'];
const FREQS: { f: Frequency; desc: string }[] = [
  { f: 'daily', desc: 'Her gün bir kez' },
  { f: 'weekly', desc: 'Haftada bir kez' },
  { f: 'monthly', desc: 'Ayda bir kez' },
];
const QUICK_TIMES = [
  { h: 7, m: 0 }, { h: 8, m: 30 }, { h: 12, m: 30 }, { h: 18, m: 0 }, { h: 20, m: 0 }, { h: 21, m: 30 },
];
const DURATIONS = [5, 10, 15, 20, 30, 45, 60, 90];
const BEFORE = [10, 30, 60, 120, 180];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

interface Props {
  onCancel: () => void;
  onSave: (h: Habit) => void;
  canCancel: boolean;
  initial?: Habit;
}

export default function NewHabitScreen({ onCancel, onSave, canCancel, initial }: Props) {
  const insets = useSafeAreaInsets();
  const p0 = initial ? planOf(initial) : null;
  const [step, setStep] = useState(0);
  const [name, setName] = useState(initial?.name ?? '');
  const [freq, setFreq] = useState<Frequency>(initial?.frequency ?? 'daily');
  const [weekday, setWeekday] = useState(p0?.weekday ?? new Date().getDay());
  const [monthDay, setMonthDay] = useState(p0?.monthDay ?? 1);
  const [why, setWhy] = useState(initial?.why ?? '');
  const [time, setTime] = useState(p0?.time ?? { h: 21, m: 0 });
  const [duration, setDuration] = useState(p0?.durationMin ?? 20);
  const [before, setBefore] = useState<number[]>(p0?.preReminders ?? [60]);
  const STEPS = 5;

  const shiftTime = (mins: number) => {
    const total = (time.h * 60 + time.m + mins + 1440) % 1440;
    setTime({ h: Math.floor(total / 60), m: total % 60 });
  };
  const toggleBefore = (m: number) =>
    setBefore((cur) => {
      if (cur.includes(m)) return cur.filter((x) => x !== m);
      const next = [...cur, m].sort((a, b) => b - a);
      return next.length > 2 ? next.slice(next.length - 2) : next; // en fazla 2
    });

  const canNext = [name.trim().length > 1, true, why.trim().length > 2, true, true][step];

  const next = () => {
    if (!canNext) return;
    if (step < STEPS - 1) return setStep(step + 1);
    onSave({
      id: initial?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      why: why.trim(),
      frequency: freq,
      time,
      durationMin: duration,
      preReminders: before,
      weekday,
      monthDay,
      reminderHours: [],
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      completions: initial?.completions ?? [],
    });
  };

  const back = () => (step === 0 ? onCancel() : setStep(step - 1));
  const startText = whenText(freq, weekday, monthDay);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        {step > 0 || canCancel ? (
          <Pressable onPress={back} hitSlop={12}>
            <Text style={styles.link}>{step === 0 ? 'Vazgeç' : '‹ Geri'}</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {Array.from({ length: STEPS }, (_, i) => (
            <View key={i} style={[styles.seg, i <= step && { backgroundColor: colors.accent }]} />
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <Text style={font.h1}>{initial ? 'Alışkanlığını düzenle' : 'Hangi izi bırakmak istiyorsun?'}</Text>
            <Text style={[font.body, styles.lead]}>Küçük ve net bir davranış seç. Küçük tekrarlar büyük yollar açar.</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Örn. 20 dakika kitap okumak"
              placeholderTextColor={colors.muted}
              style={styles.input}
              autoFocus={!initial}
              returnKeyType="next"
              onSubmitEditing={next}
            />
            <View style={styles.chips}>
              {EXAMPLES.map((e) => (
                <Pressable key={e} style={styles.chip} onPress={() => setName(e)}>
                  <Text style={styles.chipText}>{e}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <Text style={font.h1}>Ne sıklıkla <Text style={styles.em}>dokunalım?</Text></Text>
            <Text style={[font.body, styles.lead]}>Tamamladığın dönem boyunca sessiz kalırım, bir sonraki dönem yeniden hatırlatırım.</Text>
            {FREQS.map(({ f, desc }) => (
              <Pressable key={f} onPress={() => setFreq(f)} style={[styles.option, freq === f && styles.optionOn]}>
                <Text style={styles.optionTitle}>{FREQ_LABEL[f]}</Text>
                <Text style={font.small}>{desc}</Text>
              </Pressable>
            ))}
            {freq === 'weekly' && (
              <>
                <Text style={styles.label}>Hangi gün?</Text>
                <View style={styles.chips}>
                  {WEEK_ORDER.map((d) => (
                    <Pressable key={d} onPress={() => setWeekday(d)} style={[styles.pill, weekday === d && styles.pillOn]}>
                      <Text style={[styles.pillText, weekday === d && styles.pillTextOn]}>{WEEKDAYS[d]}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
            {freq === 'monthly' && (
              <>
                <Text style={styles.label}>Ayın kaçında?</Text>
                <View style={styles.chips}>
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                    <Pressable key={d} onPress={() => setMonthDay(d)} style={[styles.day, monthDay === d && styles.pillOn]}>
                      <Text style={[styles.pillText, monthDay === d && styles.pillTextOn]}>{d}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <Text style={font.h1}>Bunu neden istiyorsun?</Text>
            <Text style={[font.body, styles.lead]}>
              Odak, tekrarı kalıcı kılan şeydir. Yazdığın cümle hatırlatıcılarında karşına çıkacak, o yüzden kendi sesinle yaz.
            </Text>
            <TextInput
              value={why}
              onChangeText={setWhy}
              placeholder="Örn. Dikkatimi yeniden toplayabilmek ve hayal kurmaya vakit ayırmak için"
              placeholderTextColor={colors.muted}
              style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
              multiline
              autoFocus={!initial}
            />
            <View style={styles.chips}>
              {WHY_EXAMPLES.map((e) => (
                <Pressable key={e} style={styles.chip} onPress={() => setWhy(e)}>
                  <Text style={styles.chipText}>{e}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <Text style={font.h1}>Ne zaman yapacaksın?</Text>
            <Text style={[font.body, styles.lead]}>
              Günün hangi saatinde yapmak istiyorsun? Aynı saatte tekrar etmek, beynin bu yolu daha hızlı tanımasını sağlar.
            </Text>
            <View style={styles.clock}>
              <Pressable onPress={() => shiftTime(-60)} style={styles.stepBtn}><Text style={styles.stepTxt}>−1 sa</Text></Pressable>
              <Pressable onPress={() => shiftTime(-15)} style={styles.stepBtn}><Text style={styles.stepTxt}>−15</Text></Pressable>
              <Text style={styles.clockText}>{fmtTime(time)}</Text>
              <Pressable onPress={() => shiftTime(15)} style={styles.stepBtn}><Text style={styles.stepTxt}>+15</Text></Pressable>
              <Pressable onPress={() => shiftTime(60)} style={styles.stepBtn}><Text style={styles.stepTxt}>+1 sa</Text></Pressable>
            </View>
            <View style={[styles.chips, { justifyContent: 'center' }]}>
              {QUICK_TIMES.map((t) => {
                const on = t.h === time.h && t.m === time.m;
                return (
                  <Pressable key={fmtTime(t)} onPress={() => setTime(t)} style={[styles.pill, on && styles.pillOn]}>
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{fmtTime(t)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.label}>Ne kadar sürecek?</Text>
            <View style={styles.chips}>
              {DURATIONS.map((d) => (
                <Pressable key={d} onPress={() => setDuration(d)} style={[styles.pill, duration === d && styles.pillOn]}>
                  <Text style={[styles.pillText, duration === d && styles.pillTextOn]}>{fmtDuration(d)}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={[font.small, { marginTop: 10 }]}>İpucu: Küçük başla. Kısa ama her gün, uzun ama ara sıradan daha güçlü bir yol açar.</Text>
          </>
        )}

        {step === 4 && (
          <>
            <Text style={font.h1}>Ne kadar önce hatırlatayım?</Text>
            <Text style={[font.body, styles.lead]}>
              En fazla iki ön hatırlatma seçebilirsin. Saat gelince "Zamanı geldi" derim, bitince de "Yaptın mı?" diye sorarım.
            </Text>
            <View style={styles.chips}>
              {BEFORE.map((m) => {
                const on = before.includes(m);
                return (
                  <Pressable key={m} onPress={() => toggleBefore(m)} style={[styles.pill, on && styles.pillOn]}>
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{fmtBefore(m)} önce</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.timeline}>
              <Text style={styles.tlHead}>{startText}, akışın şöyle olacak:</Text>
              {[...before].sort((a, b) => b - a).map((m) => (
                <TL key={m} time={fmtTime(minus(time, m))} text={`Hatırlatma: "${why || 'senin nedenin'}"`} />
              ))}
              <TL time={fmtTime(time)} text={`Zamanı geldi: ${name || 'alışkanlığın'} (${fmtDuration(duration)})`} strong />
              <TL time={fmtTime(minus(time, -(duration + 5)))} text='"Yaptın mı?" sorusu: Evet, yaptım / Bugün olmadı' />
            </View>
          </>
        )}
      </ScrollView>

      <View style={{ padding: 20, paddingBottom: insets.bottom + 16 }}>
        <Pressable onPress={next} style={[styles.cta, !canNext && { opacity: 0.4 }]}>
          <Text style={styles.ctaText}>{step < STEPS - 1 ? 'Devam' : initial ? 'Kaydet' : 'Yola çık'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function minus(t: { h: number; m: number }, mins: number) {
  const total = (t.h * 60 + t.m - mins + 1440 * 2) % 1440;
  return { h: Math.floor(total / 60), m: total % 60 };
}

function TL({ time, text, strong }: { time: string; text: string; strong?: boolean }) {
  return (
    <View style={styles.tlRow}>
      <Text style={[styles.tlTime, strong && { color: colors.accent }]}>{time}</Text>
      <View style={[styles.tlDot, strong && { backgroundColor: colors.accent }]} />
      <Text style={[styles.tlText, strong && { fontWeight: '700' }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 6 },
  link: { color: colors.ink2, fontSize: 16, fontWeight: '600' },
  seg: { width: 18, height: 5, borderRadius: 3, backgroundColor: colors.faint },
  em: { fontFamily: 'Fraunces-Italic', color: colors.accent },
  body: { padding: 20, paddingTop: 16 },
  lead: { color: colors.muted, marginTop: 10, marginBottom: 22 },
  label: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 22, marginBottom: 2 },
  input: {
    backgroundColor: colors.card, borderRadius: 18, padding: 16, fontSize: 17, color: colors.ink,
    borderWidth: 1, borderColor: colors.faint,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { backgroundColor: colors.faint, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  chipText: { color: colors.ink2, fontSize: 14, fontWeight: '500' },
  pill: { backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, borderWidth: 2, borderColor: 'transparent' },
  day: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  pillOn: { borderColor: colors.ink, backgroundColor: colors.card },
  pillText: { fontSize: 15, color: colors.ink, fontWeight: '600' },
  pillTextOn: { color: colors.ink },
  option: {
    backgroundColor: colors.card, borderRadius: 22, padding: 18, marginBottom: 10, borderWidth: 2, borderColor: 'transparent',
  },
  optionOn: { borderColor: colors.ink },
  optionTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 3 },
  clock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.card, borderRadius: 20, paddingVertical: 18 },
  clockText: { fontSize: 46, fontFamily: 'Fraunces-Medium', color: colors.ink, marginHorizontal: 6, fontVariant: ['tabular-nums'] },
  stepBtn: { backgroundColor: colors.faint, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 8, minWidth: 44, alignItems: 'center' },
  stepTxt: { color: colors.ink2, fontWeight: '700', fontSize: 13 },
  timeline: { marginTop: 26, backgroundColor: colors.card, borderRadius: 22, padding: 16, gap: 12 },
  tlHead: { ...font.small, marginBottom: 2 },
  tlRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tlTime: { width: 50, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  tlDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.faint },
  tlText: { flex: 1, fontSize: 14, color: colors.ink, lineHeight: 20 },
  cta: { backgroundColor: colors.ink, paddingVertical: 17, borderRadius: 28, alignItems: 'center' },
  ctaText: { color: colors.bg, fontSize: 17, fontWeight: '700' },
});
