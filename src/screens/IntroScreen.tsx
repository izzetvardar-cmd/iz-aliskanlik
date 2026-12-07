import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Speech from 'expo-speech';
import { INTRO_CLIPS, INTRO_DURATIONS } from '../introAudio';
import RingMark from '../components/RingMark';
import { colors, serif } from '../theme';

interface Slide {
  kicker: string;
  title: string;
  body: string;
  visual?: 'grow' | 'split' | 'dots' | 'full';
  /** Sesli anlatım: kullanıcının kendi sunum metninden */
  voice: string;
}

/** Nöroplastisite sunumundan kısa, video tadında bir anlatım. */
const SLIDES: Slide[] = [
  {
    kicker: 'Dönüşüm',
    title: 'Beyin, tekrarladıklarının toplamıdır.',
    body: 'Dönüşüm bazen davranışta, bazen alışkanlıkta görülür. Ama hep aynı yerde başlar: beynin kendisinde.',
    visual: 'dots',
    voice: 'Dönüşüm bazen davranışta görülür, bazen alışkanlıkta, bazen de henüz fark edemediğimiz bir yerde: beynin kendisinde. İlk çağlardaki insanların bir ömür boyunca ulaşacağı bilgiye, biz bugün tek bir günde maruz kalabiliyoruz. Giydiğimiz kıyafetten alacağımız telefona kadar binlerce karar vermek zorundayız. Bu da denge ve öngörü üzerine kurulu biyolojik sistemimize ağır geliyor.',
  },
  {
    kicker: 'Nöroplastisite',
    title: 'Sık kullanılan yollar güçlenir.',
    body: 'Beyin istatistik tutar. İyi ya da kötü fark etmez, ne tekrar edilirse onu kalıcı hale getirir. Az kullanılan yollar zayıflar. Beynin kendi kodunu yeniden yazabilmesi budur.',
    visual: 'grow',
    voice: 'Değişime ayak uydurmak için beynimizi kullanırız. Peki nasıl? Beyin istatistik tutar. Bir davranış ya da düşünce; doğru ya da yanlış, iyi ya da kötü fark etmeksizin, ne tekrar ediliyorsa beyin onu kalıcı hale getirir. Sık kullanılan yollar güçlenir ve o yoldan gitmeye daha meyilli oluruz. Az kullanılan yollar ise zayıflar. Buna nöroplastisite denir: beynin kendi kodunu yeniden yazabilme becerisi.',
  },
  {
    kicker: 'Formül',
    title: 'Tekrar + Odak = İçselleştirme',
    body: 'Tekrar edilen örüntü güçlenir. Üstüne dikkatini koyduğunda ise sinir sisteminde kalıcı, silinmesi zor ağlar oluşur.',
    visual: 'full',
    voice: 'Tekrar edilen örüntüler güçlenir, otomatikleşir ve alışkanlık haline gelir. Tekrarın yanında aynı derecede kritik ikinci bir faktör daha var: odak. Güçlenen örüntünün üzerine dikkatimizi de koyduğumuzda, sinir sistemimizde kalıcı ve yok etmesi zor ağlar oluştururuz. Yani içselleştiririz.',
  },
  {
    kicker: 'Kolay dopamin',
    title: '10 saniyelik ödül, 2 saatlik odağı yeniyor.',
    body: 'Beyin enerji tasarrufu yapar ve kolay olanı seçer. Kısa videolar her kaydırmada ödül verir; film, kitap ve hobiler sabır ister. Sonuç: odak süremiz kısalıyor.',
    visual: 'split',
    voice: 'Yorgunsun ve rahatlamak istiyorsun. İki saatlik bir film yerine iki saat sosyal medyada vakit geçirmek daha kolay geliyor. Çünkü film iki saat boyunca dikkat ister. On saniyelik videolarda ise beğendiğin her içerikte beyin dopamin salgılar. Beyin enerji verimliliğini ön plana çıkarır ve kolay olanı seçer. Sonuç: odak süremiz kısalıyor. Odak zarar görürse sorgulama, eleştiri, analiz ve hayal kurma da zarar görür.',
  },
  {
    kicker: 'Seçim senin',
    title: 'Neyi alışkanlık yapacağını sen seçersin.',
    body: 'Angaryayı teknolojiye devret, düşünmeyi, sorgulamayı ve hayal kurmayı kendinde tut. Küçük tekrarlarla beynine yeni bir iz bırakmaya hazır mısın?',
    visual: 'grow',
    voice: 'Bir çalışmada, yapay zekâyla ödev yazan öğrencilerin beyin aktivasyonu en düşük çıktı; zamanla ne yazdıklarını bile hatırlamaz oldular. Ama kullanım böyle olmak zorunda değil. Angaryayı teknolojiye devredip eleştirel düşünmeyi, sorgulamayı, yaratıcılığı ve hayal kurmayı kendimizde tutabiliriz. Dönüşüm kaçınılmaz, ama nereye gideceğini biz seçebiliriz. Çünkü beyin, verdiğimiz kararların ve tekrarladığımız şeylerin toplamıdır.',
  },
];

const READ_MS = 9000;
/** Türkçe konuşma için kabaca süre tahmini (karakter başına ~70 ms) */
const speakMs = (t: string) => Math.max(READ_MS, t.length * 70);
const sentences = (t: string) => t.match(/[^.!?:]+[.!?:]?/g)?.map((x) => x.trim()).filter(Boolean) ?? [t];

type Mode = 'start' | 'sound' | 'mute';

export default function IntroScreen({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [mode, setMode] = useState<Mode>('start');
  const [index, setIndex] = useState(0);
  const [grow, setGrow] = useState(0);
  const bar = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const token = useRef(0);
  const isLast = index === SLIDES.length - 1;
  const slide = SLIDES[index];

  // Tarayıcıda: hazır ses kayıtları (<audio>), telefonda: cihazın Türkçe sesi
  const audio = useRef<any>(null);
  const audioIndex = useRef(-1);
  const playClip = (i: number) => {
    if (!INTRO_CLIPS) return;
    const A = (globalThis as any).Audio;
    if (!A) return;
    if (!audio.current) audio.current = new A();
    const a = audio.current;
    if (audioIndex.current !== i) {
      a.src = INTRO_CLIPS[i];
      audioIndex.current = i;
    }
    const pr = a.play();
    if (pr && pr.catch) pr.catch(() => {});
  };
  const stopAll = () => {
    Speech.stop();
    if (audio.current) audio.current.pause();
  };

  const finish = () => {
    stopAll();
    onDone();
  };

  const startSound = () => {
    // Kullanıcının dokunuşu içinde başlatılmalı (iPhone kuralı)
    playClip(index);
    setMode('sound');
  };

  useEffect(() => () => stopAll(), []);

  // Slayt geçişi + ilerleme çubuğu + sesli anlatım (video hissi)
  useEffect(() => {
    if (mode === 'start') return;
    const my = ++token.current;
    const advance = () => {
      if (token.current !== my) return;
      token.current++;
      setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
    };
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();

    const est = mode === 'sound' ? (INTRO_CLIPS ? INTRO_DURATIONS[index] : speakMs(slide.voice)) : READ_MS;
    bar.setValue(0);
    const anim = Animated.timing(bar, { toValue: 1, duration: est, easing: Easing.linear, useNativeDriver: false });
    // Ses açıkken anlatım bitince geçilir; ses çalışmazsa süre biraz aşılınca yine de geçer
    anim.start(({ finished }) => {
      if (finished && !isLast && mode === 'mute') advance();
    });
    let fallback: ReturnType<typeof setTimeout> | undefined;
    if (mode === 'sound' && INTRO_CLIPS) {
      playClip(index);
      if (audio.current) audio.current.onended = () => { if (!isLast) setTimeout(advance, 700); };
      if (!isLast) fallback = setTimeout(advance, est + 4000);
    } else if (mode === 'sound') {
      Speech.stop();
      const parts = sentences(slide.voice);
      parts.forEach((text, i) =>
        Speech.speak(text, {
          language: 'tr-TR',
          rate: 0.95,
          onDone: i === parts.length - 1 && !isLast ? () => void setTimeout(advance, 700) : undefined,
        }),
      );
      if (!isLast) fallback = setTimeout(advance, est * 1.4 + 2000);
    }
    return () => {
      anim.stop();
      if (fallback) clearTimeout(fallback);
    };
  }, [index, mode]);

  // Yolun yavaşça kalınlaşması
  useEffect(() => {
    setGrow(0);
    const t = setInterval(() => setGrow((g) => (g >= 1 ? 1 : g + 0.02)), 60);
    return () => clearInterval(t);
  }, [index]);

  const toggleSound = () => {
    if (mode === 'sound') {
      stopAll();
      setMode('mute');
    } else startSound();
  };

  if (mode === 'start') {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <View style={{ alignItems: 'center' }}><RingMark progress={grow} width={Math.min(width - 48, 260)} height={220} rings={16} seed={7} wobble={0.16} strokeWidth={1.6} trackColor={colors.nightLine} highlightLast /></View>
          <Text style={[styles.title, { fontSize: 52, marginTop: 24, marginBottom: 8 }]}>İz</Text>
          <Text style={styles.body}>
            Beynin nasıl değiştiğine ve alışkanlıkların nasıl kalıcı hale geldiğine dair birkaç dakikalık kısa bir anlatım.
          </Text>
        </View>
        <Pressable style={styles.cta} onPress={startSound}>
          <Text style={styles.ctaText}>Sesli izle</Text>
        </Pressable>
        <Pressable style={styles.ghost} onPress={() => setMode('mute')}>
          <Text style={styles.ghostText}>Sessiz oku</Text>
        </Pressable>
        <Pressable onPress={finish} hitSlop={12} style={[styles.skip, { top: insets.top + 2 }]}>
          <Text style={styles.skipText}>Geç</Text>
        </Pressable>
      </View>
    );
  }

  const go = (d: number) => {
    const next = Math.max(0, Math.min(SLIDES.length - 1, index + d));
    if (mode === 'sound' && INTRO_CLIPS) playClip(next);
    setIndex(next);
  };
  const visualW = width - 48;

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
      <View style={styles.bars}>
        {SLIDES.map((_, i) => (
          <View key={i} style={styles.barTrack}>
            <Animated.View
              style={[
                styles.barFill,
                {
                  width:
                    i < index ? '100%' : i > index ? '0%' : bar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
                },
              ]}
            />
          </View>
        ))}
      </View>
      <Pressable onPress={finish} hitSlop={12} style={[styles.skip, { top: insets.top + 2 }]}>
        <Text style={styles.skipText}>Geç</Text>
      </Pressable>
      <Pressable onPress={toggleSound} hitSlop={10} style={styles.soundBtn}>
        <Text style={styles.soundText}>{mode === 'sound' ? 'Ses açık' : 'Ses kapalı'}</Text>
      </Pressable>

      <View style={styles.tapZones}>
        <Pressable style={{ flex: 1 }} onPress={() => go(-1)} />
        <Pressable style={{ flex: 2 }} onPress={() => go(1)} />
      </View>

      <Animated.View pointerEvents="none" style={[styles.content, { opacity: fade }]}>
        <View style={styles.visual}>
          {slide.visual === 'grow' && (
            <RingMark progress={grow} width={visualW} height={190} rings={16} seed={7} wobble={0.16} strokeWidth={1.6} trackColor={colors.nightLine} highlightLast />
          )}
          {slide.visual === 'full' && (
            <RingMark progress={0.3 + grow * 0.7} width={visualW} height={190} rings={16} seed={23} wobble={0.16} strokeWidth={1.6} color={colors.accentSoft} trackColor={colors.nightLine} highlightLast />
          )}
          {slide.visual === 'dots' && <Dots t={grow} />}
          {slide.visual === 'split' && <Split t={grow} width={visualW} />}
        </View>
        <Text style={styles.kicker}>{slide.kicker.toLocaleUpperCase('tr')}</Text>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.body}>{slide.body}</Text>
      </Animated.View>

      {isLast ? (
        <Pressable style={styles.cta} onPress={finish}>
          <Text style={styles.ctaText}>İlk izimi bırakmaya hazırım</Text>
        </Pressable>
      ) : (
        <Text style={styles.hint}>Devam etmek için dokun</Text>
      )}
    </View>
  );
}

/** Rastgele noktalar yavaşça birbirine bağlanır: nöronlar */
function Dots({ t }: { t: number }) {
  const nodes = [
    [20, 60], [70, 30], [120, 90], [170, 40], [220, 110], [270, 60], [60, 130], [190, 150], [250, 20],
  ];
  return (
    <View style={{ width: 290, height: 170, alignSelf: 'center' }}>
      {nodes.map(([x, y], i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: x,
            top: y,
            width: 10 + t * 8 * ((i % 3) + 1) * 0.4,
            height: 10 + t * 8 * ((i % 3) + 1) * 0.4,
            borderRadius: 20,
            backgroundColor: colors.accent,
            opacity: 0.25 + t * 0.6 * (((i * 7) % 5) / 5 + 0.2),
          }}
        />
      ))}
    </View>
  );
}

/** Kısa ödül vs uzun odak */
function Split({ t, width }: { t: number; width: number }) {
  const spikes = Array.from({ length: 14 });
  return (
    <View style={{ width, height: 170, justifyContent: 'center', gap: 22 }}>
      <View>
        <Text style={styles.splitLabel}>Kaydır, kaydır, kaydır</Text>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 50, gap: 6 }}>
          {spikes.map((_, i) => (
            <View key={i} style={{ width: 10, borderRadius: 3, backgroundColor: colors.accent, height: 8 + (((i * 37) % 11) / 11) * 42 * (0.4 + t * 0.6) }} />
          ))}
        </View>
      </View>
      <View>
        <Text style={styles.splitLabel}>Film, kitap, hobi</Text>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.nightLine, overflow: 'hidden' }}>
          <View style={{ height: 10, width: `${Math.round(t * 100)}%`, backgroundColor: colors.oliveSoft }} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night, paddingHorizontal: 24 },
  bars: { flexDirection: 'row', gap: 4, marginRight: 50 },
  barTrack: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  barFill: { height: 3, backgroundColor: colors.accent },
  skip: { position: "absolute", right: 20, zIndex: 3 },
  skipText: { color: 'rgba(255,255,255,0.7)', fontSize: 15 },
  tapZones: { ...StyleSheet.absoluteFill, flexDirection: 'row', zIndex: 1 },
  content: { flex: 1, justifyContent: 'center' },
  visual: { height: 190, justifyContent: 'center', marginBottom: 28 },
  kicker: { color: colors.accent, fontSize: 13, letterSpacing: 2, fontWeight: '600', marginBottom: 10 },
  title: { color: colors.bg, fontSize: 32, fontFamily: serif.medium, lineHeight: 38, marginBottom: 16 },
  body: { color: colors.nightText, fontSize: 17, lineHeight: 26 },
  hint: { color: 'rgba(255,255,255,0.45)', textAlign: 'center', fontSize: 13 },
  cta: { backgroundColor: colors.bg, paddingVertical: 17, borderRadius: 28, alignItems: 'center', zIndex: 2 },
  ctaText: { color: colors.ink, fontSize: 17, fontWeight: '700' },
  ghost: { paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  ghostText: { color: 'rgba(255,255,255,0.75)', fontSize: 16, fontWeight: '600' },
  soundBtn: {
    alignSelf: 'flex-start', marginTop: 12, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)', zIndex: 3,
  },
  soundText: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600' },
  splitLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 13, marginBottom: 8 },
});
