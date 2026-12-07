import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PathVisual from '../components/PathVisual';
import { Habit } from '../types';
import { colors, font } from '../theme';
import { planSummary } from '../plan';
import { checkUpdate, UpdateInfo } from '../update';
import { isDoneNow, PERIOD_WORD, strength, streak, UNIT_WORD } from '../period';

interface Props {
  habits: Habit[];
  onOpen: (id: string) => void;
  onToggle: (id: string) => void;
  onNew: () => void;
  onReplayIntro: () => void;
  notifOk?: boolean;
  onNotifHelp: () => void;
}

const QUOTES = [
  'Beyin, verdiğin kararların ve tekrarladığın şeylerin toplamıdır.',
  'Tekrar yolu açar, odak onu kalıcı kılar.',
  'Neyi alışkanlık haline getireceğini sen seçersin.',
  'Angaryayı devret, düşünmeyi kendinde tut.',
];

export default function HomeScreen({ habits, onOpen, onToggle, onNew, onReplayIntro, notifOk, onNotifHelp }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const today = new Date();
  const dateStr = today.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
  const quote = QUOTES[today.getDate() % QUOTES.length];
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    checkUpdate().then(setUpdate);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, paddingBottom: 120 }}>
        <Text style={styles.date}>{dateStr}</Text>
        <Text style={styles.logo}>İz</Text>
        <Text style={styles.quote}>{quote}</Text>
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
          <View style={styles.webNote}>
            <Text style={styles.webNoteText}>
              Bu, uygulamanın tarayıcıda açılan deneme sürümü. Hatırlatıcı bildirimler yalnızca telefona kurulan uygulamada çalışır.
            </Text>
          </View>
        )}

        {habits.map((h) => {
          const done = isDoneNow(h);
          const s = streak(h);
          return (
            <Pressable key={h.id} style={styles.card} onPress={() => onOpen(h.id)}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.name}>{h.name}</Text>
                  <Text style={font.small}>
                    {planSummary(h)} · {s > 0 ? `${s} ${UNIT_WORD[h.frequency]} seri` : 'yeni yol'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => onToggle(h.id)}
                  hitSlop={8}
                  style={[styles.check, done && styles.checkOn]}
                  accessibilityLabel={done ? 'Tamamlandı, geri al' : 'Tamamladım'}
                >
                  <Text style={[styles.checkText, done && { color: '#fff' }]}>{done ? '✓' : ''}</Text>
                </Pressable>
              </View>
              <PathVisual progress={strength(h)} width={width - 72} height={64} />
              <Text style={styles.why} numberOfLines={2}>“{h.why}”</Text>
              <Text style={[styles.status, done && { color: colors.accent }]}>
                {done ? `${PERIOD_WORD[h.frequency]} tamam. Yolun biraz daha güçlendi.` : `${PERIOD_WORD[h.frequency]} henüz değil. Dokunduğunda işaretle.`}
              </Text>
            </Pressable>
          );
        })}

        {habits.length === 0 && (
          <View style={styles.empty}>
            <Text style={font.body}>Henüz bir alışkanlığın yok. İlk izini bırakmaya ne dersin?</Text>
          </View>
        )}

        <Pressable onPress={onReplayIntro} style={{ marginTop: 18, alignSelf: 'center' }}>
          <Text style={styles.link}>Nasıl çalışır? Anlatımı yeniden izle</Text>
        </Pressable>
        {Platform.OS !== 'web' && (
          <Pressable onPress={onNotifHelp} style={{ marginTop: 14, alignSelf: 'center' }}>
            <Text style={styles.link}>Bildirimler gelmiyor mu? Ayarlar ve deneme</Text>
          </Pressable>
        )}
      </ScrollView>

      <Pressable onPress={onNew} style={[styles.fab, { bottom: insets.bottom + 20 }]}>
        <Text style={styles.fabText}>+  Yeni alışkanlık</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  update: { backgroundColor: colors.accent, borderRadius: 14, padding: 14, marginTop: 14 },
  updateTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  updateText: { color: '#E8F3EF', fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  date: { ...font.small, textTransform: 'capitalize' },
  logo: { fontSize: 40, fontWeight: '800', color: colors.ink, letterSpacing: -1, marginTop: 2 },
  quote: { ...font.body, color: colors.muted, fontStyle: 'italic', marginTop: 6, marginBottom: 22 },
  card: {
    backgroundColor: colors.card, borderRadius: 20, padding: 16, marginBottom: 14,
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  name: { fontSize: 18, fontWeight: '700', color: colors.ink, marginBottom: 2 },
  check: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.accent,
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent },
  checkText: { fontSize: 22, fontWeight: '700', color: colors.accent },
  why: { ...font.body, fontSize: 15, color: colors.ink, opacity: 0.8, marginTop: 4 },
  status: { ...font.small, marginTop: 8 },
  alert: { backgroundColor: '#FBEDE7', borderRadius: 16, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: '#F0C9BA' },
  alertTitle: { fontSize: 15, fontWeight: '700', color: '#8A4530' },
  alertText: { fontSize: 13, lineHeight: 19, color: '#8A4530', marginTop: 3 },
  webNote: { backgroundColor: '#FBEDE7', borderRadius: 14, padding: 12, marginBottom: 16 },
  webNoteText: { fontSize: 13, lineHeight: 19, color: '#8A4530' },
  empty: { backgroundColor: colors.card, borderRadius: 20, padding: 20 },
  link: { color: colors.accent, fontSize: 14, fontWeight: '600' },
  fab: {
    position: 'absolute', alignSelf: 'center', backgroundColor: colors.ink, paddingHorizontal: 26, paddingVertical: 16,
    borderRadius: 30, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
