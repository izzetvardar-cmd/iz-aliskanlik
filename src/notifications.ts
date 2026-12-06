import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Habit } from './types';
import { periodKey } from './period';
import { fmtBefore, fmtDuration, planOf, upcomingStarts } from './plan';

// Kanal önemi sonradan değiştirilemediği için yeni kimlik (öne çıkan bildirim)
const CHANNEL = 'hatirlatici-v2';
export const CHECKIN = 'yaptin-mi';
/** iOS en fazla 64 bekleyen bildirime izin veriyor; biz sakin kalıyoruz. */
const MAX_PENDING = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupChannel() {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Hatırlatıcılar',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 150, 250],
    });
    await Notifications.deleteNotificationChannelAsync('hatirlatici').catch(() => {});
  }
  // "Yaptın mı?" bildirimindeki düğmeler
  await Notifications.setNotificationCategoryAsync(CHECKIN, [
    { identifier: 'done', buttonTitle: 'Evet, yaptım', options: { opensAppToForeground: true } },
    { identifier: 'skip', buttonTitle: 'Bugün olmadı', options: { opensAppToForeground: false } },
  ]);
}

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

export interface NotifStatus {
  allowed: boolean;
  exact: boolean;
}

/** Bildirim izni ve tam zamanlı alarm izni */
export async function getStatus(): Promise<NotifStatus> {
  if (Platform.OS === 'web') return { allowed: false, exact: false };
  const allowed = (await Notifications.getPermissionsAsync()).granted;
  let exact = true;
  if (Platform.OS === 'android') {
    try {
      exact = (await Notifications.getExactAlarmPermissionsAsync()).granted;
    } catch {
      exact = true;
    }
  }
  return { allowed, exact };
}

export async function requestExact(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Birkaç saniye sonra deneme bildirimi */
export async function sendTest(seconds = 15): Promise<boolean> {
  if (!(await ensurePermission())) return false;
  await setupChannel().catch(() => {});
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Deneme bildirimi', body: 'Bunu görüyorsan hatırlatmaların zamanında gelecek demektir 🌱' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: Date.now() + seconds * 1000,
      channelId: CHANNEL,
      delivery: 'alarmClock',
    },
  });
  return true;
}

const lower = (s: string) => s.charAt(0).toLocaleLowerCase('tr') + s.slice(1);

type Item = { at: Date; content: Notifications.NotificationContentInput };

function itemsFor(h: Habit, now: Date): Item[] {
  const p = planOf(h);
  const done = new Set(h.completions);
  const count = h.frequency === 'daily' ? 9 : h.frequency === 'weekly' ? 6 : 4;
  const items: Item[] = [];
  for (const start of upcomingStarts(h, now, count)) {
    const period = periodKey(h.frequency, start);
    if (done.has(period)) continue;
    const data = { habitId: h.id, period };
    for (const m of p.preReminders) {
      items.push({
        at: new Date(start.getTime() - m * 60_000),
        content: { title: `${fmtBefore(m)} sonra: ${h.name}`, body: `Kendine yer aç. Çünkü ${lower(h.why)}`, data },
      });
    }
    items.push({
      at: start,
      content: { title: `Zamanı geldi: ${h.name}`, body: `${fmtDuration(p.durationMin)} sadece buna odaklan. ${h.why}`, data },
    });
    const end = new Date(start.getTime() + (p.durationMin + 5) * 60_000);
    items.push({
      at: end,
      content: {
        title: `${h.name}: yaptın mı?`,
        body: 'Yaptıysan işaretle, yolun biraz daha güçlensin.',
        categoryIdentifier: CHECKIN,
        data: { ...data, kind: 'checkin' },
      },
    });
    // Haftalık/aylıkta kaçırılırsa ertesi gün nazik bir hatırlatma
    if (h.frequency !== 'daily') {
      const next = new Date(start.getTime() + 24 * 3600_000);
      if (periodKey(h.frequency, next) === period) {
        items.push({
          at: next,
          content: { title: `${h.name} için hâlâ vakit var`, body: `Bu dönemi henüz işaretlemedin. ${h.why}`, data },
        });
      }
    }
  }
  return items.filter((i) => i.at.getTime() > now.getTime() + 30_000);
}

/**
 * Tüm hatırlatıcıları baştan kurar. Dönemi tamamlanmış alışkanlıklar
 * o dönem boyunca sessiz kalır; bir sonraki dönem yeniden hatırlatılır.
 */
export async function rescheduleAll(habits: Habit[]): Promise<void> {
  if (Platform.OS === 'web') return;
  // Sadece alışkanlık hatırlatmalarını sil (deneme bildirimi kalsın)
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((n) => typeof (n.content.data as { habitId?: unknown } | null)?.habitId === 'string')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;

  const now = new Date();
  const items = habits.flatMap((h) => itemsFor(h, now)).sort((a, b) => a.at.getTime() - b.at.getTime());
  for (const it of items.slice(0, MAX_PENDING)) {
    await Notifications.scheduleNotificationAsync({
      content: it.content,
      // alarmClock: Xiaomi/HyperOS gibi pil tasarrufu sert olan telefonlarda da tam vaktinde gelir
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.at, channelId: CHANNEL, delivery: 'alarmClock' },
    });
  }
}
