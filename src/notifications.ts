import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Habit } from './types';
import { periodKey } from './period';

const CHANNEL = 'hatirlatici';
/** iOS en fazla 64 bekleyen bildirime izin veriyor; biz sakin kalıyoruz. */
const MAX_PENDING = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function setupChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Hatırlatıcılar',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

const TEMPLATES = [
  (h: Habit) => ({ title: h.name, body: `Hatırla: ${h.why}` }),
  (h: Habit) => ({ title: `Bir tekrar daha, bir iz daha`, body: `${h.name}. Çünkü: ${h.why}` }),
  (h: Habit) => ({ title: `${h.name} için küçük bir an`, body: `"${h.why}" demiştin.` }),
  (h: Habit) => ({ title: `Yolun seni bekliyor`, body: `${h.name}, ${h.why.charAt(0).toLocaleLowerCase('tr')}${h.why.slice(1)}` }),
];

/** Bir alışkanlık için bu güne hatırlatma düşer mi? (az ama anlamlı) */
function remindsOn(h: Habit, day: Date): boolean {
  if (h.frequency === 'daily') return true;
  if (h.frequency === 'weekly') return [1, 3, 5, 0].includes(day.getDay()); // Pzt, Çar, Cum, Paz
  return (day.getDate() - 1) % 4 === 0; // ayın 1, 5, 9, ... günleri
}

function hoursFor(h: Habit): number[] {
  // Haftalık/aylık alışkanlıklarda günde tek dokunuş yeter
  return h.frequency === 'daily' ? h.reminderHours : h.reminderHours.slice(0, 1);
}

/**
 * Tüm hatırlatıcıları baştan kurar. Dönemi tamamlanmış alışkanlıklar
 * o dönem boyunca sessiz kalır; bir sonraki dönem yeniden hatırlatılır.
 */
export async function rescheduleAll(habits: Habit[]): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  const now = new Date();
  const plans: { at: Date; habit: Habit }[] = [];
  for (const h of habits) {
    if (!h.reminderHours.length) continue;
    const done = new Set(h.completions);
    const horizon = h.frequency === 'monthly' ? 40 : 14;
    for (let i = 0; i < horizon; i++) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      if (!remindsOn(h, day)) continue;
      for (const hour of hoursFor(h)) {
        const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, 0, 0);
        if (at.getTime() <= now.getTime() + 60_000) continue;
        if (done.has(periodKey(h.frequency, at))) continue;
        plans.push({ at, habit: h });
      }
    }
  }
  plans.sort((a, b) => a.at.getTime() - b.at.getTime());

  let i = 0;
  for (const p of plans.slice(0, MAX_PENDING)) {
    const content = TEMPLATES[i++ % TEMPLATES.length](p.habit);
    await Notifications.scheduleNotificationAsync({
      content: { ...content, data: { habitId: p.habit.id } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: p.at,
        channelId: CHANNEL,
      },
    });
  }
}
