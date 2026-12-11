import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Habit } from './types';
import { periodKey, ymdKey } from './period';
import { planOf } from './plan';
import { colors } from './theme';

/** 4 = Harika, 3 = İyi, 2 = Eh işte, 1 = Zor */
export type Mood = 1 | 2 | 3 | 4;
export type Slot = 'morning' | 'evening';
export type Clock = { h: number; m: number };

export interface MoodDay {
  morning?: Mood;
  evening?: Mood;
  /** İsteğe bağlı duygular (ruh hali kartının altından seçilir) */
  morningFeel?: string[];
  eveningFeel?: string[];
  note?: string;
}
/** Gün anahtarı (YYYY-AA-GG) → o günün cevapları */
export type MoodLog = Record<string, MoodDay>;

export interface MoodSettings {
  on: boolean;
  morning: Clock;
  evening: Clock;
}

export const DEFAULT_SETTINGS: MoodSettings = { on: true, morning: { h: 10, m: 0 }, evening: { h: 19, m: 0 } };

export const MOODS: { v: Mood; label: string; color: string; soft: string }[] = [
  { v: 4, label: 'Harika', color: colors.accent, soft: colors.accentTint },
  { v: 3, label: 'İyi', color: colors.olive, soft: colors.oliveSoft },
  { v: 2, label: 'Eh işte', color: '#C29A5B', soft: '#F3E6CF' },
  { v: 1, label: 'Zor', color: colors.ink2, soft: colors.faint },
];
export const moodInfo = (v: Mood) => MOODS.find((m) => m.v === v)!;

/** Her ruh halinin altındaki sade duygular */
export const FEELINGS: Record<Mood, string[]> = {
  4: ['Neşeli', 'Heyecanlı', 'Minnettar', 'Huzurlu', 'Gururlu'],
  3: ['Sakin', 'Umutlu', 'Rahat', 'Motive', 'Memnun'],
  2: ['Yorgun', 'Durgun', 'Kararsız', 'Sıkılmış', 'Dalgın'],
  1: ['Kaygılı', 'Üzgün', 'Gergin', 'Yalnız', 'Bunalmış'],
};

export const feelKey = (slot: Slot) => (slot === 'morning' ? 'morningFeel' : 'eveningFeel') as 'morningFeel' | 'eveningFeel';

/** Son günlerde en sık seçilen duygular (çoktan aza) */
export function topFeelings(log: MoodLog, days = 30, now: Date = new Date()): { word: string; n: number; mood?: Mood }[] {
  const c = new Map<string, { n: number; mood?: Mood }>();
  for (let i = 0; i < days; i++) {
    const e = log[ymdKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i))];
    if (!e) continue;
    for (const [mood, list] of [[e.morning, e.morningFeel], [e.evening, e.eveningFeel]] as [Mood | undefined, string[] | undefined][]) {
      for (const w of list ?? []) {
        const x = c.get(w) ?? { n: 0 };
        c.set(w, { n: x.n + 1, mood: x.mood ?? mood });
      }
    }
  }
  return [...c.entries()].map(([word, x]) => ({ word, ...x })).sort((a, b) => b.n - a.n);
}

const LOG = 'iz.mood.v1';
const SETTINGS = 'iz.moodSettings.v1';

export async function loadMoodLog(): Promise<MoodLog> {
  try {
    const raw = await AsyncStorage.getItem(LOG);
    return raw ? (JSON.parse(raw) as MoodLog) : {};
  } catch {
    return {};
  }
}

export async function saveMoodLog(log: MoodLog): Promise<void> {
  try {
    await AsyncStorage.setItem(LOG, JSON.stringify(log));
  } catch {}
}

export async function loadMoodSettings(): Promise<MoodSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<MoodSettings>) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveMoodSettings(s: MoodSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS, JSON.stringify(s));
  } catch {}
}

const mins = (c: Clock) => c.h * 60 + c.m;

/** Şu an hangi soru açık? (sabah saatinden akşama kadar sabah, akşamdan gece yarısına kadar akşam) */
export function currentSlot(s: MoodSettings, now: Date = new Date()): Slot | null {
  const t = now.getHours() * 60 + now.getMinutes();
  if (t >= mins(s.evening)) return 'evening';
  if (t >= mins(s.morning)) return 'morning';
  return null;
}

/** Günün ortalama ruh hali (cevap yoksa undefined) */
export function dayScore(d?: MoodDay): number | undefined {
  if (!d) return undefined;
  const v = [d.morning, d.evening].filter((x): x is Mood => !!x);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
}

/** Bugün planlanmış alışkanlıklar: her günlükler, günü gelen haftalık/aylıklar ve bugün yapılmış olanlar */
export function todaysHabits(habits: Habit[], now: Date = new Date()): { habit: Habit; done: boolean }[] {
  return habits
    .map((h) => {
      const done = h.completions.includes(periodKey(h.frequency, now));
      const p = planOf(h);
      const due =
        h.frequency === 'daily' ||
        (h.frequency === 'weekly' && p.weekday === now.getDay()) ||
        (h.frequency === 'monthly' && p.monthDay === now.getDate());
      return { habit: h, done, due };
    })
    .filter((x) => x.due || x.done)
    .map(({ habit, done }) => ({ habit, done }));
}

export interface Insight {
  habit: Habit;
  withIt: number;
  without: number;
}

/**
 * Ruh hali ile günlük alışkanlıklar arasındaki bağ: yapılan günlerin ortalaması
 * yapılmayan günlerden belirgin şekilde yüksekse o alışkanlığı döndürür.
 */
export function bestInsight(habits: Habit[], log: MoodLog, days = 42, now: Date = new Date()): Insight | null {
  let best: Insight | null = null;
  for (const h of habits.filter((x) => x.frequency === 'daily')) {
    const done = new Set(h.completions);
    const a: number[] = [];
    const b: number[] = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      if (d < new Date(new Date(h.createdAt).toDateString())) break;
      const k = ymdKey(d);
      const s = dayScore(log[k]);
      if (s === undefined) continue;
      (done.has(k) ? a : b).push(s);
    }
    if (a.length < 3 || b.length < 2) continue;
    const avg = (x: number[]) => x.reduce((p, c) => p + c, 0) / x.length;
    const ins = { habit: h, withIt: avg(a), without: avg(b) };
    if (ins.withIt - ins.without >= 0.4 && (!best || ins.withIt - ins.without > best.withIt - best.without)) best = ins;
  }
  return best;
}

export const fmtClock = (c: Clock) => `${String(c.h).padStart(2, '0')}:${String(c.m).padStart(2, '0')}`;

export function shiftClock(c: Clock, d: number): Clock {
  const t = (mins(c) + d + 1440) % 1440;
  return { h: Math.floor(t / 60), m: t % 60 };
}
