import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { useFonts } from 'expo-font';
import IntroScreen from './src/screens/IntroScreen';
import NewHabitScreen from './src/screens/NewHabitScreen';
import HomeScreen from './src/screens/HomeScreen';
import HabitScreen from './src/screens/HabitScreen';
import FocusScreen from './src/screens/FocusScreen';
import NotifHelpScreen from './src/screens/NotifHelpScreen';
import LicenseScreen from './src/screens/LicenseScreen';
import PathScreen from './src/screens/PathScreen';
import MeScreen from './src/screens/MeScreen';
import MoodScreen from './src/screens/MoodScreen';
import MeetScreen from './src/screens/MeetScreen';
import MomentScreen from './src/screens/MomentScreen';
import type { Tab } from './src/components/TabBar';
import { current as currentLicense, License } from './src/license';
import { Habit } from './src/types';
import { isCalm, isOnboarded, loadHabits, saveHabits, setCalm, setOnboarded } from './src/storage';
import {
  cancelNotif, ensurePermission, getStatus, rescheduleAll, rescheduleMeet, rescheduleMood, scheduleMomentEnd, setupChannel,
} from './src/notifications';
import {
  ActiveMoment, loadActive, loadMeeting, loadMeetLog, Meeting, MeetSession, nextMeeting, phase, questionFor, saveActive, saveMeeting, saveMeetLog,
} from './src/meet';
import { periodKey, ymdKey } from './src/period';
import {
  DEFAULT_SETTINGS, loadMoodLog, loadMoodSettings, Mood, MoodLog, MoodSettings, saveMoodLog, saveMoodSettings, Slot,
} from './src/mood';
import { colors } from './src/theme';

type Route =
  | { name: 'loading' }
  | { name: 'intro' }
  | { name: 'new' }
  | { name: 'edit'; id: string }
  | { name: 'home' }
  | { name: 'path' }
  | { name: 'me' }
  | { name: 'habit'; id: string }
  | { name: 'focus'; id: string }
  | { name: 'notif' }
  | { name: 'mood'; slot: Slot; day: string }
  | { name: 'meet' }
  | { name: 'moment'; m: ActiveMoment }
  | { name: 'license'; lic?: License; msg?: string };

export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'loading' });
  const [habits, setHabits] = useState<Habit[]>([]);
  const [notifOk, setNotifOk] = useState<boolean | undefined>(undefined);
  const [calm, setCalmState] = useState(false);
  const [lic, setLic] = useState<License | undefined>(undefined);
  const [moodLog, setMoodLog] = useState<MoodLog>({});
  const [moodSet, setMoodSet] = useState<MoodSettings>(DEFAULT_SETTINGS);
  const moodRef = useRef<{ log: MoodLog; set: MoodSettings }>({ log: {}, set: DEFAULT_SETTINGS });
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [meetLog, setMeetLog] = useState<MeetSession[]>([]);
  const meetRef = useRef<{ m: Meeting | null; log: MeetSession[] }>({ m: null, log: [] });
  const [fontsLoaded, fontError] = useFonts({
    'Fraunces-Medium': require('./assets/fonts/Fraunces-Medium.ttf'),
    'Fraunces-Italic': require('./assets/fonts/Fraunces-Italic.ttf'),
    'Fraunces-MediumItalic': require('./assets/fonts/Fraunces-MediumItalic.ttf'),
  });
  const fontsReady = fontsLoaded || !!fontError;
  const checkNotif = useCallback(() => {
    getStatus()
      .then((s) => setNotifOk(s.allowed && s.exact))
      .catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      await setupChannel().catch(() => {});
      const [list, onboarded, c, ml, ms, mt, mlog, act] = await Promise.all([
        loadHabits(), isOnboarded(), isCalm(), loadMoodLog(), loadMoodSettings(), loadMeeting(), loadMeetLog(), loadActive(),
      ]);
      setMeeting(mt);
      setMeetLog(mlog);
      meetRef.current = { m: mt, log: mlog };
      setHabits(list);
      setCalmState(c);
      setMoodLog(ml);
      setMoodSet(ms);
      moodRef.current = { log: ml, set: ms };
      // Lisans kilidi (yalnızca telefonda). Kayıtlara dokunmaz.
      if (Platform.OS !== 'web') {
        const L = await currentLicense();
        if (L.state !== 'ok') {
          if (L.msg && /doldu/.test(L.msg)) Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
          setRoute({ name: 'license', lic: L.lic, msg: L.msg });
          return;
        }
        setLic(L.lic);
      }
      if ((list.length || ms.on || mt) && onboarded) await ensurePermission().catch(() => false);
      rescheduleAll(list).catch(() => {});
      rescheduleMood(ms, ml).catch(() => {});
      rescheduleMeet(mt, mlog).catch(() => {});
      checkNotif();
      // Yarım kalmış bir sessiz an varsa oraya dön
      if (act?.startedAt && onboarded) return setRoute({ name: 'moment', m: act });
      if (act) saveActive(null);
      setRoute(!onboarded ? { name: 'intro' } : list.length ? { name: 'home' } : { name: 'new' });
    })();
  }, []);

  // Bildirime ya da "Evet, yaptım / Bugün olmadı" düğmelerine dokunulunca
  // Web'de bildirim yok; bu kanca yalnızca telefonda çalışır (platform sabit olduğu için güvenli)
  const lastResponse = Platform.OS === 'web' ? null : Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!lastResponse || route.name === 'loading' || route.name === 'license') return;
    const req = lastResponse.notification.request;
    const key = req.identifier + lastResponse.actionIdentifier;
    if (handled.current === key) return;
    handled.current = key;
    const data = (req.content.data ?? {}) as { habitId?: string; period?: string; mood?: Slot; day?: string; meet?: string; momentEnd?: string };
    if (data.meet || data.momentEnd) {
      Notifications.dismissNotificationAsync(req.identifier).catch(() => {});
      loadActive().then((act) => {
        if (act?.startedAt) setRoute({ name: 'moment', m: act });
        else if (data.meet) openMoment();
        else setRoute({ name: 'meet' });
      });
      return;
    }
    if (data.mood === 'morning' || data.mood === 'evening') {
      Notifications.dismissNotificationAsync(req.identifier).catch(() => {});
      setRoute({ name: 'mood', slot: data.mood, day: data.day ?? ymdKey(new Date()) });
      return;
    }
    if (typeof data.habitId !== 'string') return;
    const action = lastResponse.actionIdentifier;
    Notifications.dismissNotificationAsync(req.identifier).catch(() => {});
    if (action === 'skip') return;
    if (action === 'done' && data.period) {
      markDone(data.habitId, data.period);
      setRoute({ name: 'habit', id: data.habitId });
      return;
    }
    setRoute({ name: 'habit', id: data.habitId });
  }, [lastResponse, route.name === 'loading' || route.name === 'license']);

  // Uygulama öne geldiğinde planı tazele (yeni gün / hafta)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        if (Platform.OS !== 'web')
          currentLicense().then((L) => {
            if (L.state !== 'ok') setRoute((r) => (r.name === 'license' ? r : { name: 'license', lic: L.lic, msg: L.msg }));
          });
        loadHabits().then((l) => rescheduleAll(l).catch(() => {}));
        rescheduleMood(moodRef.current.set, moodRef.current.log).catch(() => {});
        rescheduleMeet(meetRef.current.m, meetRef.current.log).catch(() => {});
        checkNotif();
      }
    });
    return () => sub.remove();
  }, []);

  const commit = useCallback((next: Habit[]) => {
    setHabits(next);
    saveHabits(next);
    rescheduleAll(next).catch(() => {});
  }, []);

  // Belirli bir dönemi tamamlandı say (tekrar çağrılırsa bir şey değişmez)
  const markDone = (id: string, period?: string) => {
    setHabits((cur) => {
      const next = cur.map((h) => {
        if (h.id !== id) return h;
        const key = period ?? periodKey(h.frequency);
        return h.completions.includes(key) ? h : { ...h, completions: [...h.completions, key] };
      });
      saveHabits(next);
      rescheduleAll(next).catch(() => {});
      return next;
    });
  };

  const toggle = (id: string) => {
    commit(
      habits.map((h) => {
        if (h.id !== id) return h;
        const key = periodKey(h.frequency);
        return {
          ...h,
          completions: h.completions.includes(key) ? h.completions.filter((k) => k !== key) : [...h.completions, key],
        };
      }),
    );
  };

  // Ruh hali: cevap, not ve ayarlar
  const updateMood = (day: string, patch: Partial<MoodLog[string]>) => {
    const log = { ...moodRef.current.log, [day]: { ...moodRef.current.log[day], ...patch } };
    moodRef.current = { ...moodRef.current, log };
    setMoodLog(log);
    saveMoodLog(log);
    rescheduleMood(moodRef.current.set, log).catch(() => {});
  };
  const changeMoodSettings = async (next: MoodSettings) => {
    moodRef.current = { ...moodRef.current, set: next };
    setMoodSet(next);
    saveMoodSettings(next);
    if (next.on) await ensurePermission().catch(() => false);
    rescheduleMood(next, moodRef.current.log).catch(() => {});
  };
  // Kendinle randevu
  const changeMeeting = async (m: Meeting | null) => {
    meetRef.current = { ...meetRef.current, m };
    setMeeting(m);
    saveMeeting(m);
    if (m) await ensurePermission().catch(() => false);
    rescheduleMeet(m, meetRef.current.log).catch(() => {});
    checkNotif();
  };
  /** Sessiz anı aç: randevu vaktiyse o randevuya, değilse plansız bir an olarak */
  const openMoment = () => {
    const { m } = meetRef.current;
    const next = nextMeeting(m, meetRef.current.log);
    const planned = m && next && phase(next, m.durationMin) !== 'later';
    const act: ActiveMoment = {
      meetingId: planned ? m!.id : undefined,
      day: ymdKey(planned ? next! : new Date()),
      place: m?.place ?? 'other',
      placeName: m?.placeName,
      durationMin: m?.durationMin ?? 30,
    };
    setRoute({ name: 'moment', m: act });
  };
  const setMoment = (act: ActiveMoment) => {
    saveActive(act);
    setRoute({ name: 'moment', m: act });
  };
  const saveMoment = (act: ActiveMoment, answer?: string) => {
    const s: MeetSession = {
      id: String(Date.now()),
      meetingId: act.meetingId,
      day: act.day,
      startedAt: new Date(act.startedAt!).toISOString(),
      minutes: Math.max(1, Math.round((act.endAt! - act.startedAt!) / 60_000)),
      place: act.place,
      placeName: act.placeName,
      question: questionFor(meetRef.current.log.length),
      answer,
    };
    const log = [...meetRef.current.log, s];
    meetRef.current = { ...meetRef.current, log };
    setMeetLog(log);
    saveMeetLog(log);
    saveActive(null);
    rescheduleMeet(meetRef.current.m, log).catch(() => {});
  };

  const openMood = (slot: Slot) => setRoute({ name: 'mood', slot, day: ymdKey(new Date()) });

  // Lisans açıldıktan sonra normal açılış akışı
  const afterUnlock = async () => {
    const [list, onboarded] = await Promise.all([loadHabits(), isOnboarded()]);
    setHabits(list);
    if (Platform.OS !== 'web') currentLicense().then((L) => L.state === 'ok' && setLic(L.lic));
    if ((list.length || moodRef.current.set.on) && onboarded) await ensurePermission().catch(() => false);
    rescheduleAll(list).catch(() => {});
    rescheduleMood(moodRef.current.set, moodRef.current.log).catch(() => {});
    rescheduleMeet(meetRef.current.m, meetRef.current.log).catch(() => {});
    checkNotif();
    setRoute(!onboarded ? { name: 'intro' } : list.length ? { name: 'home' } : { name: 'new' });
  };

  const nav = (t: Tab) => setRoute({ name: t } as Route);
  const home = (
    <HomeScreen
      habits={habits}
      calm={calm}
      initials={initialsOf(lic?.ad)}
      onOpen={(id) => setRoute({ name: 'habit', id })}
      onToggle={toggle}
      onNew={() => setRoute({ name: 'new' })}
      onNav={nav}
      notifOk={notifOk}
      onNotifHelp={() => setRoute({ name: 'notif' })}
      moodSettings={moodSet}
      moodToday={moodLog[ymdKey(new Date())]}
      onMood={openMood}
      meeting={meeting}
      meetLog={meetLog}
      onMeet={() => setRoute({ name: 'meet' })}
      onMoment={openMoment}
    />
  );

  let screen: React.ReactNode = null;
  if (route.name === 'license') {
    screen = <LicenseScreen key={route.lic?.kod ?? 'yeni'} initial={route.lic} initialMsg={route.msg} onUnlocked={afterUnlock} />;
  } else if (route.name === 'loading' || !fontsReady) {
    screen = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  } else if (route.name === 'intro') {
    screen = (
      <IntroScreen
        onDone={() => {
          setOnboarded();
          setRoute(habits.length ? { name: 'home' } : { name: 'new' });
        }}
      />
    );
  } else if (route.name === 'new') {
    screen = (
      <NewHabitScreen
        canCancel={habits.length > 0}
        onCancel={() => setRoute({ name: 'home' })}
        onSave={async (h) => {
          await ensurePermission().catch(() => false);
          commit([...habits, h]);
          checkNotif();
          setRoute({ name: 'home' });
        }}
      />
    );
  } else if (route.name === 'edit' && habits.some((h) => h.id === route.id)) {
    const habit = habits.find((h) => h.id === route.id)!;
    screen = (
      <NewHabitScreen
        canCancel
        initial={habit}
        onCancel={() => setRoute({ name: 'habit', id: habit.id })}
        onSave={(h) => {
          commit(habits.map((x) => (x.id === h.id ? h : x)));
          setRoute({ name: 'habit', id: h.id });
        }}
      />
    );
  } else if (route.name === 'focus' && habits.some((h) => h.id === route.id)) {
    const habit = habits.find((h) => h.id === route.id)!;
    screen = (
      <FocusScreen
        habit={habit}
        onClose={() => setRoute({ name: 'habit', id: habit.id })}
        onComplete={() => {
          markDone(habit.id);
          setRoute({ name: 'habit', id: habit.id });
        }}
      />
    );
  } else if (route.name === 'notif') {
    screen = (
      <NotifHelpScreen
        onBack={() => setRoute({ name: 'me' })}
        onChanged={() => {
          checkNotif();
          rescheduleAll(habits).catch(() => {});
        }}
      />
    );
  } else if (route.name === 'mood') {
    const day = route.day;
    const isToday = day === ymdKey(new Date());
    screen = (
      <MoodScreen
        slot={route.slot}
        day={moodLog[day] ?? {}}
        habits={habits}
        date={dateOf(day)}
        canToggle={isToday}
        onAnswer={(m: Mood, feel?: string[]) =>
          updateMood(day, { [route.slot]: m, [route.slot === 'morning' ? 'morningFeel' : 'eveningFeel']: feel?.length ? feel : undefined })
        }
        onNote={(note) => updateMood(day, { note: note || undefined })}
        onToggle={toggle}
        onClose={() => setRoute({ name: 'home' })}
      />
    );
  } else if (route.name === 'meet') {
    screen = (
      <MeetScreen
        meeting={meeting}
        log={meetLog}
        onSave={changeMeeting}
        onCancelPlan={() => changeMeeting(null)}
        onStart={openMoment}
        onBack={() => setRoute({ name: 'home' })}
      />
    );
  } else if (route.name === 'moment') {
    const act = route.m;
    screen = (
      <MomentScreen
        key={act.startedAt ?? 'hazir'}
        moment={act}
        question={questionFor(meetLog.length)}
        onStart={async (startedAt, endAt) => {
          const endNotif = await scheduleMomentEnd(endAt).catch(() => undefined);
          setMoment({ ...act, startedAt, endAt, endNotif });
        }}
        onEndEarly={() => {
          cancelNotif(act.endNotif);
          setMoment({ ...act, endAt: Date.now(), endNotif: undefined });
        }}
        onSave={(answer) => saveMoment(act, answer)}
        onClose={() => {
          if (!act.startedAt) saveActive(null);
          setRoute(act.startedAt ? { name: 'meet' } : { name: 'home' });
        }}
      />
    );
  } else if (route.name === 'home') {
    screen = home;
  } else if (route.name === 'path') {
    screen = <PathScreen habits={habits} moodLog={moodLog} onOpen={(id) => setRoute({ name: 'habit', id })} onNav={nav} onNew={() => setRoute({ name: 'new' })} />;
  } else if (route.name === 'me') {
    screen = (
      <MeScreen
        habits={habits}
        calm={calm}
        onCalm={(on) => {
          setCalmState(on);
          setCalm(on);
        }}
        lic={lic}
        moodSettings={moodSet}
        onMoodSettings={changeMoodSettings}
        notifOk={notifOk}
        onNav={nav}
        onNew={() => setRoute({ name: 'new' })}
        onNotifHelp={() => setRoute({ name: 'notif' })}
        onReplayIntro={() => setRoute({ name: 'intro' })}
        onMeet={() => setRoute({ name: 'meet' })}
      />
    );
  } else {
    const habit = route.name === 'habit' ? habits.find((h) => h.id === route.id) : undefined;
    screen = habit ? (
      <HabitScreen
        habit={habit}
        calm={calm}
        onBack={() => setRoute({ name: 'home' })}
        onToggle={() => toggle(habit.id)}
        onEdit={() => setRoute({ name: 'edit', id: habit.id })}
        onFocus={() => setRoute({ name: 'focus', id: habit.id })}
        onDelete={() => {
          commit(habits.filter((h) => h.id !== habit.id));
          setRoute({ name: 'home' });
        }}
      />
    ) : (
      home
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={route.name === 'intro' || route.name === 'loading' || route.name === 'license' || route.name === 'focus' || route.name === 'moment' ? 'light' : 'dark'} />
      {screen}
    </SafeAreaProvider>
  );
}

function initialsOf(name?: string): string {
  if (!name) return 'İz';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.slice(0, 2).map((p) => p[0]).join('') || 'İz').toLocaleUpperCase('tr');
}

function dateOf(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}
