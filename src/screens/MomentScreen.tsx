import React, { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Accelerometer } from 'expo-sensors';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import { colors, serif } from '../theme';
import { ActiveMoment, fmtDur, placeInfo, placeLabel } from '../meet';

interface Props {
  moment: ActiveMoment;
  question: string;
  /** Sayaç başladı */
  onStart: (startedAt: number, endAt: number) => void;
  /** Süre dolmadan bitir */
  onEndEarly: () => void;
  /** Cevabı (ya da boş) kaydet */
  onSave: (answer?: string) => void;
  /** Başlamadan vazgeç ya da kapat */
  onClose: () => void;
}

/** Telefon ekranı aşağı bakacak şekilde ters çevrildi mi (Android ve iOS'ta z ekseni ters) */
const isFaceDown = (z: number) => (Platform.OS === 'ios' ? z > 0.75 : z < -0.75);

function useFaceDown(active: boolean): boolean {
  const [down, setDown] = useState(false);
  useEffect(() => {
    if (!active || Platform.OS === 'web') return;
    let sub: { remove: () => void } | undefined;
    let alive = true;
    Accelerometer.isAvailableAsync()
      .then((ok) => {
        if (!ok || !alive) return;
        Accelerometer.setUpdateInterval(700);
        sub = Accelerometer.addListener(({ z }) => setDown(isFaceDown(z)));
      })
      .catch(() => {});
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [active]);
  return down;
}

/** Sessiz an: telefonu bırak, sayaç işlesin, sonra tek bir soru. Skor yok. */
export default function MomentScreen({ moment, question, onStart, onEndEarly, onSave, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState(Date.now());
  const [answer, setAnswer] = useState('');
  const [saved, setSaved] = useState(false);
  const wasDown = useRef(false);

  const started = moment.startedAt != null && moment.endAt != null;
  const running = started && now < moment.endAt!;
  const asking = started && !running;
  const faceDown = useFaceDown(!asking && !saved);

  useEffect(() => {
    if (!running) return;
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 1000);
    const sub = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [running]);

  const start = () => {
    const s = Date.now();
    setNow(s);
    onStart(s, s + moment.durationMin * 60_000);
  };

  // Telefon ters çevrilince sayaç kendiliğinden başlasın
  useEffect(() => {
    if (faceDown && !started) start();
    if (faceDown) wasDown.current = true;
  }, [faceDown]);

  const place = placeInfo(moment.place);
  const where = placeLabel(moment);

  if (saved) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <RingMark progress={1} width={Math.min(width - 80, 200)} height={150} rings={14} seed={83} trackColor={colors.nightLine} strokeWidth={1.4} highlightLast />
          <Text style={[styles.title, { textAlign: 'center', marginTop: 24 }]}>
            Kendine <Text style={styles.em}>zaman ayırdın.</Text>
          </Text>
          <Text style={[styles.text, { textAlign: 'center' }]}>
            Bir arkadaşa verdiğin sözü tutar gibi, kendine verdiğin sözü de tuttun. Bu da bir iz.
          </Text>
        </View>
        <Pressable style={styles.cta} onPress={onClose}>
          <Text style={styles.ctaText}>Kapat</Text>
        </Pressable>
      </View>
    );
  }

  if (asking) {
    const minutes = Math.max(1, Math.round((moment.endAt! - moment.startedAt!) / 60_000));
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.night }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
          <Eyebrow style={{ color: colors.accent }}>
            {place.emoji} {where} · {minutes} dakika
          </Eyebrow>
          <Text style={[styles.kick, { marginTop: 18 }]}>Sana tek bir sorum var.</Text>
          <Text style={styles.question}>{question}</Text>
          <TextInput
            value={answer}
            onChangeText={setAnswer}
            placeholder="İstersen yaz, istersen sadece düşün."
            placeholderTextColor={colors.nightMuted}
            multiline
            maxLength={800}
            style={styles.input}
          />
          <Text style={styles.small}>Cevabın sadece bu telefonda kalır.</Text>
          <View style={{ flex: 1 }} />
          <Pressable
            style={[styles.cta, { marginTop: 24 }]}
            onPress={() => {
              onSave(answer.trim() || undefined);
              setSaved(true);
            }}
          >
            <Text style={styles.ctaText}>{answer.trim() ? 'Kaydet' : 'Yazmadan bitir'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  const total = moment.durationMin * 60;
  const left = running ? Math.max(0, Math.round((moment.endAt! - now) / 1000)) : total;
  const progress = running ? 1 - left / total : 0;
  const mins = Math.ceil(left / 60);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.top}>
        <Pressable onPress={running ? onEndEarly : onClose} hitSlop={12}>
          <Text style={styles.close}>{running ? 'Bitir' : '‹ Geri'}</Text>
        </Pressable>
        <Eyebrow style={{ color: colors.nightMuted }}>
          {place.emoji} {where}
        </Eyebrow>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={styles.title}>
          {running ? (
            <>
              Buradasın. <Text style={styles.em}>Bu kadar.</Text>
            </>
          ) : (
            <>
              Kendinle <Text style={styles.em}>buluştun.</Text>
            </>
          )}
        </Text>
        <View style={{ marginVertical: 26, alignItems: 'center' }}>
          <RingMark progress={progress} width={Math.min(width - 48, 250)} height={180} rings={18} seed={47} trackColor={colors.nightLine} strokeWidth={1.4} />
        </View>
        <Text style={styles.text}>
          {running
            ? wasDown.current && !faceDown
              ? 'Acele yok. İstersen telefonu yeniden ters çevirip bırak. Etrafı dinle.'
              : 'Telefonu ters çevir ve bir kenara bırak. Süre dolunca hafifçe titreyeceğim.'
            : `Önündeki ${fmtDur(moment.durationMin)} sadece senin. Telefonu ters çevirip bıraktığında başlar.`}
        </Text>
        {running && <Text style={styles.left}>{mins > 1 ? `Yaklaşık ${mins} dakika daha` : 'Son dakika'}</Text>}
      </View>
      {!running && (
        <Pressable style={styles.cta} onPress={start}>
          <Text style={styles.ctaText}>Başlat</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night, paddingHorizontal: 24 },
  scroll: { flexGrow: 1, paddingHorizontal: 24 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  close: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontWeight: '600' },
  title: { color: colors.bg, fontSize: 34, lineHeight: 40, fontFamily: serif.medium },
  em: { fontFamily: serif.italic, color: colors.accentSoft },
  text: { color: colors.nightText, fontSize: 16, lineHeight: 23, marginTop: 6 },
  left: { color: colors.nightMuted, fontSize: 13.5, marginTop: 14 },
  kick: { color: colors.nightText, fontSize: 16 },
  question: { color: colors.bg, fontFamily: serif.italic, fontSize: 31, lineHeight: 39, marginTop: 8 },
  input: {
    marginTop: 26, minHeight: 140, borderRadius: 22, padding: 16, fontSize: 16, lineHeight: 23, color: colors.bg,
    backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.nightLine, textAlignVertical: 'top',
  },
  small: { color: colors.nightMuted, fontSize: 12.5, marginTop: 10 },
  cta: { backgroundColor: colors.bg, paddingVertical: 17, borderRadius: 28, alignItems: 'center' },
  ctaText: { color: colors.ink, fontSize: 17, fontWeight: '700' },
});
