import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { check, fmt, hide, License, OWNER, parse, saveStored, verifyGoogleToken, VERIFY_URL } from '../license';

const GREEN = colors.accentSoft;

/** Lisans kilidi: kod + (lisans bir Google hesabına bağlıysa) o hesapla bir kez giriş */
export default function LicenseScreen({
  initial,
  initialMsg,
  onUnlocked,
}: {
  initial?: License;
  initialMsg?: string;
  onUnlocked: (lic: License) => void;
}) {
  const insets = useSafeAreaInsets();
  const [lic, setLic] = useState<License | undefined>(initial);
  const [code, setCode] = useState('');
  const [err, setErr] = useState(initialMsg ?? '');
  const [busy, setBusy] = useState(false);

  // Siteden dönüş: iz://lisans?tok=<Google kimlik belgesi>
  useEffect(() => {
    if (!lic) return;
    const handle = async (url: string | null | undefined) => {
      if (!url || !/^iz:\/\/lisans/i.test(url)) return;
      const m = /[?&#]tok=([^&#]+)/.exec(url);
      if (!m) return;
      setBusy(true);
      setErr('');
      const r = await verifyGoogleToken(decodeURIComponent(m[1]));
      setBusy(false);
      if (!r.ok) return setErr(r.msg);
      if (r.email !== lic.eposta)
        return setErr(`Giriş yaptığın hesap (${r.email}) bu lisansın hesabı değil. ${hide(lic.eposta)} ile gir.`);
      await saveStored({ kod: lic.kod, onay: r.email });
      onUnlocked(lic);
    };
    Linking.getInitialURL().then(handle).catch(() => {});
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, [lic]);

  const submit = async () => {
    const r = parse(code);
    if (!r.ok) return setErr(r.msg);
    const c = check(r.lic);
    if (!c.ok) return setErr(c.msg);
    setErr('');
    if (!r.lic.eposta) {
      await saveStored({ kod: r.lic.kod });
      return onUnlocked(r.lic);
    }
    await saveStored({ kod: r.lic.kod });
    setLic(r.lic);
  };

  const google = () => {
    if (!lic) return;
    setErr('');
    Linking.openURL(`${VERIFY_URL}?e=${encodeURIComponent(lic.eposta)}`).catch(() =>
      setErr('Tarayıcı açılamadı. İnternet bağlantını kontrol et.'),
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.night }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, padding: 22, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        {!lic ? (
          <>
            <Text style={s.h1}>İz</Text>
            <Text style={s.p}>
              İz, eğitim katılımcılarına özel. Sana gönderilen <Text style={s.b}>lisans kodunu</Text> aşağıya yapıştır. Bir kez girmen yeter.
            </Text>
            <TextInput
              style={s.input}
              value={code}
              onChangeText={setCode}
              placeholder="ISG-…"
              placeholderTextColor={colors.nightMuted}
              autoCapitalize="none"
              autoCorrect={false}
              multiline
            />
            <Text style={s.err}>{err}</Text>
            <Pressable style={s.btn} onPress={submit}>
              <Text style={s.btnText}>Devam</Text>
            </Pressable>
            <View style={{ flex: 1, minHeight: 24 }} />
            <Text style={s.small}>
              Alışkanlıkların bu telefonda duruyor; lisans ekranı onlara dokunmaz. Kod sende yoksa {OWNER} ile iletişime geç.
            </Text>
          </>
        ) : (
          <>
            <Text style={s.h1}>
              Bir adım <Text style={{ color: GREEN }}>kaldı</Text>
            </Text>
            <View style={s.box}>
              <Text style={s.boxText}>
                Lisans sahibi: <Text style={s.b}>{lic.ad}</Text>
                {'\n'}Geçerlilik: {fmt(lic.bit)} tarihine kadar
              </Text>
            </View>
            <Text style={s.p}>
              Bu lisans <Text style={s.b}>{hide(lic.eposta)}</Text> Google hesabına ait. Aşağıdaki düğmeye dokun, açılan sayfada o hesapla giriş yap, sonra
              <Text style={s.b}> "İz'e dön"</Text> de. Google'dan sadece e-posta adresin alınır.
            </Text>
            {busy ? (
              <ActivityIndicator color={GREEN} style={{ marginVertical: 18 }} />
            ) : (
              <Pressable style={s.btn} onPress={google}>
                <Text style={s.btnText}>Google ile doğrula</Text>
              </Pressable>
            )}
            <Text style={s.err}>{err}</Text>
            <Pressable
              style={[s.btn, s.ghost]}
              onPress={() => {
                setLic(undefined);
                setErr('');
                setCode('');
              }}
            >
              <Text style={[s.btnText, { color: colors.bg }]}>Başka kod gir</Text>
            </Pressable>
            <View style={{ flex: 1, minHeight: 24 }} />
            <Text style={s.small}>İnternet yalnızca bu ilk doğrulamada gerekir. Sonra İz internetsiz de açılır.</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  h1: { fontSize: 32, fontFamily: 'Fraunces-Medium', color: colors.bg, marginBottom: 12 },
  p: { fontSize: 15.5, lineHeight: 23, color: colors.nightText, marginBottom: 14 },
  b: { fontWeight: '700', color: '#FFFFFF' },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.nightLine,
    backgroundColor: '#22162A',
    borderRadius: 16,
    padding: 12,
    color: colors.bg,
    fontSize: 13,
    fontFamily: Platform.OS === 'android' ? 'monospace' : undefined,
    textAlignVertical: 'top',
  },
  err: { color: '#FF8A80', fontSize: 14, minHeight: 20, marginTop: 8 },
  btn: { backgroundColor: colors.accent, borderRadius: 26, paddingVertical: 15, alignItems: 'center', marginTop: 10 },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.nightLine },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  small: { fontSize: 12.5, color: colors.nightMuted, lineHeight: 18 },
  box: { borderLeftWidth: 2, borderLeftColor: colors.accent, paddingLeft: 12, paddingVertical: 4, marginBottom: 14 },
  boxText: { color: colors.nightText, fontSize: 14, lineHeight: 21 },
});
