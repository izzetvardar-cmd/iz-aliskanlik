import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import TabBar, { Tab, TAB_SPACE } from '../components/TabBar';
import { Habit } from '../types';
import { colors, font, serif } from '../theme';
import { planSummary } from '../plan';
import { checkUpdate, UpdateInfo } from '../update';
import { fmtDay, fmtTime, Meeting, MeetSession, nextMeeting, phase, placeInfo, placeLabel } from '../meet';
import { currentSlot, MoodDay, MoodSettings, moodInfo, Slot } from '../mood';
import { doneOnDay, isDoneNow, PERIOD_WORD, SHORT_DAYS, strength, streak, UNIT_WORD } from '../period';

interface Props {
  habits: Habit[];
  calm: boolean;
  initials: string;
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
  onNew: () => void;
  onNav: (t: Tab) => void;
  notifOk?: boolean;
  onNotifHelp: () => void;
  moodSettings: MoodSettings;
  moodToday?: MoodDay;
  onMood: (slot: Slot) => void;
  meeting: Meeting | null;
  meetLog: MeetSession[];
  onMeet: () => void;
  onMoment: () => void;
}

function greeting(d: Date): string {
  const h = d.getHours();
  if (h < 5) return 'İyi geceler';
  if (h < 12) return 'Günaydın';
  if (h < 18) return 'İyi günler';
  return 'İyi akşamlar';
}

export default function HomeScreen({ habits, calm, initials, onOpen, onToggle, onNew, onNav, notifOk, onNotifHelp, moodSettings, moodToday, onMood, meeting, meetLog, onMeet, onMoment }: Props) {
  const insets = useSafeAreaInsets();
  const today = new Date();
  const dateStr = today.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    checkUpdate().then(setUpdate);
  }, []);

  const waiting = habits.filter((h) => !isDoneNow(h));
  const focusWhy = (waiting[0] ?? habits[0])?.why;
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i);
    return { d, n: doneOnDay(habits, d) };
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 14, paddingBottom: TAB_SPACE + insets.bottom }}>
        <View style={styles.topRow}>
          <Eyebrow>{dateStr}</Eyebrow>
          <Pressable style={styles.avatar} onPress={() => onNav('me')} hitSlop={6}>
            <Text style={styles.avatarText}>{initials}</Text>
          </Pressable>
        </View>
        <Text style={[font.h1, { marginTop: 10 }]}>
          {greeting(today)},{'\n'}
          {habits.length === 0 ? (
            <Text style={styles.em}>ilk izini bırakalım.</Text>
          ) : waiting.length === 0 ? (
            <>
              <Text style={styles.em}>bugünkü izlerin</Text> tamam.
            </>
          ) : (
            <>
              <Text style={styles.em}>{waiting.length === 1 ? 'bir iz' : `${waiting.length} iz`}</Text> seni bekliyor.
            </>
          )}
        </Text>

        <View style={styles.week}>
          {week.map(({ d, n }, i) => {
            const on = i === 6;
            return (
              <View key={i} style={[styles.day, on && styles.dayOn]}>
                <Text style={[styles.dayName, on && { color: colors.nightMuted }]}>{SHORT_DAYS[d.getDay()]}</Text>
                <Text style={[styles.dayNum, on && { color: colors.bg }]}>{d.getDate()}</Text>
                <View style={[styles.pip, { backgroundColor: n > 0 ? colors.accent : 'transparent' }]} />
              </View>
            );
          })}
        </View>

        {update && (
          <Pressable style={styles.update} onPress={() => Linking.openURL(update.url)}>
            <Text style={styles.updateTitle}>Yeni sürüm var ({update.version})</Text>
            <Text style={styles.updateText}>
              Güncellemek için dokun. İnen iz.apk dosyasını açıp Güncelle de. Alışkanlıkların silinmez.
            </Text>
          </Pressable>
        )}
        {Platform.OS !== 'web' && notifOk === false && habits.length > 0 && (
          <Pressable style={styles.alert} onPress={onNotifHelp}>
            <Text style={styles.alertTitle}>Hatırlatmalar sana ulaşmayabilir</Text>
            <Text style={styles.alertText}>Bildirim izinleri eksik. Düzeltmek için dokun, bir dakika sürer.</Text>
          </Pressable>
        )}
        {Platform.OS === 'web' && (
          <View style={styles.alert}>
            <Text style={styles.alertText}>
              Bu, uygulamanın tarayıcıda açılan deneme sürümü. Hatırlatıcı bildirimler yalnızca telefona kurulan uygulamada çalışır.
            </Text>
          </View>
        )}

        {moodSettings.on && <MoodCard settings={moodSettings} day={moodToday} onMood={onMood} />}

        <MeetCard meeting={meeting} log={meetLog} onMeet={onMeet} onMoment={onMoment} />

        {!!focusWhy && (
          <View style={styles.why}>
            <View style={styles.whyMark} pointerEvents="none">
              <RingMark progress={1} width={180} rings={12} seed={3} color={colors.accentSoft} strokeWidth={1.3} />
            </View>
            <Eyebrow style={{ color: colors.nightMuted }}>Bugünün nedeni</Eyebrow>
            <Text style={styles.whyText}>“{focusWhy}”</Text>
          </View>
        )}

        {habits.map((h) => {
          const done = isDoneNow(h);
          const s = streak(h);
          const sub = calm
            ? done
              ? `${PERIOD_WORD[h.frequency]} tamam`
              : planSummary(h)
            : `${planSummary(h)} · ${s > 0 ? `${s} ${UNIT_WORD[h.frequency]} seri` : 'yeni iz'}`;
          return (
            <Pressable key={h.id} style={styles.card} onPress={() => onOpen(h.id)}>
              <RingMark progress={strength(h)} width={58} rings={11} seed={h.id} strokeWidth={1.2} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={2}>{h.name}</Text>
                <Text style={styles.sub}>{sub}</Text>
              </View>
              <Pressable
                onPress={() => onToggle(h.id)}
                hitSlop={10}
                style={[styles.check, done && styles.checkOn]}
                accessibilityLabel={done ? 'Tamamlandı, geri al' : 'Tamamladım'}
              >
                {done && (
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <Path d="M5 12.5l4.5 4.5L19 7" />
                  </Svg>
                )}
              </Pressable>
            </Pressable>
          );
        })}

        {habits.length === 0 && (
          <Pressable style={styles.empty} onPress={onNew}>
            <RingMark progress={0} width={90} rings={9} seed={5} />
            <Text style={[font.body, { textAlign: 'center', marginTop: 12 }]}>
              Henüz bir alışkanlığın yok. İlk halkayı eklemek için dokun.
            </Text>
          </Pressable>
        )}
      </ScrollView>

      <TabBar active="home" onNav={onNav} onNew={onNew} />
    </View>
  );
}

/** Sorulmamış ruh hali sorusu için davet, cevaplandıysa küçük bir iz */
function MoodCard({ settings, day, onMood }: { settings: MoodSettings; day?: MoodDay; onMood: (s: Slot) => void }) {
  const slot = currentSlot(settings);
  if (!slot) return null;
  const ans = day?.[slot];
  if (!ans) {
    return (
      <Pressable style={styles.mood} onPress={() => onMood(slot)}>
        <RingMark progress={0.5} width={40} rings={7} seed={41} color={colors.olive} strokeWidth={1.3} />
        <View style={{ flex: 1 }}>
          <Text style={styles.moodTitle}>{slot === 'morning' ? 'Bugün nasılsın?' : 'Günün nasıl geçti?'}</Text>
          <Text style={styles.moodSub}>{slot === 'morning' ? 'Tek dokunuşla söyle' : 'Söyle, günün özetini birlikte görelim'}</Text>
        </View>
        <Text style={styles.moodChev}>›</Text>
      </Pressable>
    );
  }
  const m = moodInfo(ans);
  return (
    <Pressable style={[styles.mood, { backgroundColor: m.soft }]} onPress={() => onMood(slot)}>
      <RingMark progress={ans / 4} width={40} rings={7} seed={ans * 7} color={m.color} strokeWidth={1.3} />
      <View style={{ flex: 1 }}>
        <Text style={styles.moodTitle}>
          {slot === 'morning' ? 'Bu sabah' : 'Bu akşam'} <Text style={{ color: m.color }}>{m.label.toLocaleLowerCase('tr')}</Text>
        </Text>
        <Text style={styles.moodSub}>{slot === 'evening' ? (day?.note ? 'Notun kayıtlı · özete dön' : 'Özete dön, istersen not ekle') : 'Değiştirmek için dokun'}</Text>
      </View>
      <Text style={styles.moodChev}>›</Text>
    </Pressable>
  );
}

/** Kendinle randevu: sıradaki buluşma, vakti geldiyse davet, yoksa nazik bir öneri */
function MeetCard({ meeting, log, onMeet, onMoment }: { meeting: Meeting | null; log: MeetSession[]; onMeet: () => void; onMoment: () => void }) {
  const next = nextMeeting(meeting, log);
  if (!meeting || !next) {
    return (
      <Pressable style={styles.mood} onPress={onMeet}>
        <View style={styles.meetIc}>
          <Text style={{ fontSize: 19 }}>🌊</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.moodTitle}>Kendinle bir randevu?</Text>
          <Text style={styles.moodSub}>Arkadaşına ayırdığın bir saati kendine de ayır</Text>
        </View>
        <Text style={styles.moodChev}>›</Text>
      </Pressable>
    );
  }
  const ph = phase(next, meeting.durationMin);
  const p = placeInfo(meeting.place);
  if (ph !== 'later') {
    return (
      <Pressable style={[styles.mood, { backgroundColor: colors.olive }]} onPress={onMoment}>
        <View style={[styles.meetIc, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
          <Text style={{ fontSize: 19 }}>{p.emoji}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.moodTitle, { color: '#fff' }]}>{ph === 'now' ? 'Kendinle randevun şimdi' : `Birazdan kendinle buluşuyorsun · ${fmtTime(next)}`}</Text>
          <Text style={[styles.moodSub, { color: '#EEF1E4' }]}>{placeLabel(meeting)} seni bekliyor. Vardıysan dokun.</Text>
        </View>
        <Text style={[styles.moodChev, { color: '#fff' }]}>›</Text>
      </Pressable>
    );
  }
  return (
    <Pressable style={styles.mood} onPress={onMeet}>
      <View style={styles.meetIc}>
        <Text style={{ fontSize: 19 }}>{p.emoji}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.moodTitle}>Kendinle randevun</Text>
        <Text style={styles.moodSub}>
          {fmtDay(next)} {fmtTime(next)} · {placeLabel(meeting)}
        </Text>
      </View>
      <Text style={styles.moodChev}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  meetIc: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.oliveSoft, alignItems: 'center', justifyContent: 'center' },
  mood: { backgroundColor: colors.card, borderRadius: 22, padding: 14, marginBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 13 },
  moodTitle: { fontSize: 15.5, fontWeight: '600', color: colors.ink },
  moodSub: { fontSize: 12.5, color: colors.ink2, marginTop: 2 },
  moodChev: { fontSize: 20, color: colors.muted },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 13, fontWeight: '700', color: colors.ink2 },
  em: { fontFamily: serif.italic, color: colors.accent },
  week: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginBottom: 18 },
  day: { width: 44, height: 66, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 3 },
  dayOn: { backgroundColor: colors.ink },
  dayName: { fontSize: 11, color: colors.muted, fontWeight: '500' },
  dayNum: { fontSize: 16, color: colors.ink, fontWeight: '600' },
  pip: { width: 5, height: 5, borderRadius: 3 },
  update: { backgroundColor: colors.accent, borderRadius: 22, padding: 16, marginBottom: 14 },
  updateTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  updateText: { color: '#FFF1EA', fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  alert: { backgroundColor: colors.accentTint, borderRadius: 20, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.accentSoft },
  alertTitle: { fontSize: 15, fontWeight: '700', color: colors.warm },
  alertText: { fontSize: 13, lineHeight: 19, color: colors.warm, marginTop: 2 },
  why: { backgroundColor: colors.ink, borderRadius: 26, paddingVertical: 18, paddingHorizontal: 20, marginBottom: 14, overflow: 'hidden' },
  whyMark: { position: 'absolute', right: -50, top: -40, opacity: 0.35 },
  whyText: { fontFamily: serif.italic, fontSize: 21, lineHeight: 28, color: colors.bg, marginTop: 8 },
  card: {
    backgroundColor: colors.card, borderRadius: 26, padding: 14, marginBottom: 12,
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  name: { fontSize: 16, fontWeight: '600', color: colors.ink, marginBottom: 3 },
  sub: { fontSize: 12.5, color: colors.ink2 },
  check: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  empty: { backgroundColor: colors.card, borderRadius: 26, padding: 24, alignItems: 'center' },
});
