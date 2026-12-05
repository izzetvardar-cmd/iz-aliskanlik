import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import IntroScreen from './src/screens/IntroScreen';
import NewHabitScreen from './src/screens/NewHabitScreen';
import HomeScreen from './src/screens/HomeScreen';
import HabitScreen from './src/screens/HabitScreen';
import { Habit } from './src/types';
import { isOnboarded, loadHabits, saveHabits, setOnboarded } from './src/storage';
import { ensurePermission, rescheduleAll, setupChannel } from './src/notifications';
import { periodKey } from './src/period';
import { colors } from './src/theme';

type Route = { name: 'loading' } | { name: 'intro' } | { name: 'new' } | { name: 'home' } | { name: 'habit'; id: string };

export default function App() {
  const [route, setRoute] = useState<Route>({ name: 'loading' });
  const [habits, setHabits] = useState<Habit[]>([]);

  useEffect(() => {
    (async () => {
      await setupChannel().catch(() => {});
      const [list, onboarded] = await Promise.all([loadHabits(), isOnboarded()]);
      setHabits(list);
      rescheduleAll(list).catch(() => {});
      setRoute(!onboarded ? { name: 'intro' } : list.length ? { name: 'home' } : { name: 'new' });
    })();
  }, []);

  // Bildirime dokunulunca ilgili alışkanlığı aç
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const id = r.notification.request.content.data?.habitId;
      if (typeof id === 'string') setRoute({ name: 'habit', id });
    });
    return () => sub.remove();
  }, []);

  // Uygulama öne geldiğinde planı tazele (yeni gün / hafta)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') loadHabits().then((l) => rescheduleAll(l).catch(() => {}));
    });
    return () => sub.remove();
  }, []);

  const commit = useCallback((next: Habit[]) => {
    setHabits(next);
    saveHabits(next);
    rescheduleAll(next).catch(() => {});
  }, []);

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

  let screen: React.ReactNode = null;
  if (route.name === 'loading') {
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
          setRoute({ name: 'home' });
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
      />
    );
  } else {
    const habit = habits.find((h) => h.id === route.id);
    screen = habit ? (
      <HabitScreen
        habit={habit}
        onBack={() => setRoute({ name: 'home' })}
        onToggle={() => toggle(habit.id)}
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
      />
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={route.name === 'intro' || route.name === 'loading' ? 'light' : 'dark'} />
      {screen}
    </SafeAreaProvider>
  );
}
