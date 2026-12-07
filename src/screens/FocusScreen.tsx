import React, { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RingMark from '../components/RingMark';
import { Habit } from '../types';
import { colors, serif } from '../theme';
import { planOf } from '../plan';

interface Props {
  habit: Habit;
  onClose: () => void;
  onComplete: () => void;
}

/** Sakin bir odak sayacı: sadece bu işe ve nedenine odaklan. */
export default function FocusScreen({ habit, onClose, onComplete }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const total = planOf(habit).durationMin * 60;
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(total);
  const endAt = useRef<number | null>(null);

  // Gerçek saate göre say: uygulama arka plana geçse bile doğru kalır
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      if (endAt.current == null) return;
      const s = Math.max(0, Math.round((endAt.current - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) setRunning(false);
    };
    tick();
    const t = setInterval(tick, 500);
    const sub = AppState.addEventListener('change', tick);
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [running]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      endAt.current = null;
    } else {
      endAt.current = Date.now() + left * 1000;
      setRunning(true);
    }
  };

  const done = left === 0;
  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');
  const progress = 1 - left / total;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <Pressable onPress={onClose} hitSlop={12}>
        <Text style={styles.close}>‹ Geri</Text>
      </Pressable>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Text style={styles.kicker}>ODAK ZAMANI</Text>
        <Text style={styles.name}>{habit.name}</Text>
        <Text style={styles.why}>“{habit.why}”</Text>
        <View style={{ marginVertical: 22, alignItems: 'center' }}>
          <RingMark progress={progress} width={Math.min(width - 48, 240)} height={170} rings={18} seed={habit.id} trackColor={colors.nightLine} strokeWidth={1.5} highlightLast />
        </View>
        <Text style={styles.timer}>{done ? 'Bitti' : `${mm}:${ss}`}</Text>
        <Text style={styles.hint}>
          {done
            ? 'Harika. Tekrar ve odak birlikte çalıştı.'
            : running
              ? 'Telefonu bir kenara bırak. Sadece şu an ve bu iş.'
              : 'Hazır olduğunda başlat. Bildirimleri bir süre unut.'}
        </Text>
      </View>
      {done ? (
        <Pressable style={styles.cta} onPress={onComplete}>
          <Text style={styles.ctaText}>Tamamladım olarak işaretle</Text>
        </Pressable>
      ) : (
        <>
          <Pressable style={styles.cta} onPress={toggle}>
            <Text style={styles.ctaText}>{running ? 'Duraklat' : left < total ? 'Devam et' : 'Başlat'}</Text>
          </Pressable>
          <Pressable style={styles.ghost} onPress={onComplete}>
            <Text style={styles.ghostText}>Erken bitirdim, yaptım say</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night, paddingHorizontal: 24 },
  close: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontWeight: '600' },
  kicker: { color: colors.accent, fontSize: 13, letterSpacing: 2, fontWeight: '600', marginBottom: 8 },
  name: { color: colors.bg, fontSize: 30, fontFamily: serif.medium },
  why: { color: colors.nightText, fontSize: 18, fontFamily: serif.italic, marginTop: 8, lineHeight: 24 },
  timer: { color: colors.bg, fontSize: 72, fontFamily: serif.medium, textAlign: 'center', fontVariant: ['tabular-nums'] },
  hint: { color: 'rgba(255,255,255,0.6)', textAlign: 'center', fontSize: 15, marginTop: 6 },
  cta: { backgroundColor: colors.bg, paddingVertical: 17, borderRadius: 28, alignItems: 'center' },
  ctaText: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  ghost: { paddingVertical: 14, alignItems: 'center', marginTop: 6 },
  ghostText: { color: 'rgba(255,255,255,0.7)', fontSize: 15, fontWeight: '600' },
});
