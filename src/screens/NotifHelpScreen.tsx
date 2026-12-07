import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font } from '../theme';
import { ensurePermission, getStatus, NotifStatus, requestExact, sendTest } from '../notifications';

/** Bildirimler gelmiyorsa: izinler, Android pil ayarları ve deneme bildirimi */
export default function NotifHelpScreen({ onBack, onChanged }: { onBack: () => void; onChanged: () => void }) {
  const insets = useSafeAreaInsets();
  const [st, setSt] = useState<NotifStatus | null>(null);
  const [testMsg, setTestMsg] = useState('');

  const refresh = useCallback(() => {
    getStatus().then(setSt);
    onChanged();
  }, [onChanged]);

  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, []);

  const test = async () => {
    const ok = await sendTest(15);
    setTestMsg(
      ok
        ? '15 saniye içinde bir deneme bildirimi gelecek. Şimdi ekranı kilitle ya da uygulamadan çık ve bekle.'
        : 'Bildirim izni kapalı. Önce yukarıdan izin ver.',
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: insets.top + 10, paddingBottom: 40 }}>
        <Pressable onPress={onBack} hitSlop={12}>
          <Text style={styles.link}>‹ Geri</Text>
        </Pressable>
        <Text style={[font.h1, { marginTop: 14 }]}>Bildirim ayarları</Text>
        <Text style={[font.body, styles.lead]}>
          Hatırlatmaların tam vaktinde gelmesi için üç şeyin açık olması gerekiyor. Bir kere ayarlaman yeterli.
        </Text>

        <Row
          title="Bildirim izni"
          ok={st?.allowed}
          action={st && !st.allowed ? 'İzin ver' : undefined}
          onAction={async () => {
            const granted = await ensurePermission();
            if (!granted) Linking.openSettings();
            refresh();
          }}
        />
        <Row
          title="Tam zamanlı hatırlatma"
          ok={st?.exact}
          action={st && !st.exact ? 'Aç' : undefined}
          onAction={async () => {
            await requestExact();
            refresh();
          }}
        />

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Android telefonlarda</Text>
          <Text style={styles.p}>
            Birçok Android telefon pil tasarrufu için kapalı uygulamaların hatırlatmalarını engelleyebiliyor. Aşağıdaki düğmeyle İz'in ayarlarını aç ve şunları yap:
          </Text>
          <Step n={1} text="Otomatik başlatma: Açık (telefonunda bu ayar varsa)" />
          <Step n={2} text="Pil tasarrufu: Kısıtlama yok" />
          <Step n={3} text="Bildirimler: Bildirimlere izin ver, kilit ekranında göster" />
          <Text style={[styles.p, { marginTop: 8 }]}>
            İpucu: Son uygulamalar ekranında İz'i aşağı çekip kilitlersen telefon onu kapatmaz.
          </Text>
          <Pressable style={styles.btn} onPress={() => Linking.openSettings()}>
            <Text style={styles.btnText}>Uygulama ayarlarını aç</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dene</Text>
          <Text style={styles.p}>Ayarları yaptıktan sonra bir deneme bildirimi gönder. Gelirse her şey yolunda demektir.</Text>
          <Pressable style={[styles.btn, { backgroundColor: colors.accent }]} onPress={test}>
            <Text style={[styles.btnText, { color: '#fff' }]}>15 saniye sonra deneme bildirimi</Text>
          </Pressable>
          {!!testMsg && <Text style={[styles.p, { marginTop: 10, color: colors.accent }]}>{testMsg}</Text>}
        </View>
      </ScrollView>
    </View>
  );
}

function Row({ title, ok, action, onAction }: { title: string; ok?: boolean; action?: string; onAction: () => void }) {
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { backgroundColor: ok === undefined ? colors.faint : ok ? colors.accent : colors.warm }]} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={font.small}>{ok === undefined ? 'Kontrol ediliyor' : ok ? 'Açık' : 'Kapalı'}</Text>
      </View>
      {action && (
        <Pressable style={styles.smallBtn} onPress={onAction}>
          <Text style={styles.smallBtnText}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 8, alignItems: 'center' }}>
      <View style={styles.num}><Text style={styles.numText}>{n}</Text></View>
      <Text style={[styles.p, { flex: 1, marginTop: 0, color: colors.ink }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  lead: { color: colors.muted, marginTop: 10, marginBottom: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  rowTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  smallBtn: { backgroundColor: colors.accent, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  smallBtnText: { color: '#fff', fontWeight: '700' },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, marginTop: 14 },
  cardTitle: { fontSize: 17, fontWeight: '700', color: colors.ink },
  p: { fontSize: 14, lineHeight: 21, color: colors.muted, marginTop: 6 },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  numText: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  btn: { marginTop: 14, backgroundColor: colors.accentSoft, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: colors.accent, fontWeight: '700', fontSize: 15 },
});
