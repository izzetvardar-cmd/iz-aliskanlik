import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import { colors, font, serif } from '../theme';
import {
  DURATIONS, fmtDay, fmtDur, fmtTime, Meeting, MeetSession, nextMeeting, phase, PlaceKind, placeInfo, placeLabel, PLACES, WEEKDAYS,
} from '../meet';
import { SHORT_DAYS } from '../period';

interface Props {
  meeting: Meeting | null;
  log: MeetSession[];
  onSave: (m: Meeting) => void;
  onCancelPlan: () => void;
  /** Sessiz anı şimdi başlat */
  onStart: () => void;
  onBack: () => void;
}

const DAY_COUNT = 14;
const fmtTotal = (m: number) =>
  m < 60 ? `${Math.max(1, Math.round(m))} dakika` : `${(m / 60).toFixed(1).replace(/\.0$/, '').replace('.', ',')} saat`;

/** Kendinle randevu: planla, sıradakini gör, geçmiş buluşmalarını oku. */
export default function MeetScreen({ meeting, log, onSave, onCancelPlan, onStart, onBack }: Props) {
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState(!meeting);
  const next = nextMeeting(meeting, log);
  const ph = next && meeting ? phase(next, meeting.durationMin) : 'later';
  const total = log.reduce((n, s) => n + s.minutes, 0);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 40 }}>
        <View style={styles.topRow}>
          <Pressable onPress={onBack} hitSlop={10}>
            <Text style={styles.back}>‹ Geri</Text>
          </Pressable>
          <Eyebrow>Kendinle randevu</Eyebrow>
        </View>
        <Text style={[font.h1, { marginTop: 14 }]}>
          Arkadaşına ayırdığın saati, <Text style={styles.em}>kendine de ayır.</Text>
        </Text>
        <Text style={styles.lead}>
          Bir sahil, bir tepe, bir çay bahçesi. Sadece sen ve bir saat. Karşında bekleyen biri olsun diye randevuyu ben tutarım.
        </Text>

        {meeting && next && !editing && (
          <View style={styles.next}>
            <View style={styles.nextMark} pointerEvents="none">
              <RingMark progress={1} width={170} rings={12} seed={61} color={colors.accentSoft} strokeWidth={1.3} trackColor={colors.nightLine} />
            </View>
            <Eyebrow style={{ color: colors.nightMuted }}>{ph === 'now' ? 'Randevun şimdi' : 'Sıradaki buluşman'}</Eyebrow>
            <Text style={styles.nextWhen}>
              {fmtDay(next)}
              {'\n'}
              <Text style={{ color: colors.accentSoft }}>{fmtTime(next)}</Text>
            </Text>
            <Text style={styles.nextWhere}>
              {placeInfo(meeting.place).emoji} {placeLabel(meeting)} · {fmtDur(meeting.durationMin)}
              {meeting.weekly ? ` · her ${WEEKDAYS[next.getDay()].toLocaleLowerCase('tr')}` : ''}
            </Text>
            {ph !== 'later' && (
              <Pressable style={styles.nextCta} onPress={onStart}>
                <Text style={styles.nextCtaText}>Buradayım, başlayalım</Text>
              </Pressable>
            )}
            <View style={styles.nextRow}>
              <Pressable onPress={() => setEditing(true)} hitSlop={8}>
                <Text style={styles.nextLink}>Değiştir</Text>
              </Pressable>
              <Pressable onPress={onCancelPlan} hitSlop={8}>
                <Text style={styles.nextLink}>Randevuyu kaldır</Text>
              </Pressable>
            </View>
          </View>
        )}

        {(editing || !meeting || !next) && (
          <PlanForm
            initial={meeting}
            canCancel={!!meeting && !!next}
            onCancel={() => setEditing(false)}
            onSave={(m) => {
              onSave(m);
              setEditing(false);
            }}
          />
        )}

        <Pressable style={styles.ghost} onPress={onStart}>
          <Text style={styles.ghostText}>Plan yapmadan, şu an kendime bir an ayırmak istiyorum</Text>
        </Pressable>

        {log.length > 0 && (
          <>
            <Eyebrow style={{ marginTop: 26, marginBottom: 4 }}>Buluşmaların</Eyebrow>
            <Text style={styles.small}>
              {log.length} kez kendinle buluştun, toplam {fmtTotal(total)}.
            </Text>
            {[...log].reverse().map((s) => (
              <View key={s.id} style={styles.session}>
                <Text style={styles.sessionTop}>
                  {placeInfo(s.place).emoji} {new Date(s.startedAt).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} · {placeLabel(s)} ·{' '}
                  {s.minutes} dk
                </Text>
                <Text style={styles.sessionQ}>{s.question}</Text>
                {!!s.answer && <Text style={styles.sessionA}>“{s.answer}”</Text>}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PlanForm({ initial, canCancel, onCancel, onSave }: { initial: Meeting | null; canCancel: boolean; onCancel: () => void; onSave: (m: Meeting) => void }) {
  const now = new Date();
  const init = initial ? new Date(initial.start) : null;
  const [place, setPlace] = useState<PlaceKind>(initial?.place ?? 'sea');
  const [placeName, setPlaceName] = useState(initial?.placeName ?? '');
  const [time, setTime] = useState(init ? init.getHours() * 60 + init.getMinutes() : 17 * 60);
  const [dur, setDur] = useState(initial?.durationMin ?? 60);
  const [weekly, setWeekly] = useState(initial?.weekly ?? true);
  const days = useMemo(() => Array.from({ length: DAY_COUNT }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)), []);
  // Varsayılan: önümüzdeki cumartesi (ya da eski randevunun haftanın günü)
  const [dayIdx, setDayIdx] = useState(() => {
    const want = init ? init.getDay() : 6;
    return Math.max(0, days.findIndex((d) => d.getDay() === want));
  });

  const at = new Date(days[dayIdx].getFullYear(), days[dayIdx].getMonth(), days[dayIdx].getDate(), Math.floor(time / 60), time % 60);
  const past = at.getTime() < Date.now();
  const step = (d: number) => setTime((t) => Math.min(23 * 60 + 30, Math.max(5 * 60, t + d)));

  return (
    <View style={{ marginTop: 18 }}>
      <Eyebrow style={styles.sec}>Nerede buluşalım?</Eyebrow>
      <View style={styles.chips}>
        {PLACES.map((p) => {
          const on = p.k === place;
          return (
            <Pressable key={p.k} onPress={() => setPlace(p.k)} style={[styles.place, on && styles.placeOn]}>
              <Text style={styles.placeEmoji}>{p.emoji}</Text>
              <Text style={[styles.placeText, on && { color: colors.bg }]}>{p.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextInput
        value={placeName}
        onChangeText={setPlaceName}
        placeholder="Yerin adı (isteğe bağlı), ör. Moda sahili"
        placeholderTextColor={colors.muted}
        maxLength={40}
        style={styles.input}
      />

      <Eyebrow style={styles.sec}>Hangi gün?</Eyebrow>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        {days.map((d, i) => {
          const on = i === dayIdx;
          return (
            <Pressable key={i} onPress={() => setDayIdx(i)} style={[styles.day, on && styles.dayOn]}>
              <Text style={[styles.dayName, on && { color: colors.nightMuted }]}>{i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : SHORT_DAYS[d.getDay()]}</Text>
              <Text style={[styles.dayNum, on && { color: colors.bg }]}>{d.getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Eyebrow style={styles.sec}>Saat ve süre</Eyebrow>
      <View style={styles.box}>
        <View style={styles.timeRow}>
          <Text style={[styles.boxLabel, { flex: 1 }]}>Saat</Text>
          <Pressable style={styles.stepBtn} onPress={() => step(-15)} hitSlop={6} accessibilityLabel="15 dakika erken">
            <Text style={styles.stepText}>−</Text>
          </Pressable>
          <Text style={styles.clock}>{fmtTime(at)}</Text>
          <Pressable style={styles.stepBtn} onPress={() => step(15)} hitSlop={6} accessibilityLabel="15 dakika geç">
            <Text style={styles.stepText}>+</Text>
          </Pressable>
        </View>
        <View style={[styles.chips, { marginTop: 12 }]}>
          {DURATIONS.map((m) => (
            <Pressable key={m} onPress={() => setDur(m)} style={[styles.dur, m === dur && styles.durOn]}>
              <Text style={[styles.durText, m === dur && { color: '#fff' }]}>{m < 60 ? `${m} dk` : fmtDur(m)}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.timeRow, { marginTop: 14 }]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.boxLabel}>Her hafta tekrarla</Text>
            <Text style={styles.small}>Her {WEEKDAYS[at.getDay()].toLocaleLowerCase('tr')} {fmtTime(at)}</Text>
          </View>
          <Switch
            value={weekly}
            onValueChange={setWeekly}
            trackColor={{ false: colors.faint, true: colors.olive }}
            thumbColor="#fff"
            {...(Platform.OS === 'web' ? ({ activeThumbColor: '#fff' } as object) : {})}
          />
        </View>
      </View>

      {past && <Text style={[styles.small, { color: colors.warm, marginTop: 10 }]}>Bu saat geçti, biraz ileri al.</Text>}
      <Pressable
        style={[styles.cta, past && { opacity: 0.4 }]}
        disabled={past}
        onPress={() =>
          onSave({
            id: initial?.id ?? String(Date.now()),
            start: at.toISOString(),
            weekly,
            place,
            placeName: placeName.trim() || undefined,
            durationMin: dur,
            createdAt: initial?.createdAt ?? new Date().toISOString(),
          })
        }
      >
        <Text style={styles.ctaText}>Randevuyu kaydet</Text>
      </Pressable>
      <Text style={[styles.small, { textAlign: 'center', marginTop: 10 }]}>
        Bir gün önce akşam 20:00'de ve tam vaktinde sana hatırlatırım.
      </Text>
      {canCancel && (
        <Pressable onPress={onCancel} style={{ alignItems: 'center', marginTop: 10 }} hitSlop={8}>
          <Text style={styles.back}>Vazgeç</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { fontSize: 15, fontWeight: '600', color: colors.ink2 },
  em: { fontFamily: serif.italic, color: colors.accent },
  lead: { fontSize: 15, lineHeight: 22, color: colors.ink2, marginTop: 10 },
  small: { fontSize: 12.5, color: colors.muted, lineHeight: 18 },
  sec: { marginLeft: 4, marginTop: 18, marginBottom: 8 },
  next: { backgroundColor: colors.ink, borderRadius: 26, padding: 20, marginTop: 20, overflow: 'hidden' },
  nextMark: { position: 'absolute', right: -50, top: -40, opacity: 0.4 },
  nextWhen: { fontFamily: serif.medium, fontSize: 27, color: colors.bg, marginTop: 8 },
  nextWhere: { fontSize: 14.5, color: colors.nightText, marginTop: 4 },
  nextCta: { backgroundColor: colors.accent, borderRadius: 22, paddingVertical: 13, alignItems: 'center', marginTop: 16 },
  nextCtaText: { color: '#fff', fontSize: 15.5, fontWeight: '700' },
  nextRow: { flexDirection: 'row', gap: 22, marginTop: 16 },
  nextLink: { color: colors.nightMuted, fontSize: 13.5, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: 18, paddingVertical: 10, paddingHorizontal: 13 },
  placeOn: { backgroundColor: colors.ink },
  placeEmoji: { fontSize: 16 },
  placeText: { fontSize: 14, fontWeight: '600', color: colors.ink },
  input: {
    backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: colors.ink,
    marginTop: 10, borderWidth: 1, borderColor: colors.faint,
  },
  day: { width: 54, height: 64, borderRadius: 20, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', gap: 2 },
  dayOn: { backgroundColor: colors.ink },
  dayName: { fontSize: 11, color: colors.muted, fontWeight: '500' },
  dayNum: { fontSize: 17, color: colors.ink, fontWeight: '600' },
  box: { backgroundColor: colors.card, borderRadius: 22, padding: 16 },
  boxLabel: { fontSize: 15, fontWeight: '500', color: colors.ink },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18, color: colors.ink2, fontWeight: '600', marginTop: -1 },
  clock: { fontFamily: serif.medium, fontSize: 20, color: colors.ink, minWidth: 58, textAlign: 'center', fontVariant: ['tabular-nums'] },
  dur: { borderRadius: 16, paddingVertical: 8, paddingHorizontal: 14, backgroundColor: colors.faint },
  durOn: { backgroundColor: colors.accent },
  durText: { fontSize: 13.5, fontWeight: '600', color: colors.ink2 },
  cta: { backgroundColor: colors.ink, borderRadius: 26, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  ctaText: { color: colors.bg, fontSize: 16, fontWeight: '700' },
  ghost: { paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  ghostText: { color: colors.ink2, fontSize: 13.5, fontWeight: '600', textAlign: 'center', textDecorationLine: 'underline' },
  session: { backgroundColor: colors.card, borderRadius: 20, padding: 14, marginTop: 10 },
  sessionTop: { fontSize: 12.5, color: colors.muted, fontWeight: '600' },
  sessionQ: { fontSize: 14.5, color: colors.ink2, marginTop: 6 },
  sessionA: { fontFamily: serif.italic, fontSize: 17, lineHeight: 23, color: colors.ink, marginTop: 4 },
});
