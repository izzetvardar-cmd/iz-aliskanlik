import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import IntroScreen from './src/screens/IntroScreen';
import NewHabitScreen from './src/screens/NewHabitScreen';
import HomeScreen from './src/screens/HomeScreen';
import HabitScreen from './src/screens/HabitScreen';
import FocusScreen from './src/screens/FocusScreen';
import NotifHelpScreen from './src/screens/NotifHelpScreen';
import LicenseScreen from './src/screens/LicenseScreen';
import { current as currentLicense, License } from './src/license';
import { Habit } from './src/types';
import { isOnboarded, loadHabits, saveHabits, setOnboarded } from './src/storage';
import { ensurePermission, getStatus, rescheduleAll, setupChannel } from './src/notifications';
import { periodKey } from './src/period';
import { colors } from './src/theme';

type Route =
  | { name: 'loading' }
  | { name: 'intro' }
  | { name: 'new' }
  | { name: 'edit'; id: string }
  | { name: 'home' }
  | { name: 'habit'; id: string }
  | { name: 'focus'; id: string }
  | { name: 'notif' }
  | { name: 'license'; lic?: License; msg?: string };

export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'loading' });
  const [habits, setHabits] = useState<Habit[]>([]);
  const [notifOk, setNotifOk] = useState<boolean | undefined>(undefined);
  const checkNotif = useCallback(() => {
    getStatus()
      .then((s) => setNotifOk(s.allowed && s.exact))
      .catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      await setupChannel().catch(() => {});
      const [list, onboarded] = await Promise.all([loadHabits(), isOnboarded()]);
      setHabits(list);
      // Lisans kilidi (yalnızca telefonda). Kayıtlara dokunmaz.
      if (Platform.OS !== 'web') {
        const L = await currentLicense();
        if (L.state !== 'ok') {
          if (L.msg && /doldu/.test(L.msg)) Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
          setRoute({ name: 'license', lic: L.lic, msg: L.msg });
          return;
        }
      }
      if (list.length && onboarded) await ensurePermission().catch(() => false);
      rescheduleAll(list).catch(() => {});
      checkNotif();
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
    const data = (req.content.data ?? {}) as { habitId?: string; period?: string };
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

  // Lisans açıldıktan sonra normal açılış akışı
  const afterUnlock = async () => {
    const [list, onboarded] = await Promise.all([loadHabits(), isOnboarded()]);
    setHabits(list);
    if (list.length && onboarded) await ensurePermission().catch(() => false);
    rescheduleAll(list).catch(() => {});
    checkNotif();
    setRoute(!onboarded ? { name: 'intro' } : list.length ? { name: 'home' } : { name: 'new' });
  };

  let screen: React.ReactNode = null;
  if (route.name === 'license') {
    screen = <LicenseScreen key={route.lic?.kod ?? 'yeni'} initial={route.lic} initialMsg={route.msg} onUnlocked={afterUnlock} />;
  } else if (route.name === 'loading') {
    screen = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.night }}>
        <ActivityIndicator color="#8FD3BF" />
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
        onBack={() => setRoute({ name: 'home' })}
        onChanged={() => {
          checkNotif();
          rescheduleAll(habits).catch(() => {});
        }}
      />
    );
  } else if (route.name === 'home') {
    screen = (
      <HomeScreen
        habits={habits}
        onOpen={(id) => setRoute({ name: 'habit', id })}
        onToggle={toggle}
        onNew={() => setRoute({ name: 'new' })}
        onReplayIntro={() => setRoute({ name: 'intro' })}
        notifOk={notifOk}
        onNotifHelp={() => setRoute({ name: 'notif' })}
      />
    );
  } else {
    const habit = route.name === 'habit' ? habits.find((h) => h.id === route.id) : undefined;
    screen = habit ? (
      <HabitScreen
        habit={habit}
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
      <HomeScreen
        habits={habits}
        onOpen={(id) => setRoute({ name: 'habit', id })}
        onToggle={toggle}
        onNew={() => setRoute({ name: 'new' })}
        onReplayIntro={() => setRoute({ name: 'intro' })}
        notifOk={notifOk}
        onNotifHelp={() => setRoute({ name: 'notif' })}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={route.name === 'intro' || route.name === 'loading' || route.name === 'license' || route.name === 'focus' ? 'light' : 'dark'} />
      {screen}
    </SafeAreaProvider>
  );
}
