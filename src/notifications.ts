import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Habit } from './types';
import { periodKey, ymdKey } from './period';
import { fmtBefore, fmtDuration, planOf, upcomingStarts } from './plan';
import { MoodLog, MoodSettings } from './mood';
import { fmtDur, fmtTime, Meeting, MeetSession, placeInfo, placeLabel, upcoming } from './meet';

// Kanal önemi sonradan değiştirilemediği için yeni kimlik (öne çıkan bildirim)
const CHANNEL = 'hatirlatici-v2';
export const CHECKIN = 'yaptin-mi';
/** iOS en fazla 64 bekleyen bildirime izin veriyor; biz sakin kalıyoruz. */
const MAX_PENDING = 50;
/** Ruh hali soruları kaç gün ileriye kurulsun */
const MOOD_DAYS = 7;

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

/**
 * Günde iki ruh hali sorusu (sabah "Nasılsın?", akşam "Günün nasıl geçti?").
 * Önceden cevaplanmış soru için bildirim kurulmaz.
 */
export async function rescheduleMood(settings: MoodSettings, log: MoodLog): Promise<void> {
  if (Platform.OS === 'web') return;
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((n) => typeof (n.content.data as { mood?: unknown } | null)?.mood === 'string')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!settings.on) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  const now = new Date();
  for (let i = 0; i < MOOD_DAYS; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const key = periodKey('daily', day);
    const ans = log[key] ?? {};
    const slots = [
      {
        slot: 'morning' as const,
        c: settings.morning,
        title: 'Günaydın, nasılsın?',
        body: 'Tek dokunuşla söyle: Harika, İyi, Eh işte ya da Zor.',
      },
      {
        slot: 'evening' as const,
        c: settings.evening,
        title: 'Günün nasıl geçiyor?',
        body: 'Bir dokunuşla söyle, günün özeti seni bekliyor.',
      },
    ];
    for (const s of slots) {
      if (ans[s.slot]) continue;
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), s.c.h, s.c.m);
      if (at.getTime() <= now.getTime() + 30_000) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: s.title, body: s.body, data: { mood: s.slot, day: key } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL, delivery: 'alarmClock' },
      });
    }
  }
}

/**
 * Kendinle randevu: bir gün önce akşam 20:00'de ve tam vaktinde sıcak bir hatırlatma.
 * Yaşanmış buluşmalar için bildirim kurulmaz.
 */
export async function rescheduleMeet(m: Meeting | null, log: MeetSession[]): Promise<void> {
  if (Platform.OS === 'web') return;
  const pending = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    pending
      .filter((n) => typeof (n.content.data as { meet?: unknown } | null)?.meet === 'string')
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!m) return;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return;
  const now = new Date();
  const where = placeInfo(m.place);
  const name = m.placeName?.trim();
  for (const at of upcoming(m, log, now, 4)) {
    const data = { meet: m.id, day: ymdKey(at) };
    const eve = new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1, 20, 0);
    const items = [
      {
        at: eve,
        title: `Yarın ${fmtTime(at)}'de kendinle buluşman var ${where.emoji}`,
        body: `${name ? name + ', ' : ''}${fmtDur(m.durationMin)}. Kimseye söz vermedin, sadece kendine. Unutma.`,
      },
      {
        at,
        title: `Kendinle randevun şimdi ${where.emoji}`,
        body: `${name ?? placeLabel(m)} seni bekliyor. Vardıysan dokun, telefonu birlikte bırakalım.`,
      },
    ];
    for (const it of items) {
      if (it.at.getTime() <= now.getTime() + 30_000) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: it.title, body: it.body, data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: it.at, channelId: CHANNEL, delivery: 'alarmClock' },
      });
    }
  }
}

/** Sessiz an bitince telefon hafifçe titreşsin. Kimliğini döndürür (erken biterse iptal için). */
export async function scheduleMomentEnd(endAt: number): Promise<string | undefined> {
  if (Platform.OS === 'web') return undefined;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return undefined;
  return Notifications.scheduleNotificationAsync({
    content: { title: 'Randevun tamamlandı 🌿', body: 'Acele yok. Hazır olduğunda sana tek bir sorum var.', data: { momentEnd: '1' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endAt, channelId: CHANNEL, delivery: 'alarmClock' },
  });
}

export async function cancelNotif(id?: string) {
  if (!id || Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
}
