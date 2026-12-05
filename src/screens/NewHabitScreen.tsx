import React, { useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Frequency, Habit } from '../types';
import { colors, font } from '../theme';
import { FREQ_LABEL } from '../period';

const EXAMPLES = ['20 dakika kitap okumak', 'Telefonsuz yürüyüş', '10 dakika meditasyon', 'Bir film izlemek, baştan sona', 'Günlük yazmak'];
const WHY_EXAMPLES = ['Odağımı geri kazanmak için', 'Kendime zaman ayırmak için', 'Daha sakin bir zihin için'];
const HOURS = [
  { h: 8, label: 'Sabah', sub: '08:00' },
  { h: 13, label: 'Öğle', sub: '13:00' },
  { h: 18, label: 'Akşamüstü', sub: '18:00' },
  { h: 21, label: 'Akşam', sub: '21:00' },
];
const FREQS: { f: Frequency; desc: string }[] = [
  { f: 'daily', desc: 'Her gün bir kez' },
  { f: 'weekly', desc: 'Haftada bir kez' },
  { f: 'monthly', desc: 'Ayda bir kez' },
];

interface Props {
  onCancel: () => void;
  onSave: (h: Habit) => void;
  canCancel: boolean;
}

export default function NewHabitScreen({ onCancel, onSave, canCancel }: Props) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [freq, setFreq] = useState<Frequency>('daily');
  const [why, setWhy] = useState('');
  const [hours, setHours] = useState<number[]>([21]);

  const toggleHour = (h: number) => {
    setHours((cur) => {
      if (cur.includes(h)) return cur.filter((x) => x !== h);
      // Sakin kalmak için en fazla 2 hatırlatma
      const next = [...cur, h].sort((a, b) => a - b);
      return next.length > 2 ? next.slice(next.length - 2) : next;
    });
  };

  const canNext = [name.trim().length > 1, true, why.trim().length > 2, hours.length > 0][step];

  const next = () => {
    if (!canNext) return;
    if (step < 3) return setStep(step + 1);
    onSave({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      why: why.trim(),
      frequency: freq,
      reminderHours: hours,
      createdAt: new Date().toISOString(),
      completions: [],
    });
  };

  const back = () => (step === 0 ? onCancel() : setStep(step - 1));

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
        <Text style={font.small}>{step + 1} / 4</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {step === 0 && (
          <>
            <Text style={font.h1}>Hangi izi bırakmak istiyorsun?</Text>
            <Text style={[font.body, styles.lead]}>Küçük ve net bir davranış seç. Küçük tekrarlar büyük yollar açar.</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Örn. 20 dakika kitap okumak"
              placeholderTextColor="#A8A29E"
              style={styles.input}
              autoFocus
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
            <Text style={font.h1}>Ne sıklıkla?</Text>
            <Text style={[font.body, styles.lead]}>Dönem içinde "Tamamladım" diyene kadar ara ara hatırlatırım. Tamamladığında o dönem boyunca sessiz kalırım.</Text>
            {FREQS.map(({ f, desc }) => (
              <Pressable key={f} onPress={() => setFreq(f)} style={[styles.option, freq === f && styles.optionOn]}>
                <Text style={[styles.optionTitle, freq === f && { color: colors.accent }]}>{FREQ_LABEL[f]}</Text>
                <Text style={font.small}>{desc}</Text>
              </Pressable>
            ))}
          </>
        )}

        {step === 2 && (
          <>
            <Text style={font.h1}>Bunu neden istiyorsun?</Text>
            <Text style={[font.body, styles.lead]}>
              Odak, tekrarı kalıcı kılan şeydir. Yazdığın cümle her hatırlatıcıda karşına çıkacak, o yüzden kendi sesinle yaz.
            </Text>
            <TextInput
              value={why}
              onChangeText={setWhy}
              placeholder="Örn. Dikkatimi yeniden toplayabilmek ve hayal kurmaya vakit ayırmak için"
              placeholderTextColor="#A8A29E"
              style={[styles.input, { minHeight: 120, textAlignVertical: 'top' }]}
              multiline
              autoFocus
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
            <Text style={font.h1}>Ne zaman hatırlatayım?</Text>
            <Text style={[font.body, styles.lead]}>
              En fazla iki zaman seçebilirsin. Az ama anlamlı dokunuşlar: bildirim yağmuru yok.
            </Text>
            <View style={styles.hourGrid}>
              {HOURS.map(({ h, label, sub }) => {
                const on = hours.includes(h);
                return (
                  <Pressable key={h} onPress={() => toggleHour(h)} style={[styles.hour, on && styles.optionOn]}>
                    <Text style={[styles.optionTitle, on && { color: colors.accent }]}>{label}</Text>
                    <Text style={font.small}>{sub}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.preview}>
              <Text style={styles.previewApp}>İZ · şimdi</Text>
              <Text style={styles.previewTitle}>{name || 'Alışkanlığın'}</Text>
              <Text style={styles.previewBody}>Hatırla: {why || 'senin nedenin'}</Text>
            </View>
            <Text style={[font.small, { marginTop: 8 }]}>Bildirimin buna benzer görünecek.</Text>
          </>
        )}
      </ScrollView>

      <View style={{ padding: 20, paddingBottom: insets.bottom + 16 }}>
        <Pressable onPress={next} style={[styles.cta, !canNext && { opacity: 0.4 }]}>
          <Text style={styles.ctaText}>{step < 3 ? 'Devam' : 'Yola çık'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 6 },
  link: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  body: { padding: 20, paddingTop: 16 },
  lead: { color: colors.muted, marginTop: 10, marginBottom: 22 },
  input: {
    backgroundColor: colors.card, borderRadius: 14, padding: 16, fontSize: 17, color: colors.ink,
    borderWidth: 1, borderColor: colors.faint,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { backgroundColor: colors.accentSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20 },
  chipText: { color: colors.accent, fontSize: 14 },
  option: {
    backgroundColor: colors.card, borderRadius: 14, padding: 18, marginBottom: 10, borderWidth: 2, borderColor: 'transparent',
  },
  optionOn: { borderColor: colors.accent, backgroundColor: '#F1F8F5' },
  optionTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, marginBottom: 3 },
  hourGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  hour: {
    width: '47%', backgroundColor: colors.card, borderRadius: 14, padding: 16, borderWidth: 2, borderColor: 'transparent',
  },
  preview: {
    marginTop: 26, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 18, padding: 14,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  previewApp: { fontSize: 11, color: colors.muted, letterSpacing: 1, marginBottom: 4 },
  previewTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  previewBody: { fontSize: 14, color: colors.ink, marginTop: 2 },
  cta: { backgroundColor: colors.accent, paddingVertical: 17, borderRadius: 16, alignItems: 'center' },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
