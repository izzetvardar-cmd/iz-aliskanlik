import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import RingMark from '../components/RingMark';
import Eyebrow from '../components/Eyebrow';
import TabBar, { Tab, TAB_SPACE } from '../components/TabBar';
import { Habit } from '../types';
import { colors, font, serif } from '../theme';
import { TARGET } from '../period';
import { BUILD } from '../buildInfo';
import { checkUpdate, UpdateInfo } from '../update';
import type { License } from '../license';
import { Clock, fmtClock, MoodSettings, shiftClock } from '../mood';

interface Props {
  habits: Habit[];
  calm: boolean;
  onCalm: (on: boolean) => void;
  lic?: License;
  moodSettings: MoodSettings;
  onMoodSettings: (s: MoodSettings) => void;
  notifOk?: boolean;
  onNav: (t: Tab) => void;
  onNew: () => void;
  onNotifHelp: () => void;
  onReplayIntro: () => void;
  onMeet: () => void;
}

type IconName = 'bell' | 'calm' | 'play' | 'shield' | 'down' | 'heart';

function Icon({ name, color }: { name: IconName; color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      {name === 'bell' && (
        <>
          <Path d="M6 16V11a6 6 0 1112 0v5l2 2H4z" />
          <Path d="M10 21h4" />
        </>
      )}
      {name === 'calm' && <Path d="M20 14A8 8 0 1110 4a6 6 0 0010 10z" />}
      {name === 'play' && (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M10 8.5l5 3.5-5 3.5z" />
        </>
      )}
      {name === 'shield' && (
        <>
          <Path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" />
          <Path d="M9 12l2 2 4-4" />
        </>
      )}
      {name === 'heart' && <Path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />}
      {name === 'down' && <Path d="M12 3v12M7 10l5 5 5-5M5 21h14" />}
    </Svg>
  );
}

function Item({
  icon, tint, color, title, sub, right, onPress,
}: { icon: IconName; tint: string; color: string; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void }) {
  return (
    <Pressable style={styles.item} onPress={onPress} disabled={!onPress}>
      <View style={[styles.ic, { backgroundColor: tint }]}>
        <Icon name={icon} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{title}</Text>
        {!!sub && <Text style={styles.itemSub}>{sub}</Text>}
      </View>
      {right ?? (onPress ? <Text style={styles.chev}>›</Text> : null)}
    </Pressable>
  );
}

const toMin = (c: Clock) => c.h * 60 + c.m;

/** Yarım saatlik adımlarla saat seçimi */
function TimeRow({ label, value, min, max, onChange }: { label: string; value: Clock; min: Clock; max: Clock; onChange: (c: Clock) => void }) {
  const step = (d: number) => {
    const n = shiftClock(value, d);
    if (toMin(n) >= toMin(min) && toMin(n) <= toMin(max)) onChange(n);
  };
  return (
    <View style={styles.item}>
      <Text style={[styles.itemTitle, { flex: 1, marginLeft: 4 }]}>{label}</Text>
      <Pressable style={styles.stepBtn} onPress={() => step(-30)} hitSlop={6} accessibilityLabel="Yarım saat erken">
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <Text style={styles.clock}>{fmtClock(value)}</Text>
      <Pressable style={styles.stepBtn} onPress={() => step(30)} hitSlop={6} accessibilityLabel="Yarım saat geç">
        <Text style={styles.stepText}>+</Text>
      </Pressable>
    </View>
  );
}

const fmtDate = (d: Date) => d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

/** Ben: hatırlatmalar, görünüm ve hesap */
export default function MeScreen({ habits, calm, onCalm, lic, moodSettings, onMoodSettings, notifOk, onNav, onNew, onNotifHelp, onReplayIntro, onMeet }: Props) {
  const insets = useSafeAreaInsets();
  const [update, setUpdate] = useState<UpdateInfo | null>(null);
  useEffect(() => {
    checkUpdate().then(setUpdate);
  }, []);
  const rings = habits.reduce((n, h) => n + h.completions.length, 0);
  const target = habits.reduce((n, h) => n + TARGET[h.frequency], 0);
  const name = lic?.ad || 'İz';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: insets.top + 14, paddingBottom: TAB_SPACE + insets.bottom }}>
        <Eyebrow>Ben</Eyebrow>
        <View style={styles.me}>
          <RingMark progress={target ? Math.min(1, rings / target) : 0} width={64} rings={11} seed={17} strokeWidth={1.3} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.meSub}>
              {habits.length} alışkanlık · {rings} halka
            </Text>
          </View>
        </View>

        <Eyebrow style={styles.sec}>Hatırlatmalar</Eyebrow>
        <View style={styles.group}>
          {Platform.OS !== 'web' ? (
            <Item
              icon="bell"
              tint={colors.accentSoft}
              color={colors.accent}
              title="Bildirim ayarları ve deneme"
              sub={notifOk === false ? 'İzinler eksik, düzeltmek için dokun' : '“Neden” cümlenle gelir'}
              onPress={onNotifHelp}
            />
          ) : (
            <Item icon="bell" tint={colors.accentSoft} color={colors.accent} title="Bildirimler" sub="Yalnızca telefona kurulan uygulamada" />
          )}
        </View>

        <Eyebrow style={styles.sec}>Ruh hali soruları</Eyebrow>
        <View style={styles.group}>
          <Item
            icon="heart"
            tint={colors.accentTint}
            color={colors.accent}
            title="Günde iki kez “Nasılsın?”"
            sub="Akşam cevabından sonra günün özeti açılır"
            right={
              <Switch
                value={moodSettings.on}
                onValueChange={(on) => onMoodSettings({ ...moodSettings, on })}
                trackColor={{ false: colors.faint, true: colors.accent }}
                thumbColor="#fff"
                {...(Platform.OS === 'web' ? ({ activeThumbColor: '#fff' } as object) : {})}
              />
            }
          />
          {moodSettings.on && (
            <>
              <TimeRow
                label="Sabah sorusu"
                value={moodSettings.morning}
                min={{ h: 5, m: 0 }}
                max={shiftClock(moodSettings.evening, -60)}
                onChange={(morning) => onMoodSettings({ ...moodSettings, morning })}
              />
              <TimeRow
                label="Akşam sorusu"
                value={moodSettings.evening}
                min={shiftClock(moodSettings.morning, 60)}
                max={{ h: 23, m: 30 }}
                onChange={(evening) => onMoodSettings({ ...moodSettings, evening })}
              />
            </>
          )}
        </View>

        <Eyebrow style={styles.sec}>Kendine zaman</Eyebrow>
        <View style={styles.group}>
          <Item icon="calm" tint={colors.oliveSoft} color={colors.olive} title="Kendinle randevu" sub="Gün, saat ve yer seç; buluşmalarını oku" onPress={onMeet} />
        </View>

        <Eyebrow style={styles.sec}>Görünüm</Eyebrow>
        <View style={styles.group}>
          <Item
            icon="calm"
            tint={colors.oliveSoft}
            color={colors.olive}
            title="Sakin mod"
            sub="Seri sayılarını gizle, baskı yok"
            right={
              <Switch
                value={calm}
                onValueChange={onCalm}
                trackColor={{ false: colors.faint, true: colors.olive }}
                thumbColor="#fff"
                {...(Platform.OS === 'web' ? ({ activeThumbColor: '#fff' } as object) : {})}
              />
            }
          />
          <Item icon="play" tint={colors.faint} color={colors.ink2} title="Nasıl çalışır?" sub="Anlatımı yeniden izle" onPress={onReplayIntro} />
        </View>

        <Eyebrow style={styles.sec}>Hesap</Eyebrow>
        <View style={styles.group}>
          {lic && (
            <Item
              icon="shield"
              tint={colors.oliveSoft}
              color={colors.olive}
              title="Lisans"
              sub={`Etkin · ${fmtDate(lic.bit)} tarihine kadar`}
            />
          )}
          <Item
            icon="down"
            tint={update ? colors.accentSoft : colors.faint}
            color={update ? colors.accent : colors.ink2}
            title={BUILD ? `Sürüm 1.0.${BUILD}` : 'Sürüm'}
            sub={update ? `Yeni sürüm var (${update.version}), indirmek için dokun` : 'Güncelsin'}
            onPress={update ? () => Linking.openURL(update.url) : undefined}
          />
        </View>
      </ScrollView>
      <TabBar active="me" onNav={onNav} onNew={onNew} />
    </View>
  );
}

const styles = StyleSheet.create({
  me: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14, marginBottom: 22 },
  name: { fontFamily: serif.medium, fontSize: 24, color: colors.ink },
  meSub: { fontSize: 13, color: colors.ink2, marginTop: 2 },
  sec: { marginLeft: 6, marginBottom: 8 },
  group: { backgroundColor: colors.card, borderRadius: 22, marginBottom: 18, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.bg },
  ic: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 15, fontWeight: '500', color: colors.ink },
  itemSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.faint, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 18, color: colors.ink2, fontWeight: '600', marginTop: -1 },
  clock: { fontFamily: serif.medium, fontSize: 18, color: colors.ink, minWidth: 54, textAlign: 'center', fontVariant: ['tabular-nums'] },
  chev: { fontSize: 20, color: colors.muted },
});
